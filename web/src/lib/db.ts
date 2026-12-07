import "server-only";
import sql from "mssql";
import { connection } from "next/server";

/** Thrown when the free-tier database is still waking up after all retries. */
export class DatabaseWakingError extends Error {
  constructor() {
    super("The database is waking up. Try again in a minute.");
    this.name = "DatabaseWakingError";
  }
}

// No password: "azure-active-directory-default" uses DefaultAzureCredential.
// On the laptop that is your `az login`; on App Service it is the app's managed identity.
const config: sql.config = {
  server: process.env.AZURE_SQL_SERVER!,
  database: process.env.AZURE_SQL_DATABASE!,
  authentication: { type: "azure-active-directory-default", options: {} },
  options: { encrypt: true },
  pool: { max: 5, min: 0, idleTimeoutMillis: 30_000 },
  connectionTimeout: 30_000,
  requestTimeout: 30_000,
};

// One pool for the whole app. Kept on globalThis so dev hot reload doesn't open a new pool each save.
const globalForDb = globalThis as unknown as { rmPool?: Promise<sql.ConnectionPool> };

function getPool(): Promise<sql.ConnectionPool> {
  if (!globalForDb.rmPool) {
    globalForDb.rmPool = new sql.ConnectionPool(config).connect().catch((err) => {
      globalForDb.rmPool = undefined; // a failed connect must not be reused
      throw err;
    });
  }
  return globalForDb.rmPool;
}

/** Error 40613 = database paused and starting up; timeouts can mean the same thing. */
function isWaking(err: unknown): boolean {
  const e = err as { number?: number; code?: string; message?: string; originalError?: { number?: number; message?: string } };
  const num = e?.number ?? e?.originalError?.number;
  const msg = `${e?.message ?? ""} ${e?.originalError?.message ?? ""}`;
  return (
    num === 40613 ||
    msg.includes("40613") ||
    msg.includes("not currently available") ||
    e?.code === "ETIMEOUT" ||
    e?.code === "ESOCKET"
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** One log line per failed attempt: enough to tell a waking database from a real fault. No secrets in it. */
function logFailure(where: string, err: unknown) {
  const e = err as { name?: string; number?: number; code?: string; message?: string; originalError?: { number?: number; message?: string } };
  console.warn(
    `[db] ${where} failed: name=${e?.name} code=${e?.code} number=${e?.number ?? e?.originalError?.number} ` +
      `waking=${isWaking(err)} message=${(e?.message ?? "").slice(0, 300)}`,
  );
}

/**
 * Start waking the free-tier database without waiting for it: sends `SELECT 1` and
 * never throws. Used at server start (instrumentation.ts) and by /api/wake, so the
 * minute-long resume runs while the visitor is still on the welcome screens.
 * Not for reading data: it skips connection(), so it also works outside a request.
 */
export function wakeDatabase(reason: string): void {
  const started = Date.now();
  getPool()
    .then((pool) => pool.request().query("SELECT 1"))
    .then(() => console.info(`[db] wake (${reason}) ok in ${Date.now() - started} ms`))
    .catch((err) => {
      globalForDb.rmPool = undefined; // the next query opens a fresh pool
      logFailure(`wake (${reason})`, err);
    });
}

/**
 * Run a query against the `app` views. Values always go in as parameters (@name),
 * never glued into the SQL text, so there is no SQL injection.
 * Retries for about 50 seconds while the database wakes up.
 */
export async function query<T>(text: string, params: Record<string, unknown> = {}): Promise<T[]> {
  // Database reads belong to a request, never to the build: this marks the caller
  // dynamic, so prerendering stops here instead of querying SQL at build time.
  await connection();
  const waits = [5_000, 10_000, 15_000, 20_000];
  for (let attempt = 0; ; attempt++) {
    try {
      const pool = await getPool();
      const request = pool.request();
      for (const [name, value] of Object.entries(params)) request.input(name, value);
      const result = await request.query<T>(text);
      return result.recordset;
    } catch (err) {
      logFailure(`query attempt ${attempt + 1}`, err);
      if (!isWaking(err)) throw err;
      if (attempt >= waits.length) throw new DatabaseWakingError();
      globalForDb.rmPool = undefined;
      await sleep(waits[attempt]);
    }
  }
}
