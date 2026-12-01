import "server-only";
import sql from "mssql";
import { query } from "@/lib/db";
import { parseBrief } from "@/lib/parse-brief";
import {
  SIGNAL_LABELS,
  SIGNAL_ORDER,
  TODAY_CALLS_SHOWN,
  TOP_SPENDERS_SHOWN,
  getSignalRules,
  relationshipManagers as APP_SIDE_RMS,
  signalCategoryOf,
  signalSlug,
  type Brief,
  type BriefHistoryEntry,
  type BriefLogEntry,
  type Category,
  type Client,
  type ClientAnomaly,
  type ClientAnomalySummary,
  type ClientRow,
  type Dashboard,
  type RelationshipManager,
  type RmSummary,
  type RmTopSpender,
  type RunInfo,
  type TodaySummary,
} from "@/mock/data";

/**
 * The getters, read from the Azure SQL `app` views. Same names and signatures as
 * the mock in src/mock/data.ts; src/data/index.ts picks one of the two.
 *
 * Every filter (rm_id, client_id) is a SQL parameter, so the database does the
 * filtering and only one RM's rows travel to the app.
 */

// ---------------------------------------------------------------------------
// snake_case rows -> the camelCase types
// ---------------------------------------------------------------------------

/** DATE columns: kept as "YYYY-MM-DD" strings, like the mock. Other dates become ISO UTC strings. */
const DATE_ONLY = new Set(["as_of_date", "last_txn_date", "first_date_sast", "last_date_sast", "txn_date_sast"]);

const camel = (s: string) => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

type Row = Record<string, unknown>;

/**
 * One SQL row -> one object with camelCase keys. BIGINT (ROW_NUMBER, COUNT_BIG)
 * arrives from mssql as a string and becomes a number; BIT is already boolean.
 */
function toCamel<T>(row: Row, columns?: Record<string, { type?: unknown }>): T {
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) {
    let v = value;
    if (v instanceof Date) v = DATE_ONLY.has(key) ? v.toISOString().slice(0, 10) : v.toISOString();
    else if (typeof v === "string" && columns?.[key]?.type === sql.BigInt) v = Number(v);
    out[camel(key)] = v;
  }
  return out as T;
}

async function rows<T>(text: string, params: Record<string, unknown> = {}): Promise<T[]> {
  const result = await query<Row>(text, params);
  const columns = (result as unknown as { columns?: Record<string, { type?: unknown }> }).columns;
  return result.map((r) => toCamel<T>(r, columns));
}

// ---------------------------------------------------------------------------
// Run info and RMs
// ---------------------------------------------------------------------------

/** app.v_run_info. */
export async function getRunInfo(): Promise<RunInfo> {
  const [info] = await rows<RunInfo>("SELECT as_of_date, data_loaded_at_utc, last_load_finished_utc FROM app.v_run_info");
  return info;
}

/** photo and featured stay app-side, keyed by rm_id. */
function withAppSide(rm: Omit<RelationshipManager, "featured" | "photo">): RelationshipManager {
  const local = APP_SIDE_RMS.find((r) => r.rmId === rm.rmId);
  return { ...rm, featured: local?.featured ?? false, photo: local?.photo ?? null };
}

/** app.v_rm_list. */
export async function getRelationshipManagers(): Promise<RelationshipManager[]> {
  const list = await rows<Omit<RelationshipManager, "featured" | "photo">>(
    "SELECT rm_id, rm_name, branch, client_count FROM app.v_rm_list ORDER BY rm_id",
  );
  return list.map(withAppSide);
}

export async function getRelationshipManager(id: string): Promise<RelationshipManager | null> {
  const [rm] = await rows<Omit<RelationshipManager, "featured" | "photo">>(
    "SELECT rm_id, rm_name, branch, client_count FROM app.v_rm_list WHERE rm_id = @id",
    { id },
  );
  return rm ? withAppSide(rm) : null;
}

export async function getFeaturedRelationshipManager(): Promise<RelationshipManager> {
  const featuredId = APP_SIDE_RMS.find((r) => r.featured)?.rmId ?? "RM-002";
  const rm = await getRelationshipManager(featuredId);
  if (rm) return rm;
  const [first] = await getRelationshipManagers();
  return first;
}

// ---------------------------------------------------------------------------
// Clients: v_client_list (+ call_rank from v_today_calls) joined to v_client_detail
// ---------------------------------------------------------------------------

/** v_client_detail columns that v_client_list does not already have. */
const DETAIL_ONLY = `d.first_name, d.last_name, d.risk_profile, d.province, d.age, d.account_count,
  d.loan_count, d.loans_outstanding_zar, d.has_home_loan, d.has_vehicle_finance, d.debt_to_annual_income,
  d.idle_months_of_income, d.forex_trips_first_3m, d.forex_trips_last_3m,
  d.lowest_salary_zar, d.highest_salary_zar, d.salary_raise_pct,
  d.anomaly_txn_count, d.anomaly_largest_zar, d.data_as_of`;

const CLIENT_SELECT = `
SELECT l.*, t.call_rank, ${DETAIL_ONLY}
FROM app.v_client_list l
JOIN app.v_client_detail d ON d.client_id = l.client_id
LEFT JOIN app.v_today_calls t ON t.client_id = l.client_id`;

type ClientBase = Omit<Client, "anomalySummary" | "flaggedPayments">;

/** Adds each client's fraud summary and flagged payments (newest first). */
function assemble(base: ClientBase[], summaries: ClientAnomalySummary[], anomalies: ClientAnomaly[]): Client[] {
  const summaryById = new Map(summaries.map((s) => [s.clientId, s]));
  const paymentsById = new Map<string, ClientAnomaly[]>();
  for (const a of anomalies) paymentsById.set(a.clientId, [...(paymentsById.get(a.clientId) ?? []), a]);
  return base.map((c) => ({
    ...c,
    callRank: c.callRank ?? null,
    anomalySummary: summaryById.get(c.clientId) ?? null,
    flaggedPayments: (paymentsById.get(c.clientId) ?? []).sort((a, b) => b.txnTsUtc.localeCompare(a.txnTsUtc)),
  }));
}

/** Fraud rows for one RM's book, filtered in SQL. */
function rmFraudRows(rmId: string) {
  return Promise.all([
    rows<ClientAnomalySummary>(
      `SELECT s.* FROM app.v_client_anomaly_summary s
       JOIN app.v_client_list l ON l.client_id = s.client_id WHERE l.rm_id = @rmId`,
      { rmId },
    ),
    rows<ClientAnomaly>(
      `SELECT a.* FROM app.v_client_anomalies a
       JOIN app.v_client_list l ON l.client_id = a.client_id WHERE l.rm_id = @rmId`,
      { rmId },
    ),
  ]);
}

/**
 * app.v_today_calls for one RM, by call_rank (risk first, then strongest).
 * Pass `limit` for the dashboard's top rows; the full count is in TodaySummary.
 */
export async function getTodayCalls(rmId: string, limit?: number): Promise<Client[]> {
  const top = limit === undefined ? "" : "TOP (@limit)";
  const [base, [summaries, anomalies]] = await Promise.all([
    rows<ClientBase>(
      `SELECT ${top} t.*, ${DETAIL_ONLY}
       FROM app.v_today_calls t
       JOIN app.v_client_detail d ON d.client_id = t.client_id
       WHERE t.rm_id = @rmId
       ORDER BY t.call_rank`,
      { rmId, limit: limit ?? 0 },
    ),
    rmFraudRows(rmId),
  ]);
  return assemble(base, summaries, anomalies);
}

/** app.v_rm_summary for one RM, with app.v_run_info. */
export async function getTodaySummary(rmId: string): Promise<TodaySummary> {
  const [[summary], info] = await Promise.all([
    rows<RmSummary>("SELECT * FROM app.v_rm_summary WHERE rm_id = @rmId", { rmId }),
    getRunInfo(),
  ]);
  const empty: RmSummary = {
    rmId,
    bookSize: 0,
    riskCount: 0,
    opportunityCount: 0,
    quietCount: 0,
    spendLast90dTotalZar: 0,
    txnsLast90dTotal: 0,
  };
  return { ...(summary ?? empty), ...info };
}

/** app.v_rm_top_spenders for one RM, spend_rank <= limit. */
export async function getTopSpenders(rmId: string, limit = TOP_SPENDERS_SHOWN): Promise<RmTopSpender[]> {
  return rows<RmTopSpender>(
    `SELECT rm_id, client_id, client_name, spend_last_90d_zar, txns_last_90d, spend_rank
     FROM app.v_rm_top_spenders WHERE rm_id = @rmId AND spend_rank <= @limit ORDER BY spend_rank`,
    { rmId, limit },
  );
}

/** app.v_client_list for one RM: flagged clients first by call rank, then by name. */
export async function getClientBook(rmId: string): Promise<ClientRow[]> {
  return rows<ClientRow>(
    `SELECT l.* FROM app.v_client_list l
     LEFT JOIN app.v_today_calls t ON t.client_id = l.client_id
     WHERE l.rm_id = @rmId
     ORDER BY CASE WHEN t.call_rank IS NULL THEN 1 ELSE 0 END, t.call_rank, l.client_name`,
    { rmId },
  );
}

export async function getClient(id: string): Promise<Client | null> {
  const [base, summaries, anomalies] = await Promise.all([
    rows<ClientBase>(`${CLIENT_SELECT} WHERE l.client_id = @id`, { id }),
    rows<ClientAnomalySummary>("SELECT * FROM app.v_client_anomaly_summary WHERE client_id = @id", { id }),
    rows<ClientAnomaly>("SELECT * FROM app.v_client_anomalies WHERE client_id = @id", { id }),
  ]);
  return base.length ? assemble(base, summaries, anomalies)[0] : null;
}

// ---------------------------------------------------------------------------
// Briefs: app.v_brief_history (written by POST /api/briefs/[clientId])
// ---------------------------------------------------------------------------

const BRIEF_COLUMNS = `brief_id, client_id, client_name, rm_id, signal_kind, reused, model, prompt_version,
  brief_text, input_tokens, output_tokens, created_at_utc`;

/** created_at_utc as a South African calendar date. */
export const SAST_DATE = (col: string) =>
  `CAST(CAST(${col} AS DATETIME2) AT TIME ZONE 'UTC' AT TIME ZONE 'South Africa Standard Time' AS DATE)`;
/** Today's date in South Africa. */
export const SAST_TODAY = `CAST(SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'South Africa Standard Time' AS DATE)`;

function toBrief(row: BriefLogEntry): Brief {
  return parseBrief(row.briefText, { model: row.model, promptVersion: row.promptVersion, generatedAt: row.createdAtUtc });
}

/** The client's brief from today (SAST), parsed, or null. The Read brief panel offers Generate when null. */
export async function getTodaysBrief(clientId: string): Promise<Brief | null> {
  const [row] = await rows<BriefLogEntry>(
    `SELECT TOP (1) ${BRIEF_COLUMNS} FROM app.v_brief_history
     WHERE client_id = @clientId AND ${SAST_DATE("created_at_utc")} = ${SAST_TODAY}
     ORDER BY reused, created_at_utc DESC`,
    { clientId },
  );
  return row ? toBrief(row) : null;
}

/** Today's briefs for one RM's clients, by client id: one query for a whole list of Read brief buttons. */
export async function getTodaysBriefs(rmId: string): Promise<Record<string, Brief>> {
  const list = await rows<BriefLogEntry>(
    `SELECT ${BRIEF_COLUMNS} FROM app.v_brief_history
     WHERE rm_id = @rmId AND reused = 0 AND ${SAST_DATE("created_at_utc")} = ${SAST_TODAY}
     ORDER BY created_at_utc`,
    { rmId },
  );
  const out: Record<string, Brief> = {};
  for (const row of list) out[row.clientId] = toBrief(row); // later rows win: the newest
  return out;
}

/** The client's latest written brief on any day, or null (the tour shows this). */
export async function getLatestBrief(clientId: string): Promise<Brief | null> {
  const [row] = await rows<BriefLogEntry>(
    `SELECT TOP (1) ${BRIEF_COLUMNS} FROM app.v_brief_history
     WHERE client_id = @clientId AND reused = 0 ORDER BY created_at_utc DESC`,
    { clientId },
  );
  return row ? toBrief(row) : null;
}

/** app.v_brief_history, every RM, newest first. */
export async function getBriefLog(): Promise<BriefLogEntry[]> {
  return rows<BriefLogEntry>(`SELECT ${BRIEF_COLUMNS} FROM app.v_brief_history ORDER BY created_at_utc DESC, brief_id DESC`);
}

/** app.v_brief_history for one RM, newest first, each brief parsed for reading. */
export async function getBriefHistory(rmId: string): Promise<BriefHistoryEntry[]> {
  const list = await rows<BriefLogEntry>(
    `SELECT ${BRIEF_COLUMNS} FROM app.v_brief_history WHERE rm_id = @rmId ORDER BY created_at_utc DESC, brief_id DESC`,
    { rmId },
  );
  return list.map((row) => ({
    ...row,
    inputTokens: row.inputTokens ?? 0,
    outputTokens: row.outputTokens ?? 0,
    signalLabel: row.signalKind ? SIGNAL_LABELS[row.signalKind] : null,
    category: row.signalKind ? signalCategoryOf(row.signalKind) : null,
    brief: toBrief(row),
  }));
}

export { getSignalRules };

// ---------------------------------------------------------------------------
// Dashboard and categories: built from the getters above
// ---------------------------------------------------------------------------

/** Everything the dashboard shows for one RM, in one call. */
export async function getDashboard(rmId: string): Promise<Dashboard | null> {
  const rm = await getRelationshipManager(rmId);
  if (!rm) return null;
  const [summary, calls, topSpenders] = await Promise.all([
    getTodaySummary(rmId),
    getTodayCalls(rmId, TODAY_CALLS_SHOWN),
    getTopSpenders(rmId),
  ]);
  return { rm, summary, calls, topSpenders };
}

/** The five signals, risk first, each with the RM's clients whose top signal it is. */
export async function getCategories(rmId: string): Promise<Category[]> {
  const [calls, rules] = await Promise.all([getTodayCalls(rmId), getSignalRules()]);
  return SIGNAL_ORDER.map((kind) => {
    const rule = rules.find((r) => r.kind === kind)!;
    return {
      kind,
      slug: signalSlug(kind),
      label: SIGNAL_LABELS[kind],
      category: signalCategoryOf(kind),
      rule: rule.rule,
      result: rule.result,
      clients: calls.filter((c) => c.topSignalKind === kind),
    };
  });
}

export async function getCategory(rmId: string, slug: string): Promise<Category | null> {
  return (await getCategories(rmId)).find((c) => c.slug === slug) ?? null;
}
