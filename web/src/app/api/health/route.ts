import { connection } from "next/server";
import { DatabaseWakingError, query } from "@/lib/db";

/** GET /api/health: proves the app can sign in to Azure SQL and read a view. */
export async function GET() {
  await connection(); // run on every request, never at build time
  try {
    const rows = await query<Record<string, unknown>>("SELECT * FROM app.v_run_info");
    return Response.json({ ok: true, ...rows[0] });
  } catch (err) {
    if (err instanceof DatabaseWakingError) {
      return Response.json({ ok: false, waking: true }, { status: 503 });
    }
    console.error("health check failed", err);
    return Response.json({ ok: false, error: "Database error" }, { status: 500 });
  }
}
