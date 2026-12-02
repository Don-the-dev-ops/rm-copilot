const randFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** South African rand, e.g. R104,221.86. Negative values: -R52,174.30. */
export function formatRand(value: number): string {
  const sign = value < 0 ? "-" : "";
  return `${sign}R${randFormatter.format(Math.abs(value))}`;
}

/** Short rand for chart axes: R1.2m, R166k, R900. */
export function formatRandShort(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `R${(value / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}m`;
  if (abs >= 1_000) return `R${Math.round(value / 1_000)}k`;
  return `R${Math.round(value)}`;
}

const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** US dollars, e.g. $19,171.50 (offshore_balance_usd). */
export function formatUsd(value: number): string {
  return usdFormatter.format(value);
}

/** Short dollars for secondary lines: $28.9k, $1.2m, $950. */
export function formatUsdShort(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}m`;
  if (abs >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  return `$${Math.round(value)}`;
}

/** The grey lines under a current-account balance, one per holding:
 *  ["+ R209k tax-free savings", "+ $28.9k offshore"]. Only the ones the client has.
 *  NBSP (a no-break space) keeps the "+" with its amount when a narrow column wraps the line. */
const NBSP = "\u00a0";
export function otherHoldings(tfsaZar: number, offshoreUsd: number): string[] {
  const lines: string[] = [];
  if (tfsaZar > 0) lines.push(`+${NBSP}${formatRandShort(tfsaZar)} tax-free savings`);
  if (offshoreUsd > 0) lines.push(`+${NBSP}${formatUsdShort(offshoreUsd)} offshore`);
  return lines;
}

/** A percentage stored as 0 to 100 (card_utilisation_pct): 69.8 -> "70%". */
export function formatPercent(pct: number): string {
  return `${Math.round(pct)}%`;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function parts(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const time = iso.length > 10 ? iso.slice(11, 16) : "";
  return { y, m, d, time };
}

/** "2026-11-27" -> "Friday 27 November 2026". Calendar date, no time zone shift. */
export function formatLongDate(iso: string): string {
  const { y, m, d } = parts(iso);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${WEEKDAYS[weekday]} ${d} ${MONTHS[m - 1]} ${y}`;
}

/** "2026-11-27T05:42:00" -> "27 Nov 2026". */
export function formatShortDate(iso: string): string {
  const { y, m, d } = parts(iso);
  return `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
}

/**
 * Splits a moment into its South African wall-clock parts. The zone is set
 * explicitly: Azure App Service runs on UTC, so the machine's local zone would
 * show times two hours early once deployed.
 */
const sastParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Johannesburg",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * A UTC timestamp from SQL (created_at_utc, last_load_finished_utc) in South
 * African time. Strings without a zone are read as UTC.
 *   "2026-10-08T03:44:00Z" -> time "05:44", date "8 Oct 2026", dateTime "8 Oct 2026, 05:44",
 *   isoDate "2026-10-08" (the SAST calendar day, for grouping and formatLongDate)
 */
export function formatSast(value: string | Date, style: "time" | "date" | "dateTime" | "isoDate" = "dateTime"): string {
  const date =
    typeof value === "string" && !/(Z|[+-]\d\d:?\d\d)$/i.test(value) ? new Date(`${value}Z`) : new Date(value);
  const p = Object.fromEntries(sastParts.formatToParts(date).map((part) => [part.type, part.value]));
  const time = `${p.hour}:${p.minute}`;
  const day = `${Number(p.day)} ${MONTHS[Number(p.month) - 1].slice(0, 3)} ${p.year}`;
  if (style === "time") return time;
  if (style === "isoDate") return `${p.year}-${p.month.padStart(2, "0")}-${p.day.padStart(2, "0")}`;
  if (style === "date") return day;
  return `${day}, ${time}`;
}

/** "2026-11-27T05:42:00" -> "05:42". Wall-clock strings only; use formatSast for UTC timestamps. */
export function formatTime(iso: string): string {
  return parts(iso).time;
}

/** "2026-12-01" -> "Dec". */
export function formatMonthShort(iso: string): string {
  return MONTHS[parts(iso).m - 1].slice(0, 3);
}

/** "2026-11-01" -> "November 2026". */
export function formatMonthLong(iso: string): string {
  const { y, m } = parts(iso);
  return `${MONTHS[m - 1]} ${y}`;
}

const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** Spell out small counts at the start of a sentence: 5 -> "Five". */
export function countWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return n === 1 ? one : many;
}

/** "Ayesha Molefe" -> "Ayesha M." (first name and surname initial). */
export function shortName(name: string): string {
  const parts = name.split(" ");
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : name;
}
