import { connection } from "next/server";
import { wakeDatabase } from "@/lib/db";

/**
 * POST /api/wake: start waking the free-tier database and answer at once (202).
 * The welcome screens call this in the background so the minute-long resume happens
 * while the visitor reads, not after they open the dashboard. Returns no data.
 */
export async function POST() {
  await connection(); // run on every request, never at build time
  if (process.env.USE_MOCK !== "true") wakeDatabase("welcome screen");
  return new Response(null, { status: 202 });
}
