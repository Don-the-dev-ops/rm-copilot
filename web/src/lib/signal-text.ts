/**
 * The words and the headline number for a client's signal, built from view
 * columns only (v_client_list, v_client_detail, v_client_anomaly_summary).
 * Nothing here is stored: the same row always gives the same text.
 */
import { formatRand, plural } from "@/lib/format";
import type { Client } from "@/mock/data";

/** Monthly income where Signature starts; Private Banking clients above it are upgrade candidates. */
export const UPGRADE_THRESHOLD = 92000;

/** The one number that matters for a signal. */
export type KeyFigure =
  | { kind: "amount"; value: number; caption: string }
  | { kind: "count"; value: number; unit: string; caption: string };

/** The columns the signal text reads. A full `Client` satisfies it. */
export type SignalTextRow = Pick<
  Client,
  | "topSignalKind"
  | "monthlyIncomeZar"
  | "mainBalanceZar"
  | "idleMonthsOfIncome"
  | "forexTripsFirst3m"
  | "forexTripsLast3m"
  | "lowestSalaryZar"
  | "highestSalaryZar"
  | "salaryRaisePct"
  | "anomalySummary"
>;

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dayMonth(iso: string): { d: number; mon: string } {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return { d, mon: MONTHS_SHORT[m - 1] };
}

/** "2026-10-02", "2026-10-04" -> "2 to 4 Oct"; one day -> "4 Oct"; across months -> "30 Sep to 1 Oct". */
export function formatDateSpan(first: string, last: string): string {
  const a = dayMonth(first);
  const b = dayMonth(last);
  if (first.slice(0, 10) === last.slice(0, 10)) return `${b.d} ${b.mon}`;
  if (a.mon === b.mon) return `${a.d} to ${b.d} ${b.mon}`;
  return `${a.d} ${a.mon} to ${b.d} ${b.mon}`;
}

const hh = (hour: number) => String(hour).padStart(2, "0");

/**
 * Hours are whole-hour buckets (txn_hour_sast), so hour 3 covers 03:00 to 03:59.
 * (1, 3) -> "between 01:00 and 03:59 SAST".
 */
export function formatHourSpan(earliest: number, latest: number): string {
  return `between ${hh(earliest)}:00 and ${hh(latest)}:59 SAST`;
}

/** 26 -> "26", 24.4 -> "24.4". */
const figure = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** One sentence an RM can read at a glance. */
export function signalReason(row: SignalTextRow): string {
  switch (row.topSignalKind) {
    case "possible_fraud": {
      const a = row.anomalySummary;
      if (!a) return "Flagged payments on this account.";
      const n = a.anomalyTxnCount;
      const amount = n === 1 ? `of ${formatRand(a.anomalyTotalZar)}` : `totalling ${formatRand(a.anomalyTotalZar)}`;
      return `${n} flagged ${plural(n, "payment")} ${amount} ${formatHourSpan(a.earliestHourSast, a.latestHourSast)}, ${formatDateSpan(a.firstDateSast, a.lastDateSast)}.`;
    }
    case "idle_cash":
      return `${formatRand(row.mainBalanceZar)} in the current account, ${figure(row.idleMonthsOfIncome ?? 0)} months of income.`;
    case "forex_growth":
      return `${figure(row.forexTripsLast3m ?? 0)} foreign travel transactions in the last 3 months, up from ${figure(row.forexTripsFirst3m ?? 0)} in the first 3.`;
    case "salary_increase":
      return `Salary up ${figure(row.salaryRaisePct ?? 0)}%, from ${formatRand(row.lowestSalaryZar ?? 0)} to ${formatRand(row.highestSalaryZar ?? 0)} a month.`;
    case "upgrade_candidate":
      return `Earns ${formatRand(row.monthlyIncomeZar)} a month, above the ${formatRand(UPGRADE_THRESHOLD)} where Signature starts.`;
    default:
      return "No signal today.";
  }
}

/** The headline number for the signal, or null when the client has none. */
export function signalKeyFigure(row: SignalTextRow): KeyFigure | null {
  switch (row.topSignalKind) {
    case "possible_fraud": {
      const a = row.anomalySummary;
      if (!a) return null;
      const n = a.anomalyTxnCount;
      return {
        kind: "amount",
        value: a.anomalyTotalZar,
        caption: `${n} ${plural(n, "payment")}, ${hh(a.earliestHourSast)}:00 to ${hh(a.latestHourSast)}:59 SAST, ${formatDateSpan(a.firstDateSast, a.lastDateSast)}`,
      };
    }
    case "idle_cash":
      return {
        kind: "amount",
        value: row.mainBalanceZar,
        caption: `${figure(row.idleMonthsOfIncome ?? 0)} months of income`,
      };
    case "forex_growth":
      return {
        kind: "count",
        value: row.forexTripsLast3m ?? 0,
        unit: "trips",
        caption: `last 3 months, up from ${figure(row.forexTripsFirst3m ?? 0)}`,
      };
    case "salary_increase":
      return {
        kind: "amount",
        value: row.highestSalaryZar ?? 0,
        caption: `monthly salary, up ${figure(row.salaryRaisePct ?? 0)}%`,
      };
    case "upgrade_candidate":
      return {
        kind: "amount",
        value: row.monthlyIncomeZar,
        caption: `monthly income, Signature from ${formatRand(UPGRADE_THRESHOLD).replace(".00", "")}`,
      };
    default:
      return null;
  }
}
