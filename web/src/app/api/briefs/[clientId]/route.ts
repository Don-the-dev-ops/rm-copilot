import { DatabaseWakingError, query } from "@/lib/db";
import { askDeepSeek, buildFacts, BriefProviderError, PROMPT_VERSION, readClient } from "@/lib/brief";
import { SAST_DATE, SAST_TODAY } from "@/data/sql";

/**
 * POST /api/briefs/CL-xxxxxxxxxx: the client's brief for today.
 *
 * One brief per client per South African day. If today's brief exists, it is served
 * again and a log row with reused = 1 (no tokens) records that. Otherwise DeepSeek
 * writes one and it is logged with its token counts.
 *
 * Returns { briefText, model, promptVersion, createdAtUtc, reused }. Errors return
 * a short friendly message only: never the key or the provider's own error text.
 */
const CLIENT_ID = /^CL-[0-9a-f]{10}$/;

type LogRow = { brief_id: number; model: string; prompt_version: string; brief_text: string; created_at: Date };

const fail = (status: number, error: string, extra: Record<string, unknown> = {}) =>
  Response.json({ ok: false, error, ...extra }, { status });

export async function POST(_request: Request, ctx: RouteContext<"/api/briefs/[clientId]">) {
  const { clientId } = await ctx.params;
  if (!CLIENT_ID.test(clientId)) return fail(400, "That is not a client id.");

  try {
    // 1. Today's brief already written? Serve it again and log the reuse.
    const [today] = await query<LogRow & { signal_kind: string | null }>(
      `SELECT TOP (1) brief_id, model, prompt_version, brief_text, created_at, signal_kind
       FROM app.brief_log
       WHERE client_id = @clientId AND reused = 0 AND ${SAST_DATE("created_at")} = ${SAST_TODAY}
       ORDER BY created_at DESC, brief_id DESC`,
      { clientId },
    );
    if (today) {
      await query(
        `INSERT INTO app.brief_log (client_id, model, prompt_version, brief_text, input_tokens, output_tokens, signal_kind, reused)
         VALUES (@clientId, @model, @promptVersion, @briefText, 0, 0, @signalKind, 1)`,
        {
          clientId,
          model: today.model,
          promptVersion: today.prompt_version,
          briefText: today.brief_text,
          signalKind: today.signal_kind,
        },
      );
      return Response.json({
        ok: true,
        reused: true,
        briefText: today.brief_text,
        model: today.model,
        promptVersion: today.prompt_version,
        createdAtUtc: today.created_at.toISOString(),
      });
    }

    // 2. Otherwise write one.
    const client = await readClient(clientId);
    if (!client) return fail(404, "No client with that id.");
    const [listRow] = await query<{ top_signal_kind: string | null }>(
      "SELECT top_signal_kind FROM app.v_client_list WHERE client_id = @clientId",
      { clientId },
    );

    const brief = await askDeepSeek(buildFacts(client));
    const [saved] = await query<{ brief_id: number; created_at: Date }>(
      `INSERT INTO app.brief_log (client_id, model, prompt_version, brief_text, input_tokens, output_tokens, signal_kind, reused)
       OUTPUT INSERTED.brief_id, INSERTED.created_at
       VALUES (@clientId, @model, @promptVersion, @briefText, @inputTokens, @outputTokens, @signalKind, 0)`,
      {
        clientId,
        model: brief.model,
        promptVersion: PROMPT_VERSION,
        briefText: brief.text,
        inputTokens: brief.inputTokens,
        outputTokens: brief.outputTokens,
        signalKind: listRow?.top_signal_kind ?? null,
      },
    );
    return Response.json({
      ok: true,
      reused: false,
      briefText: brief.text,
      model: brief.model,
      promptVersion: PROMPT_VERSION,
      createdAtUtc: saved.created_at.toISOString(),
    });
  } catch (err) {
    if (err instanceof DatabaseWakingError) return fail(503, "The database is waking up. Try again in a minute.", { waking: true });
    if (err instanceof BriefProviderError) return fail(502, "The AI could not write the brief just now. Try again.");
    console.error("brief route failed:", (err as Error)?.message);
    return fail(500, "Something went wrong writing the brief. Try again.");
  }
}
