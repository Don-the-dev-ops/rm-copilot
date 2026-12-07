import type { Instrumentation } from "next";

/**
 * Runs once when the server starts. On the free App Service plan the app sleeps when idle,
 * and so does the free-tier database, so a visitor's first request wakes both. Starting the
 * database here means it resumes while the app is still booting, instead of after it.
 *
 * Not awaited: Next.js waits for register() before serving anything, and the database can
 * take about a minute to resume.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.USE_MOCK === "true") return; // mock data: no database to wake
  const { wakeDatabase } = await import("@/lib/db");
  wakeDatabase("server start");
}

/** Server errors in the App Service log, with the real message (the browser only sees a digest). */
export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  const e = err as { name?: string; message?: string; digest?: string };
  console.error(
    `[error] ${request.method} ${request.path} (${context.routeType}, ${context.routePath}) ` +
      `name=${e?.name} digest=${e?.digest} message=${(e?.message ?? String(err)).slice(0, 300)}`,
  );
};
