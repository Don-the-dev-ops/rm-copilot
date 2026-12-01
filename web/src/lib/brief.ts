import "server-only";
import { query } from "@/lib/db";

/**
 * AI briefs, ported from serving/brief_smoke_test.py (prompt v7) without changes
 * to the prompt or the facts: read the client from app.v_client_detail and
 * app.v_client_anomalies, keep only what the brief needs (no surname, no exact
 * age, no city), and ask DeepSeek through its OpenAI-compatible API.
 *
 * The API key never leaves the server, and provider errors are logged, not returned.
 */

export const PROMPT_VERSION = "v7";
const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions";
const TIMEOUT_MS = 60_000;

// The system prompt is the AI's standing instructions. Changing it changes every brief,
// so it has a version number that is saved with each brief in app.brief_log.
export const SYSTEM_PROMPT = `You are an assistant to a relationship manager (RM) at a South African private bank.
You write a short call-preparation brief about ONE client, using ONLY the JSON data you are given.

Rules:
- Use only facts and numbers that appear in the data. Never invent products, amounts, dates or history,
  and never calculate new numbers (no totals, annual figures or ratios of your own).
- Money is in South African rand: write it like R106,605. offshore_balance_usd is in US dollars: write it like $12,500.
- "signals" lists why this client is on the RM's list today. Explain each one using its supporting numbers.
- If "possible_fraud" is present, the whole brief is about the fraud and nothing else: headline, why now,
  action and watch out. The RM must confirm whether the client made the payment, without accusing them.
  In a fraud brief, mention ONLY the flagged payment's own facts (amount, merchant, country,
  channel, date and time). Do not mention income, balances, card balance, limits, loans,
  debt ratios, products, investment, savings or credit.
- Affordability: if debt_to_annual_income is above 2.0, or card_utilisation_pct is 70 or more,
  do not suggest new credit (loans, overdrafts, higher card limits). Prefer savings, investment,
  offshore or fee-saving products. If card_utilisation_pct is 70 or more, mention the card balance
  in Watch out. card_balance_zar is what the client owes on credit cards today.
  Card balances are debt too: never describe a client as having no debt if card_balance_zar is above 0.
- If the data does not support a suggestion, say what the RM should ask instead.
- Plain, professional English. No greetings, no sign-off, no markdown headings.
- Never write field names from the data (like offshore_balance_usd); describe them in plain words.

Format, at most 160 words:
Headline: one sentence.
Why now: two or three bullets, each with a number from the data.
Suggested action: one or two sentences.
Watch out: one sentence (affordability, risk or data limits).
`;

type Row = Record<string, unknown>;

/** SQL values -> JSON-friendly values (Python's to_plain). Dates become ISO text without a zone, like Python's isoformat(). */
function toPlain(value: unknown): unknown {
  if (value instanceof Date) {
    const iso = value.toISOString();
    return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso.slice(0, 19);
  }
  return value;
}

const plainRow = (r: Row): Row => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, toPlain(v)]));

export type ClientForBrief = { detail: Row; flagged: Row[] };

/** read_client: the detail row and the flagged payments, newest first. */
export async function readClient(clientId: string): Promise<ClientForBrief | null> {
  const [details, flagged] = await Promise.all([
    query<Row>("SELECT * FROM app.v_client_detail WHERE client_id = @clientId", { clientId }),
    query<Row>(
      `SELECT txn_ts_utc, txn_date_sast, txn_hour_sast, amount_out_zar, merchant_name,
              country_code, channel FROM app.v_client_anomalies WHERE client_id = @clientId
       ORDER BY txn_ts_utc DESC`,
      { clientId },
    ),
  ]);
  if (!details.length) return null;
  return { detail: plainRow(details[0]), flagged: flagged.map(plainRow) };
}

/** build_facts: keep only what the brief needs. Whatever is not in here can never reach the model. */
export function buildFacts(client: ClientForBrief): Row {
  const d = client.detail;
  const signals: Row = {};
  const facts: Row = {
    first_name: d.first_name,
    segment: d.segment,
    risk_profile: d.risk_profile,
    years_as_client: d.years_as_client,
    monthly_income_zar: d.monthly_income_zar,
    main_balance_zar: d.main_balance_zar,
    tfsa_balance_zar: d.tfsa_balance_zar,
    offshore_balance_usd: d.offshore_balance_usd,
    credit_limit_zar: d.credit_limit_zar,
    card_balance_zar: d.card_balance_zar,
    card_utilisation_pct: d.card_utilisation_pct,
    loans_outstanding_zar: d.loans_outstanding_zar,
    has_home_loan: Boolean(d.has_home_loan),
    has_vehicle_finance: Boolean(d.has_vehicle_finance),
    debt_to_annual_income: d.debt_to_annual_income,
    spend_last_90d_zar: d.spend_last_90d_zar,
    signals,
  };
  if (d.anomaly) signals.possible_fraud = { flagged_payments: client.flagged };
  if (d.idle_cash) signals.idle_cash = { main_balance_in_months_of_income: d.idle_months_of_income };
  if (d.upgrade_candidate)
    signals.upgrade_candidate = { current_segment: d.segment, monthly_income_zar: d.monthly_income_zar };
  if (d.salary_increase)
    signals.salary_increase = {
      lowest_salary_zar: d.lowest_salary_zar,
      highest_salary_zar: d.highest_salary_zar,
      raise_pct: d.salary_raise_pct,
    };
  if (d.forex_growth)
    signals.forex_growth = {
      foreign_trips_first_3_months: d.forex_trips_first_3m,
      foreign_trips_last_3_months: d.forex_trips_last_3m,
    };
  return facts;
}

/** Safe to show: no provider text, no key. */
export class BriefProviderError extends Error {
  constructor(public readonly status: number | null) {
    super("The brief service did not answer.");
    this.name = "BriefProviderError";
  }
}

export type GeneratedBrief = { text: string; model: string; inputTokens: number | null; outputTokens: number | null };

/** ask_llm: one call to DeepSeek, 60 s timeout. */
export async function askDeepSeek(facts: Row): Promise<GeneratedBrief> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  const model = process.env.DEEPSEEK_MODEL || "deepseek-flash";
  if (!apiKey) {
    console.error("DEEPSEEK_API_KEY is not set: no brief can be written.");
    throw new BriefProviderError(null);
  }

  let response: Response;
  try {
    response = await fetch(DEEPSEEK_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        thinking: { type: "disabled" }, // short rule-following task: no hidden reasoning to pay for
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: JSON.stringify(facts, null, 2) },
        ],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    console.error("DeepSeek request failed:", (err as Error)?.name);
    throw new BriefProviderError(null);
  }
  if (!response.ok) {
    console.error("DeepSeek returned", response.status, (await response.text().catch(() => "")).slice(0, 300));
    throw new BriefProviderError(response.status);
  }
  const body = (await response.json()) as {
    model?: string;
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const text = body.choices?.[0]?.message?.content?.trim();
  if (!text) throw new BriefProviderError(response.status);
  return {
    text,
    model: (body.model || model).slice(0, 100),
    inputTokens: body.usage?.prompt_tokens ?? null,
    outputTokens: body.usage?.completion_tokens ?? null,
  };
}
