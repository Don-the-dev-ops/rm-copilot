/**
 * Mock data for RM Copilot. Synthetic: no real people, accounts or transactions.
 *
 * The contract is the Azure SQL `app` views (serving/sql/03_views.sql and
 * 05_app_contract.sql). Each exported type below mirrors one view, column for
 * column, in camelCase. Lab 18 replaces the getter bodies at the bottom with
 * queries against those views and keeps the types and signatures.
 *
 * Where the rows come from:
 *   RM-002   the featured book: Gold rows for that RM pasted from exports/gold
 *            (client_360, client_signals, anomaly_transactions). The getters derive
 *            what the views derive (top signal, call rank, totals) with the same
 *            rules, so the screens see what SQL will return.
 *   others   real names and counts per signal from the same Gold run, with a small
 *            generated book that matches those counts.
 *
 * Signal rules (from databricks/03_gold_build.ipynb):
 *   possible fraud   online, foreign merchant, R40,000 or more, 00:00 to 05:59 SAST
 *   forex growth     8 or more foreign travel transactions in the last 3 months
 *   idle cash        current account balance above 4 months of income
 *   salary increase  highest salary credit above the lowest
 *   upgrade          Private Banking client earning R92,000 or more a month
 */
import { parseBrief } from "@/lib/parse-brief";
import { signalReason, UPGRADE_THRESHOLD } from "@/lib/signal-text";

export { UPGRADE_THRESHOLD };

// ---------------------------------------------------------------------------
// Signals
// ---------------------------------------------------------------------------

export type SignalKind =
  | "possible_fraud"
  | "idle_cash"
  | "forex_growth"
  | "salary_increase"
  | "upgrade_candidate";

/** Risk signals are ranked above opportunities on the call list. */
export type SignalCategory = "risk" | "opportunity";

export type Segment = "Private Banking" | "Signature";

/** The order the views pick a client's top signal in: risk first, then opportunities. */
export const SIGNAL_ORDER: SignalKind[] = [
  "possible_fraud",
  "idle_cash",
  "forex_growth",
  "salary_increase",
  "upgrade_candidate",
];

/** Labels as v_client_list.top_signal writes them. */
export const SIGNAL_LABELS: Record<SignalKind, string> = {
  possible_fraud: "Possible fraud",
  idle_cash: "Idle cash",
  forex_growth: "Forex growth",
  salary_increase: "Salary increase",
  upgrade_candidate: "Upgrade candidate",
};

/** v_client_list.top_signal for a client with no signal. */
export const NO_SIGNAL_LABEL = "No action today";

export function signalCategoryOf(kind: SignalKind): SignalCategory {
  return kind === "possible_fraud" ? "risk" : "opportunity";
}

// ---------------------------------------------------------------------------
// One type per view
// ---------------------------------------------------------------------------

/** app.v_run_info (one row). */
export type RunInfo = {
  /** Latest transaction date in the book: the date the data runs to. */
  asOfDate: string;
  dataLoadedAtUtc: string;
  lastLoadFinishedUtc: string | null;
};

/** app.v_rm_list, plus two app-side fields. */
export type RelationshipManager = {
  rmId: string;
  rmName: string;
  branch: string;
  clientCount: number;
  /** App-side: the RM the demo opens on. */
  featured: boolean;
  /** App-side: square portrait under /public, or null to show initials. */
  photo: string | null;
};

/** app.v_client_list: one line per client. */
export type ClientRow = {
  clientId: string;
  clientName: string;
  segment: Segment;
  rmId: string;
  rmName: string;
  branch: string;
  city: string;
  yearsAsClient: number;
  clientSinceYear: number;
  monthlyIncomeZar: number;
  /** Current account, in rand. The balance the idle-cash signal looks at. */
  mainBalanceZar: number;
  /** Tax-free savings account, in rand. 0 when the client has none. */
  tfsaBalanceZar: number;
  /** Main account plus tax-free savings, in rand. */
  totalZarBalance: number;
  offshoreBalanceUsd: number;
  cardBalanceZar: number;
  creditLimitZar: number;
  /** 0 to 100. Null when the client has no credit limit. */
  cardUtilisationPct: number | null;
  /** All money out of all accounts in the last 90 days. */
  spendLast90dZar: number;
  txnsLast90d: number;
  signalCount: number;
  anomaly: boolean;
  idleCash: boolean;
  forexGrowth: boolean;
  salaryIncrease: boolean;
  upgradeCandidate: boolean;
  topSignalKind: SignalKind | null;
  /** Label, or "No action today". */
  topSignal: string;
  signalCategory: SignalCategory | null;
  /** 1 (fraud) to 5 (upgrade); null without a signal. */
  signalPriority: number | null;
  /** How strong the top signal is, used to rank clients inside the same signal. */
  signalStrength: number | null;
  lastTxnDate: string;
};

/** app.v_today_calls: a v_client_list row with a signal and its place in the RM's list. */
export type TodayCallRow = ClientRow & { callRank: number };

/** app.v_client_detail: everything about one client. */
export type ClientDetail = {
  clientId: string;
  firstName: string;
  lastName: string;
  segment: Segment;
  riskProfile: string;
  city: string;
  province: string;
  age: number;
  yearsAsClient: number;
  monthlyIncomeZar: number;
  rmId: string;
  rmName: string;
  branch: string;
  mainBalanceZar: number;
  tfsaBalanceZar: number;
  offshoreBalanceUsd: number;
  accountCount: number;
  creditLimitZar: number;
  cardBalanceZar: number;
  cardUtilisationPct: number | null;
  loanCount: number;
  loansOutstandingZar: number;
  hasHomeLoan: boolean;
  hasVehicleFinance: boolean;
  debtToAnnualIncome: number | null;
  lastTxnDate: string;
  spendLast90dZar: number;
  txnsLast90d: number;
  signalCount: number;
  idleCash: boolean;
  /** Main balance divided by monthly income. */
  idleMonthsOfIncome: number | null;
  forexGrowth: boolean;
  forexTripsFirst3m: number | null;
  forexTripsLast3m: number | null;
  upgradeCandidate: boolean;
  salaryIncrease: boolean;
  lowestSalaryZar: number | null;
  highestSalaryZar: number | null;
  salaryRaisePct: number | null;
  anomaly: boolean;
  anomalyTxnCount: number;
  /** As stored in Gold: money out, so negative. */
  anomalyLargestZar: number | null;
  dataAsOf: string;
};

/** app.v_client_anomaly_summary: one row per client with flagged payments. */
export type ClientAnomalySummary = {
  clientId: string;
  anomalyTxnCount: number;
  /** Money out, shown positive. */
  anomalyTotalZar: number;
  anomalyLargestZar: number;
  earliestHourSast: number;
  latestHourSast: number;
  firstDateSast: string;
  lastDateSast: string;
};

/** app.v_client_anomalies: one flagged payment. */
export type ClientAnomaly = {
  clientId: string;
  txnId: string;
  txnTsUtc: string;
  txnDateSast: string;
  /** Whole hour, 0 to 23. */
  txnHourSast: number;
  /** Money out, shown positive. */
  amountOutZar: number;
  merchantName: string;
  countryCode: string;
  channel: string;
};

/** app.v_rm_summary: dashboard numbers for one RM. */
export type RmSummary = {
  rmId: string;
  bookSize: number;
  riskCount: number;
  opportunityCount: number;
  quietCount: number;
  spendLast90dTotalZar: number;
  txnsLast90dTotal: number;
};

/** app.v_rm_top_spenders: the app keeps spendRank <= 8. */
export type RmTopSpender = {
  rmId: string;
  clientId: string;
  clientName: string;
  spendLast90dZar: number;
  txnsLast90d: number;
  spendRank: number;
};

/** app.v_brief_history: one logged brief. */
export type BriefHistoryRow = {
  briefId: number;
  clientId: string;
  clientName: string;
  rmId: string;
  /** The signal the brief was written for; null for a client with none. */
  signalKind: SignalKind | null;
  /** True when today's earlier brief was served again instead of calling the model. */
  reused: boolean;
  model: string;
  promptVersion: string;
  /** Raw model output in the prompt v7 layout; parse with parseBrief. */
  briefText: string;
  inputTokens: number;
  outputTokens: number;
  createdAtUtc: string;
};

// ---------------------------------------------------------------------------
// App-side types, built from the views above
// ---------------------------------------------------------------------------

/**
 * One client as the screens use it. Lab 18: v_client_list joined to
 * v_client_detail and v_client_anomaly_summary on client_id, call_rank from
 * v_today_calls, and the client's rows from v_client_anomalies.
 */
export type Client = ClientRow &
  ClientDetail & {
    /** Place on the RM's call list; null for a client with no signal. */
    callRank: number | null;
    anomalySummary: ClientAnomalySummary | null;
    /** Flagged payments only, newest first. Other transactions are not exposed. */
    flaggedPayments: ClientAnomaly[];
  };

/** A brief split into its prompt v7 parts by parseBrief. */
export type Brief = {
  headline: string;
  whyNow: string[];
  suggestedAction: string;
  watchOut: string;
  model: string;
  promptVersion: string;
  /** UTC, from created_at_utc. */
  generatedAt: string;
};

/** v_rm_summary plus v_run_info: the numbers at the top of the working screens. */
export type TodaySummary = RmSummary & RunInfo;

export type BriefLogEntry = BriefHistoryRow;

export type BriefHistoryEntry = BriefHistoryRow & {
  /** Label for signalKind, or null. */
  signalLabel: string | null;
  category: SignalCategory | null;
  brief: Brief;
};

/** Stays app-side: how each rule scored against the sealed answer key. */
export type SignalRule = {
  kind: SignalKind;
  label: string;
  rule: string;
  scoredOn: string;
  result: string;
};

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Stands in for app.v_run_info.as_of_date: the Gold run's latest transaction date. */
export const AS_OF = "2026-10-07";
export const MODEL = "deepseek-flash";
export const PROMPT_VERSION = "v7";
/** Dashboard call list length; "See all" leads to the rest. */
export const TODAY_CALLS_SHOWN = 10;
/** v_rm_top_spenders rows the dashboard keeps. */
export const TOP_SPENDERS_SHOWN = 8;

/** The real Gold-to-SQL load: finished 26 Nov 2026 at 14:37 UTC (16:37 SAST), run by hand. */
const runInfo: RunInfo = {
  asOfDate: AS_OF,
  dataLoadedAtUtc: "2026-11-26T14:35:00Z",
  lastLoadFinishedUtc: "2026-11-26T14:37:00Z",
};

/** The 13 RMs as v_rm_list returns them for the Gold run. RM-002 holds the demo book. */
export const relationshipManagers: RelationshipManager[] = [
  { rmId: "RM-001", rmName: "Ayesha Molefe", branch: "Sandton", clientCount: 156, featured: false, photo: "/team/rm-001.jpg" },
  { rmId: "RM-002", rmName: "Nomvula Mahlangu", branch: "Sandton", clientCount: 162, featured: true, photo: "/tour/thandi-portrait.jpg" },
  { rmId: "RM-003", rmName: "Sipho Naidoo", branch: "Cape Town", clientCount: 144, featured: false, photo: "/team/rm-003.jpg" },
  { rmId: "RM-004", rmName: "Thabo Kruger", branch: "Rosebank", clientCount: 156, featured: false, photo: "/team/rm-004.jpg" },
  { rmId: "RM-005", rmName: "Pieter Maseko", branch: "Rosebank", clientCount: 193, featured: false, photo: "/team/rm-005.jpg" },
  { rmId: "RM-006", rmName: "Mandla Naidoo", branch: "Rosebank", clientCount: 146, featured: false, photo: "/team/rm-006.jpg" },
  { rmId: "RM-007", rmName: "Priya Smith", branch: "Sandton", clientCount: 155, featured: false, photo: "/team/rm-007.jpg" },
  { rmId: "RM-008", rmName: "Tshepo Ndlovu", branch: "Sandton", clientCount: 153, featured: false, photo: null },
  { rmId: "RM-009", rmName: "Priya Maseko", branch: "Umhlanga", clientCount: 156, featured: false, photo: "/team/rm-009.jpg" },
  { rmId: "RM-010", rmName: "Refilwe Kruger", branch: "Sandton", clientCount: 171, featured: false, photo: "/team/rm-010.jpg" },
  { rmId: "RM-011", rmName: "Thabo Venter", branch: "Sandton", clientCount: 151, featured: false, photo: null },
  { rmId: "RM-012", rmName: "Kagiso Mahlangu", branch: "Sandton", clientCount: 121, featured: false, photo: null },
  { rmId: "RM-013", rmName: "Anika Molefe", branch: "Rosebank", clientCount: 136, featured: false, photo: "/team/rm-013.jpg" },
];

// ---------------------------------------------------------------------------
// RM-002: Gold rows, copied from exports/gold for rm_id = 'RM-002'
// ---------------------------------------------------------------------------

const GOLD_CLIENT_360 = `
client_id,first_name,last_name,segment,risk_profile,city,province,age,years_as_client,monthly_income_zar,rm_id,rm_name,branch,main_balance_zar,tfsa_balance_zar,offshore_balance_usd,account_count,credit_limit_zar,card_balance_zar,card_utilisation_pct,loan_count,loans_outstanding_zar,has_home_loan,has_vehicle_finance,debt_to_annual_income,last_txn_date,spend_last_90d_zar,txns_last_90d
CL-003a2b80fa,Thabo,Ndlovu,Private Banking,Aggressive,Pretoria,Gauteng,44,4,58200.00,RM-002,Nomvula Mahlangu,Sandton,25970.70,0.00,0.00,1,146000.00,11914.69,8.2,1,363029.27,False,True,0.52,2026-10-07,159767.71,106
CL-031c05aeb7,Naledi,Ndlovu,Private Banking,Moderate,Cape Town,Western Cape,44,4,59600.00,RM-002,Nomvula Mahlangu,Sandton,23688.41,0.00,10144.50,2,149000.00,25683.09,17.2,1,1792421.25,True,False,2.51,2026-10-06,197490.83,121
CL-0349012d37,Dineo,Naidoo,Signature,Aggressive,Pretoria,Gauteng,59,1,121300.00,RM-002,Nomvula Mahlangu,Sandton,163248.93,28154.81,51415.37,3,303000.00,26963.44,8.9,1,3756850.18,True,False,2.58,2026-10-07,345808.31,110
CL-04aa8f144b,Dineo,Venter,Signature,Moderate,Durban,KwaZulu-Natal,53,4,102600.00,RM-002,Nomvula Mahlangu,Sandton,80645.76,29686.74,22912.70,3,256000.00,210521.38,82.2,1,3577809.08,True,False,2.91,2026-10-06,292434.99,116
CL-0507b1fc1c,Themba,Khumalo,Private Banking,Aggressive,Cape Town,Western Cape,60,15,58800.00,RM-002,Nomvula Mahlangu,Sandton,55689.95,0.00,0.00,1,147000.00,32546.73,22.1,1,2087067.08,True,False,2.96,2026-10-07,180211.84,124
CL-05d3a87157,Mpho,Govender,Private Banking,Moderate,Johannesburg,Gauteng,35,7,80200.00,RM-002,Nomvula Mahlangu,Sandton,101364.25,0.00,0.00,1,200000.00,46682.76,23.3,1,2580492.45,True,False,2.68,2026-10-07,279302.20,128
CL-06719770f2,Zanele,Botha,Private Banking,Moderate,Gqeberha,Eastern Cape,49,16,86400.00,RM-002,Nomvula Mahlangu,Sandton,35118.97,260906.20,0.00,2,216000.00,58309.68,27.0,1,1999661.26,True,False,1.93,2026-10-07,320569.79,128
CL-0975179958,Bongani,Nkosi,Signature,Conservative,Pretoria,Gauteng,45,14,128300.00,RM-002,Nomvula Mahlangu,Sandton,48641.99,0.00,56077.94,2,321000.00,143684.47,44.8,1,367932.93,False,True,0.24,2026-10-07,373694.18,119
CL-0b0dc59bd4,Nomvula,Maseko,Private Banking,Conservative,Cape Town,Western Cape,57,13,88200.00,RM-002,Nomvula Mahlangu,Sandton,83542.24,77149.95,0.00,2,220000.00,19136.39,8.7,1,2731359.86,True,False,2.58,2026-10-07,253876.20,114
CL-0b61c50255,Mandla,Mahlangu,Private Banking,Conservative,Durban,KwaZulu-Natal,48,2,73000.00,RM-002,Nomvula Mahlangu,Sandton,88547.93,0.00,18226.64,2,182000.00,75697.47,41.6,1,1757341.39,True,False,2.01,2026-10-07,216312.05,116
CL-0ced6c3c6f,Kagiso,Naidoo,Signature,Conservative,Sandton,Gauteng,51,11,101100.00,RM-002,Nomvula Mahlangu,Sandton,148110.07,356851.90,6897.29,3,253000.00,223123.64,88.2,1,2325163.77,True,False,1.92,2026-10-07,377161.52,128
CL-0db2469637,Ruan,Sithole,Private Banking,Aggressive,Bloemfontein,Free State,40,18,70400.00,RM-002,Nomvula Mahlangu,Sandton,52797.54,58115.23,0.00,2,176000.00,46746.22,26.6,0,0.00,False,False,0.00,2026-10-07,170537.07,108
CL-15b8f7a7f7,Ayesha,Mahlangu,Signature,Moderate,Sandton,Gauteng,64,9,133700.00,RM-002,Nomvula Mahlangu,Sandton,119034.53,68146.82,8478.06,3,334000.00,158611.34,47.5,2,3634235.42,True,True,2.27,2026-10-07,492078.36,126
CL-161df04ee9,Naledi,Nkosi,Private Banking,Conservative,Stellenbosch,Western Cape,32,5,76500.00,RM-002,Nomvula Mahlangu,Sandton,54307.89,72037.49,0.00,2,191000.00,178923.77,93.7,1,2316783.15,True,False,2.52,2026-10-07,282400.40,118
CL-1847010e09,Karabo,Zulu,Private Banking,Aggressive,Sandton,Gauteng,57,11,91700.00,RM-002,Nomvula Mahlangu,Sandton,75179.30,0.00,13358.35,2,229000.00,69396.01,30.3,1,398614.19,False,True,0.36,2026-10-07,310865.60,122
CL-18e7196c4e,Pieter,Maseko,Private Banking,Conservative,Cape Town,Western Cape,63,12,67500.00,RM-002,Nomvula Mahlangu,Sandton,70287.56,0.00,0.00,1,169000.00,20525.49,12.1,1,214497.17,False,True,0.26,2026-10-07,184248.38,125
CL-19f757e4fd,Ayesha,Pillay,Private Banking,Conservative,Sandton,Gauteng,32,5,70200.00,RM-002,Nomvula Mahlangu,Sandton,69996.39,65995.15,0.00,2,176000.00,25853.42,14.7,1,2324499.42,True,False,2.76,2026-10-07,234118.56,122
CL-1a66c082c9,Johan,Khumalo,Private Banking,Aggressive,Bloemfontein,Free State,55,8,63000.00,RM-002,Nomvula Mahlangu,Sandton,32052.92,0.00,0.00,1,158000.00,8529.88,5.4,0,0.00,False,False,0.00,2026-10-07,176370.96,108
CL-1a8c811898,Refilwe,Mahlangu,Private Banking,Moderate,Umhlanga,KwaZulu-Natal,49,13,60100.00,RM-002,Nomvula Mahlangu,Sandton,24278.20,0.00,18372.96,2,150000.00,144963.61,96.6,1,934333.02,True,False,1.30,2026-10-07,198889.71,104
CL-1ef9dba5ad,Bongani,Botha,Private Banking,Moderate,Mbombela,Mpumalanga,57,3,65200.00,RM-002,Nomvula Mahlangu,Sandton,27911.45,0.00,0.00,1,163000.00,8572.91,5.3,1,2264355.96,True,False,2.89,2026-10-07,182557.09,103
CL-1fab465004,Karabo,Mahlangu,Private Banking,Conservative,Gqeberha,Eastern Cape,58,2,81100.00,RM-002,Nomvula Mahlangu,Sandton,66096.76,0.00,0.00,1,203000.00,173515.79,85.5,1,2143322.25,True,False,2.20,2026-10-07,335681.70,139
CL-213fec23f6,Bongani,Mahlangu,Signature,Moderate,Cape Town,Western Cape,50,14,248100.00,RM-002,Nomvula Mahlangu,Sandton,287107.60,131672.91,80174.78,3,620000.00,68631.16,11.1,0,0.00,False,False,0.00,2026-10-06,694613.93,111
CL-27028b7dbc,Sipho,Ndlovu,Private Banking,Conservative,Stellenbosch,Western Cape,55,14,77900.00,RM-002,Nomvula Mahlangu,Sandton,673382.67,148972.01,0.00,2,195000.00,9853.27,5.1,1,2370403.53,True,False,2.54,2026-10-07,141913.57,103
CL-27719be68a,Pieter,Molefe,Private Banking,Moderate,Umhlanga,KwaZulu-Natal,54,9,65900.00,RM-002,Nomvula Mahlangu,Sandton,55435.58,257219.76,0.00,2,165000.00,62022.11,37.6,1,1977528.54,True,False,2.50,2026-10-07,185431.88,111
CL-27c3d0932a,Themba,Mthembu,Private Banking,Aggressive,Umhlanga,KwaZulu-Natal,34,12,63800.00,RM-002,Nomvula Mahlangu,Sandton,78602.77,0.00,0.00,1,160000.00,56466.98,35.3,0,0.00,False,False,0.00,2026-10-07,244114.99,125
CL-2a807f522c,Karabo,Zulu,Private Banking,Conservative,Durban,KwaZulu-Natal,45,18,61800.00,RM-002,Nomvula Mahlangu,Sandton,29126.26,0.00,0.00,1,154000.00,50589.39,32.9,1,1105130.20,True,False,1.49,2026-10-07,174906.65,126
CL-2c94ff84c0,Ruan,Venter,Signature,Conservative,Durban,KwaZulu-Natal,41,8,246400.00,RM-002,Nomvula Mahlangu,Sandton,120984.09,0.00,111617.50,2,616000.00,162228.32,26.3,0,0.00,False,False,0.00,2026-10-07,658621.47,110
CL-2cd7ecfc71,Karabo,Naidoo,Signature,Moderate,Bloemfontein,Free State,42,10,137000.00,RM-002,Nomvula Mahlangu,Sandton,122660.96,246689.17,53105.08,3,342000.00,156777.12,45.8,1,1008474.58,False,True,0.61,2026-10-06,490134.47,132
CL-2d94d61567,Zanele,Botha,Signature,Moderate,Stellenbosch,Western Cape,49,16,220200.00,RM-002,Nomvula Mahlangu,Sandton,252131.05,384549.80,85084.14,3,550000.00,492118.70,89.5,1,2696952.67,True,False,1.02,2026-10-07,763911.56,121
CL-2dfa3adf34,Themba,Zulu,Private Banking,Aggressive,Mbombela,Mpumalanga,47,7,80500.00,RM-002,Nomvula Mahlangu,Sandton,42064.36,43407.61,0.00,2,201000.00,61540.63,30.6,1,349422.24,False,True,0.36,2026-10-07,222446.63,117
CL-3000b97226,Bongani,Maseko,Private Banking,Moderate,Johannesburg,Gauteng,53,13,81000.00,RM-002,Nomvula Mahlangu,Sandton,35786.65,0.00,0.00,1,202000.00,84404.56,41.8,1,611477.75,False,True,0.63,2026-10-07,284624.82,126
CL-30598b20ca,Naledi,Naidoo,Private Banking,Conservative,Pretoria,Gauteng,39,4,71600.00,RM-002,Nomvula Mahlangu,Sandton,76467.12,102088.90,20442.03,3,179000.00,29818.67,16.7,1,2528327.22,True,False,2.94,2026-10-07,251407.03,135
CL-320e72a22a,Mpho,Botha,Signature,Moderate,Stellenbosch,Western Cape,50,3,152700.00,RM-002,Nomvula Mahlangu,Sandton,55604.69,0.00,15194.99,2,382000.00,36880.58,9.7,1,4483798.44,True,False,2.45,2026-10-07,462387.92,108
CL-3297911483,Anika,Botha,Private Banking,Aggressive,Stellenbosch,Western Cape,41,9,61600.00,RM-002,Nomvula Mahlangu,Sandton,58779.82,118560.90,0.00,2,154000.00,69373.32,45.0,1,2229321.49,True,False,3.02,2026-10-07,241491.06,130
CL-335907ea79,Mpho,Maseko,Private Banking,Conservative,Umhlanga,KwaZulu-Natal,39,4,73300.00,RM-002,Nomvula Mahlangu,Sandton,100263.80,0.00,32814.40,2,183000.00,12750.91,7.0,1,201428.56,False,True,0.23,2026-10-07,193405.45,114
CL-340aebbca5,Nomvula,Botha,Private Banking,Moderate,Pretoria,Gauteng,33,10,60800.00,RM-002,Nomvula Mahlangu,Sandton,31076.50,74406.53,0.00,2,152000.00,40550.73,26.7,1,1724326.70,True,False,2.36,2026-10-07,164390.11,120
CL-3416d1c0ae,Anika,Botha,Private Banking,Moderate,Durban,KwaZulu-Natal,52,10,64600.00,RM-002,Nomvula Mahlangu,Sandton,48784.89,331643.64,0.00,2,162000.00,16730.77,10.3,1,228868.56,False,True,0.30,2026-10-07,190222.87,114
CL-38c3229251,Bongani,Kruger,Private Banking,Conservative,Durban,KwaZulu-Natal,58,9,60500.00,RM-002,Nomvula Mahlangu,Sandton,73062.20,273188.04,5126.31,3,151000.00,7345.24,4.9,1,1914658.09,True,False,2.64,2026-10-06,186696.77,118
CL-3964133bea,Johan,Venter,Signature,Moderate,Johannesburg,Gauteng,56,11,124900.00,RM-002,Nomvula Mahlangu,Sandton,114159.79,0.00,12401.48,2,312000.00,34698.80,11.1,1,4292622.95,True,False,2.86,2026-10-07,382303.85,117
CL-3e1388fe89,Nomvula,Govender,Signature,Moderate,Durban,KwaZulu-Natal,64,17,184200.00,RM-002,Nomvula Mahlangu,Sandton,71580.92,213253.67,26104.71,3,460000.00,442889.06,96.3,2,4885095.85,True,True,2.21,2026-10-07,621795.57,120
CL-3ed682a39f,Kagiso,Smith,Signature,Moderate,Cape Town,Western Cape,48,2,147300.00,RM-002,Nomvula Mahlangu,Sandton,179501.61,0.00,71205.36,2,368000.00,120716.37,32.8,1,4262640.80,True,False,2.41,2026-10-07,439922.54,142
CL-4368fed448,Lindiwe,Sithole,Signature,Aggressive,Mbombela,Mpumalanga,66,9,210400.00,RM-002,Nomvula Mahlangu,Sandton,236750.20,0.00,11806.29,2,526000.00,21566.02,4.1,1,5202810.37,True,False,2.06,2026-10-07,571596.03,117
CL-43ee536f2b,Ruan,van der Merwe,Private Banking,Moderate,Mbombela,Mpumalanga,48,9,76100.00,RM-002,Nomvula Mahlangu,Sandton,76348.00,0.00,25133.16,2,190000.00,45182.94,23.8,1,2336108.63,True,False,2.56,2026-10-07,324631.52,126
CL-451a0eb112,Sipho,Mahlangu,Private Banking,Moderate,Gqeberha,Eastern Cape,38,5,60200.00,RM-002,Nomvula Mahlangu,Sandton,82732.81,0.00,0.00,1,150000.00,133928.70,89.3,1,71549.54,False,True,0.10,2026-10-07,195226.42,120
CL-48626ba124,Dineo,Ndlovu,Signature,Aggressive,Pretoria,Gauteng,57,8,145200.00,RM-002,Nomvula Mahlangu,Sandton,119783.58,0.00,66247.13,2,363000.00,181912.03,50.1,1,3845225.99,True,False,2.21,2026-10-07,552803.70,127
CL-4c7c62c1f7,Dineo,Molefe,Private Banking,Moderate,Mbombela,Mpumalanga,63,11,87800.00,RM-002,Nomvula Mahlangu,Sandton,81393.32,0.00,43387.99,2,220000.00,19296.90,8.8,1,300963.65,False,True,0.29,2026-10-06,244051.51,98
CL-4f5b450357,Mpho,Naidoo,Private Banking,Moderate,Johannesburg,Gauteng,47,4,64700.00,RM-002,Nomvula Mahlangu,Sandton,93579.77,112073.11,0.00,2,162000.00,34038.69,21.0,1,367302.83,False,True,0.47,2026-10-07,237416.01,107
CL-4f85917783,Thabo,Khumalo,Private Banking,Moderate,Umhlanga,KwaZulu-Natal,40,16,126500.00,RM-002,Nomvula Mahlangu,Sandton,52948.37,0.00,0.00,1,316000.00,26916.74,8.5,1,854472.28,False,True,0.56,2026-10-07,413142.89,138
CL-5180e3a0e6,Dineo,Kruger,Private Banking,Aggressive,Durban,KwaZulu-Natal,65,10,85600.00,RM-002,Nomvula Mahlangu,Sandton,67281.56,333222.57,0.00,2,214000.00,31958.99,14.9,1,2390775.58,True,False,2.33,2026-10-06,238712.53,106
CL-5d4bab61ad,Karabo,Venter,Signature,Moderate,Sandton,Gauteng,61,12,210600.00,RM-002,Nomvula Mahlangu,Sandton,73860.67,0.00,30592.72,2,526000.00,128291.14,24.4,1,6398384.96,True,False,2.53,2026-10-07,607383.79,119
CL-5db1b5e77a,Ruan,Botha,Private Banking,Conservative,Sandton,Gauteng,37,10,81200.00,RM-002,Nomvula Mahlangu,Sandton,655429.49,0.00,0.00,1,203000.00,39638.64,19.5,1,210667.66,False,True,0.22,2026-10-07,158899.67,130
CL-5def5417b3,Naledi,Nkosi,Signature,Aggressive,Johannesburg,Gauteng,46,13,171100.00,RM-002,Nomvula Mahlangu,Sandton,225141.23,45852.79,66181.02,3,428000.00,168034.39,39.3,1,509360.99,False,True,0.25,2026-10-06,501472.40,108
CL-5e516ec94f,Karabo,Pretorius,Private Banking,Moderate,Pretoria,Gauteng,32,5,66600.00,RM-002,Nomvula Mahlangu,Sandton,83197.63,86744.61,0.00,2,166000.00,26487.01,16.0,1,1735715.30,True,False,2.17,2026-10-06,254407.48,124
CL-5ed35b4407,Themba,Ndlovu,Private Banking,Aggressive,Sandton,Gauteng,30,2,81800.00,RM-002,Nomvula Mahlangu,Sandton,110728.55,27247.43,0.00,2,204000.00,14497.67,7.1,1,2400125.46,True,False,2.45,2026-10-07,231016.24,120
CL-62dbdac83c,Charlene,Nkosi,Signature,Moderate,Umhlanga,KwaZulu-Natal,63,13,249800.00,RM-002,Nomvula Mahlangu,Sandton,274316.34,0.00,25643.36,2,624000.00,502707.38,80.6,1,7129262.28,True,False,2.38,2026-10-07,768535.00,124
CL-64f4826973,Johan,Pretorius,Signature,Aggressive,Durban,KwaZulu-Natal,32,10,153700.00,RM-002,Nomvula Mahlangu,Sandton,1820134.68,0.00,19171.50,2,384000.00,32045.30,8.3,1,4831506.05,True,False,2.62,2026-10-07,342767.22,124
CL-6a88cc026c,Themba,Molefe,Signature,Conservative,Johannesburg,Gauteng,50,7,172200.00,RM-002,Nomvula Mahlangu,Sandton,247367.65,79851.48,37498.17,3,430000.00,83250.39,19.4,1,3884940.91,True,False,1.88,2026-10-07,571532.45,125
CL-6dd4c83abc,Charlene,Govender,Private Banking,Moderate,Umhlanga,KwaZulu-Natal,57,6,77800.00,RM-002,Nomvula Mahlangu,Sandton,76000.98,117254.13,0.00,2,194000.00,105575.22,54.4,1,2362496.94,True,False,2.53,2026-10-07,261155.32,118
CL-7171a36add,Bongani,Sithole,Private Banking,Conservative,Johannesburg,Gauteng,33,8,82200.00,RM-002,Nomvula Mahlangu,Sandton,46064.81,109988.32,0.00,2,206000.00,182518.79,88.6,1,223825.02,False,True,0.23,2026-10-07,339750.98,123
CL-71e1313bed,Ayesha,Pretorius,Private Banking,Moderate,Mbombela,Mpumalanga,40,8,88500.00,RM-002,Nomvula Mahlangu,Sandton,63596.42,46902.49,0.00,2,221000.00,76969.99,34.8,0,0.00,False,False,0.00,2026-10-07,361236.96,115
CL-721109f71a,Charlene,Mthembu,Private Banking,Moderate,Durban,KwaZulu-Natal,51,10,80100.00,RM-002,Nomvula Mahlangu,Sandton,67683.44,0.00,0.00,1,200000.00,18344.38,9.2,0,0.00,False,False,0.00,2026-10-07,234339.75,118
CL-751278c126,Zanele,Venter,Signature,Moderate,Sandton,Gauteng,55,4,235700.00,RM-002,Nomvula Mahlangu,Sandton,2288216.25,97340.23,12192.12,3,589000.00,47392.89,8.0,1,5794829.08,True,False,2.05,2026-10-07,533904.96,121
CL-76aca2e448,Ayesha,Govender,Private Banking,Moderate,Bloemfontein,Free State,54,7,114600.00,RM-002,Nomvula Mahlangu,Sandton,140391.58,100119.82,0.00,2,286000.00,231804.18,81.1,1,3296523.79,True,False,2.40,2026-10-07,358405.46,120
CL-7b6de6e5bb,Mpho,Pillay,Private Banking,Moderate,Umhlanga,KwaZulu-Natal,62,3,90400.00,RM-002,Nomvula Mahlangu,Sandton,87870.07,0.00,0.00,1,226000.00,43324.39,19.2,1,2779523.38,True,False,2.56,2026-10-06,294364.76,124
CL-7f83a850df,Ruan,Molefe,Private Banking,Conservative,Stellenbosch,Western Cape,32,9,60300.00,RM-002,Nomvula Mahlangu,Sandton,80335.74,88664.82,17899.01,3,151000.00,109234.14,72.3,1,1459286.56,True,False,2.02,2026-10-07,261496.11,118
CL-7fc93f97cb,Lerato,Nkosi,Private Banking,Moderate,Umhlanga,KwaZulu-Natal,33,6,78300.00,RM-002,Nomvula Mahlangu,Sandton,56775.84,0.00,0.00,1,196000.00,90207.39,46.0,0,0.00,False,False,0.00,2026-10-06,296705.45,115
CL-809a54a045,Sipho,Kruger,Private Banking,Moderate,Pretoria,Gauteng,51,14,79100.00,RM-002,Nomvula Mahlangu,Sandton,88833.30,58204.35,0.00,2,198000.00,84907.01,42.9,1,2054789.54,True,False,2.16,2026-10-06,232765.24,125
CL-81302cddd5,Naledi,Naidoo,Private Banking,Aggressive,Bloemfontein,Free State,32,2,68400.00,RM-002,Nomvula Mahlangu,Sandton,96589.92,70204.32,0.00,2,171000.00,80380.55,47.0,1,2386140.30,True,False,2.91,2026-10-06,215576.77,125
CL-8192147438,Bongani,van der Merwe,Private Banking,Aggressive,Sandton,Gauteng,51,17,68600.00,RM-002,Nomvula Mahlangu,Sandton,611429.76,0.00,0.00,1,172000.00,61553.04,35.8,1,1509908.86,True,False,1.83,2026-10-07,149156.49,113
CL-8804d52414,Priya,Kruger,Private Banking,Conservative,Cape Town,Western Cape,56,14,58600.00,RM-002,Nomvula Mahlangu,Sandton,39382.67,82421.65,0.00,2,146000.00,129530.60,88.7,1,1509816.22,True,False,2.15,2026-10-06,176417.30,114
CL-88f1701099,Nomvula,Botha,Signature,Moderate,Durban,KwaZulu-Natal,35,8,201200.00,RM-002,Nomvula Mahlangu,Sandton,153919.53,116905.84,76203.99,3,503000.00,429393.66,85.4,1,500770.99,False,True,0.21,2026-10-07,543728.71,119
CL-8949e7708b,Anika,Mahlangu,Private Banking,Moderate,Cape Town,Western Cape,57,10,72700.00,RM-002,Nomvula Mahlangu,Sandton,64175.66,99681.09,0.00,2,182000.00,15143.38,8.3,1,1996998.96,True,False,2.29,2026-10-07,201526.11,111
CL-8ace3a10b2,Dineo,Molefe,Signature,Moderate,Sandton,Gauteng,48,2,133800.00,RM-002,Nomvula Mahlangu,Sandton,192429.82,0.00,32918.89,2,334000.00,39866.40,11.9,1,3738604.41,True,False,2.33,2026-10-07,354270.19,124
CL-8b817a9e09,Zanele,Zulu,Private Banking,Moderate,Cape Town,Western Cape,47,13,65900.00,RM-002,Nomvula Mahlangu,Sandton,45938.75,41433.47,25848.84,3,165000.00,32371.74,19.6,1,2071079.27,True,False,2.62,2026-10-07,166027.55,101
CL-8be4b0de8c,Kagiso,Botha,Signature,Conservative,Stellenbosch,Western Cape,34,11,242500.00,RM-002,Nomvula Mahlangu,Sandton,214740.73,153230.86,82565.69,3,606000.00,52761.76,8.7,1,8010279.30,True,False,2.75,2026-10-07,692615.35,119
CL-8c9266af89,Mpho,Mthembu,Private Banking,Aggressive,Umhlanga,KwaZulu-Natal,33,9,106600.00,RM-002,Nomvula Mahlangu,Sandton,68625.49,0.00,0.00,1,266000.00,94240.00,35.4,1,3959706.06,True,False,3.10,2026-10-07,294954.57,108
CL-8d6c254bed,Dineo,Mokoena,Private Banking,Conservative,Durban,KwaZulu-Natal,32,1,91700.00,RM-002,Nomvula Mahlangu,Sandton,606338.59,0.00,0.00,1,229000.00,9912.53,4.3,2,2751202.01,True,True,2.50,2026-10-07,178741.06,121
CL-8f8bf9b8a4,Kagiso,Mokoena,Private Banking,Conservative,Umhlanga,KwaZulu-Natal,29,3,85300.00,RM-002,Nomvula Mahlangu,Sandton,68655.74,96282.01,35837.40,3,213000.00,20680.53,9.7,1,2925984.34,True,False,2.86,2026-10-07,231976.93,128
CL-919121475a,Lerato,Govender,Signature,Moderate,Bloemfontein,Free State,52,9,235600.00,RM-002,Nomvula Mahlangu,Sandton,191814.13,69565.37,13368.41,3,589000.00,72189.78,12.3,1,5744901.62,True,False,2.03,2026-10-06,723946.62,123
CL-959f218060,Kagiso,Khumalo,Private Banking,Conservative,Bloemfontein,Free State,65,13,82400.00,RM-002,Nomvula Mahlangu,Sandton,84704.25,71445.31,0.00,2,206000.00,69778.72,33.9,1,633556.57,False,True,0.64,2026-10-07,245152.39,118
CL-99ce9e274b,Naledi,Mokoena,Private Banking,Moderate,Bloemfontein,Free State,49,2,135700.00,RM-002,Nomvula Mahlangu,Sandton,197564.99,137535.16,0.00,2,339000.00,78902.08,23.3,0,0.00,False,False,0.00,2026-10-06,340015.74,103
CL-9a8856b991,Sipho,Pillay,Private Banking,Aggressive,Mbombela,Mpumalanga,36,10,104300.00,RM-002,Nomvula Mahlangu,Sandton,84976.87,144553.75,0.00,2,261000.00,122477.81,46.9,1,2959058.20,True,False,2.36,2026-10-07,312544.05,123
CL-9d8205b04b,Mpho,Venter,Signature,Moderate,Durban,KwaZulu-Natal,55,10,100700.00,RM-002,Nomvula Mahlangu,Sandton,116006.11,0.00,45635.31,2,252000.00,63972.28,25.4,0,0.00,False,False,0.00,2026-10-06,348061.29,136
CL-9eed3c4508,Anika,Venter,Private Banking,Aggressive,Pretoria,Gauteng,47,5,66800.00,RM-002,Nomvula Mahlangu,Sandton,84779.77,0.00,19085.31,2,167000.00,151587.06,90.8,1,1916456.18,True,False,2.39,2026-10-07,212771.25,121
CL-a19aba9a42,Lwazi,Pretorius,Signature,Moderate,Gqeberha,Eastern Cape,38,16,212500.00,RM-002,Nomvula Mahlangu,Sandton,116252.65,160060.78,33509.93,3,531000.00,130533.72,24.6,1,5101820.16,True,False,2.00,2026-10-07,688244.34,119
CL-a3af7baecc,Lwazi,Govender,Private Banking,Aggressive,Johannesburg,Gauteng,43,13,59800.00,RM-002,Nomvula Mahlangu,Sandton,65895.42,0.00,0.00,1,150000.00,67715.46,45.1,0,0.00,False,False,0.00,2026-10-07,213292.06,112
CL-a55b990c53,Ayesha,Botha,Signature,Aggressive,Gqeberha,Eastern Cape,36,2,93300.00,RM-002,Nomvula Mahlangu,Sandton,976732.47,0.00,16067.74,2,233000.00,114101.04,49.0,0,0.00,False,False,0.00,2026-10-07,174579.95,122
CL-a602f55e61,Dineo,Mokoena,Private Banking,Conservative,Mbombela,Mpumalanga,37,4,85900.00,RM-002,Nomvula Mahlangu,Sandton,1004612.93,0.00,8146.40,2,215000.00,27331.64,12.7,1,276531.10,False,True,0.27,2026-10-07,162265.69,118
CL-a662baa10a,Lindiwe,Mahlangu,Private Banking,Moderate,Gqeberha,Eastern Cape,36,5,109000.00,RM-002,Nomvula Mahlangu,Sandton,58626.19,110626.19,0.00,2,272000.00,8768.82,3.2,1,3051287.87,True,False,2.33,2026-10-07,313676.06,128
CL-a6cc621806,Themba,Naidoo,Signature,Moderate,Umhlanga,KwaZulu-Natal,62,15,238800.00,RM-002,Nomvula Mahlangu,Sandton,274395.00,213399.25,118666.73,3,597000.00,219286.55,36.7,1,5273976.36,True,False,1.84,2026-10-06,724303.77,108
CL-a72a375a0e,Pieter,Kruger,Private Banking,Moderate,Mbombela,Mpumalanga,34,5,65800.00,RM-002,Nomvula Mahlangu,Sandton,47720.16,0.00,0.00,1,164000.00,6089.21,3.7,2,2309182.77,True,True,2.92,2026-10-05,186182.50,111
CL-a7fe800b76,Zanele,Ndlovu,Private Banking,Moderate,Durban,KwaZulu-Natal,56,4,137500.00,RM-002,Nomvula Mahlangu,Sandton,146948.06,111949.75,0.00,2,344000.00,143322.56,41.7,1,728169.88,False,True,0.44,2026-10-07,363748.74,117
CL-a957ec6cd5,Zanele,Dlamini,Private Banking,Moderate,Johannesburg,Gauteng,61,1,128900.00,RM-002,Nomvula Mahlangu,Sandton,81209.13,0.00,13702.74,2,322000.00,22411.71,7.0,1,4875499.67,True,False,3.15,2026-10-07,362469.85,119
CL-aa108989bf,Zanele,Ndlovu,Private Banking,Aggressive,Durban,KwaZulu-Natal,56,16,85900.00,RM-002,Nomvula Mahlangu,Sandton,81922.18,0.00,0.00,1,215000.00,113439.24,52.8,1,1796098.47,True,False,1.74,2026-10-07,351750.21,121
CL-ac152e36f8,Refilwe,Molefe,Private Banking,Aggressive,Sandton,Gauteng,49,14,123600.00,RM-002,Nomvula Mahlangu,Sandton,113427.08,259430.83,0.00,2,309000.00,64273.55,20.8,1,3032408.40,True,False,2.04,2026-10-07,335746.36,123
CL-ac5801a7b1,Karabo,Venter,Private Banking,Moderate,Pretoria,Gauteng,64,3,122000.00,RM-002,Nomvula Mahlangu,Sandton,180393.99,0.00,6288.59,2,305000.00,19697.06,6.5,1,4726283.68,True,False,3.23,2026-10-07,376158.10,120
CL-ad1992d985,Lindiwe,Govender,Private Banking,Moderate,Pretoria,Gauteng,48,11,94800.00,RM-002,Nomvula Mahlangu,Sandton,45503.64,0.00,0.00,1,237000.00,105388.23,44.5,1,2508166.02,True,False,2.20,2026-10-07,235087.50,97
CL-ad35af023b,Johan,Nkosi,Private Banking,Conservative,Johannesburg,Gauteng,52,2,86800.00,RM-002,Nomvula Mahlangu,Sandton,106092.41,36373.77,0.00,2,217000.00,198729.56,91.6,1,2347892.04,True,False,2.25,2026-10-07,301401.00,115
CL-b0fdea4c87,Johan,Ndlovu,Private Banking,Moderate,Durban,KwaZulu-Natal,42,11,69300.00,RM-002,Nomvula Mahlangu,Sandton,64308.67,0.00,28931.56,2,173000.00,120806.83,69.8,1,223444.69,False,True,0.27,2026-10-07,291629.29,123
CL-b13c71cb8a,Bongani,Botha,Private Banking,Moderate,Cape Town,Western Cape,63,1,127100.00,RM-002,Nomvula Mahlangu,Sandton,171284.36,0.00,0.00,1,318000.00,34645.30,10.9,1,4211302.85,True,False,2.76,2026-10-07,375243.40,108
CL-b1446ed661,Lerato,Khumalo,Private Banking,Moderate,Gqeberha,Eastern Cape,62,12,67600.00,RM-002,Nomvula Mahlangu,Sandton,97877.26,0.00,0.00,1,169000.00,13574.41,8.0,1,2290254.14,True,False,2.82,2026-10-07,186496.12,112
CL-b30954c2ef,Anika,Zulu,Signature,Conservative,Bloemfontein,Free State,36,12,158100.00,RM-002,Nomvula Mahlangu,Sandton,153017.58,0.00,46473.10,2,395000.00,381456.16,96.6,1,4141849.28,True,False,2.18,2026-10-06,559458.13,132
CL-b30de4f5a2,Tshepo,Pretorius,Signature,Moderate,Umhlanga,KwaZulu-Natal,65,2,181400.00,RM-002,Nomvula Mahlangu,Sandton,223456.14,80031.82,78130.60,3,454000.00,421289.48,92.8,1,6300488.67,True,False,2.89,2026-10-07,595604.51,128
CL-b442d39096,Mandla,Molefe,Signature,Moderate,Pretoria,Gauteng,32,1,225300.00,RM-002,Nomvula Mahlangu,Sandton,258587.47,0.00,50770.81,2,563000.00,201607.79,35.8,1,8911329.58,True,False,3.30,2026-10-06,616622.13,116
CL-b4b1f5e6b8,Charlene,Dlamini,Private Banking,Moderate,Stellenbosch,Western Cape,50,3,71000.00,RM-002,Nomvula Mahlangu,Sandton,92418.11,31041.67,0.00,2,178000.00,59480.99,33.4,1,2183741.71,True,False,2.56,2026-10-06,250153.15,115
CL-b4f3935dc4,Pieter,Mthembu,Private Banking,Moderate,Johannesburg,Gauteng,58,16,107800.00,RM-002,Nomvula Mahlangu,Sandton,151354.65,0.00,0.00,1,270000.00,100717.97,37.3,1,2758260.31,True,False,2.13,2026-10-07,349617.92,123
CL-b51978d5e6,Kagiso,Mokoena,Private Banking,Moderate,Gqeberha,Eastern Cape,61,15,104500.00,RM-002,Nomvula Mahlangu,Sandton,127513.48,347332.33,29395.03,3,261000.00,27043.25,10.4,1,2534714.27,True,False,2.02,2026-10-07,320362.41,114
CL-b55f6e60cd,Thabo,Mthembu,Signature,Moderate,Umhlanga,KwaZulu-Natal,55,17,171400.00,RM-002,Nomvula Mahlangu,Sandton,140440.44,345857.43,66386.73,3,428000.00,81597.33,19.1,0,0.00,False,False,0.00,2026-10-06,488373.83,104
CL-b93d8fc44c,Anika,van der Merwe,Private Banking,Aggressive,Gqeberha,Eastern Cape,36,1,86200.00,RM-002,Nomvula Mahlangu,Sandton,62917.12,69034.36,0.00,2,216000.00,10891.59,5.0,1,3235745.59,True,False,3.13,2026-10-07,251876.88,119
CL-bb07addb6f,Kagiso,Botha,Private Banking,Conservative,Stellenbosch,Western Cape,47,14,84300.00,RM-002,Nomvula Mahlangu,Sandton,120573.36,114836.33,33457.47,3,211000.00,22997.83,10.9,1,1638598.12,True,False,1.62,2026-10-07,274030.86,128
CL-bb67e76800,Charlene,Mthembu,Signature,Moderate,Durban,KwaZulu-Natal,61,8,200700.00,RM-002,Nomvula Mahlangu,Sandton,261711.77,84701.45,41422.22,3,502000.00,145996.90,29.1,1,7239278.74,True,False,3.01,2026-10-07,597827.24,110
CL-bb9d378a09,Lwazi,Naidoo,Signature,Conservative,Durban,KwaZulu-Natal,34,5,114100.00,RM-002,Nomvula Mahlangu,Sandton,147847.92,96191.93,5834.51,3,285000.00,49606.27,17.4,1,533051.34,False,True,0.39,2026-10-07,360615.51,134
CL-bbaa04bbef,Johan,Smith,Private Banking,Moderate,Pretoria,Gauteng,66,13,78400.00,RM-002,Nomvula Mahlangu,Sandton,73023.25,101512.67,0.00,2,196000.00,20793.45,10.6,1,2903309.89,True,False,3.09,2026-10-06,221939.33,101
CL-bd5d6f583e,Lwazi,Mthembu,Private Banking,Aggressive,Mbombela,Mpumalanga,45,13,68100.00,RM-002,Nomvula Mahlangu,Sandton,98541.36,85960.73,0.00,2,170000.00,7476.77,4.4,1,1601192.40,True,False,1.96,2026-10-07,198873.62,116
CL-c0e2932ba8,Charlene,Venter,Signature,Moderate,Umhlanga,KwaZulu-Natal,57,14,240100.00,RM-002,Nomvula Mahlangu,Sandton,195192.56,0.00,101955.39,2,600000.00,92776.73,15.5,1,6346475.58,True,False,2.20,2026-10-07,742036.67,117
CL-c1702efb48,Nomvula,Maseko,Private Banking,Moderate,Bloemfontein,Free State,57,8,78900.00,RM-002,Nomvula Mahlangu,Sandton,814932.31,0.00,0.00,1,197000.00,16692.76,8.5,2,2300820.24,True,True,2.43,2026-10-06,187600.25,119
CL-c2c9fe63ad,Ayesha,Mahlangu,Private Banking,Conservative,Bloemfontein,Free State,51,5,59800.00,RM-002,Nomvula Mahlangu,Sandton,25682.58,109027.83,0.00,2,150000.00,134584.35,89.7,1,210309.30,False,True,0.29,2026-10-07,158042.34,117
CL-c50d1e5e1c,Refilwe,Naidoo,Private Banking,Moderate,Pretoria,Gauteng,48,11,91100.00,RM-002,Nomvula Mahlangu,Sandton,72205.71,0.00,0.00,1,228000.00,208593.48,91.5,0,0.00,False,False,0.00,2026-10-07,309506.13,125
CL-c5bf1ba059,Ruan,Dlamini,Private Banking,Moderate,Sandton,Gauteng,51,2,75200.00,RM-002,Nomvula Mahlangu,Sandton,46782.36,0.00,0.00,1,188000.00,79417.14,42.2,1,1821951.97,True,False,2.02,2026-10-07,210869.09,116
CL-c90cf51294,Kagiso,Venter,Private Banking,Aggressive,Durban,KwaZulu-Natal,40,10,64800.00,RM-002,Nomvula Mahlangu,Sandton,484967.57,0.00,0.00,1,162000.00,146870.77,90.7,1,2163183.93,True,False,2.78,2026-10-07,147026.16,125
CL-caa34b5852,Zanele,Pretorius,Signature,Conservative,Gqeberha,Eastern Cape,34,5,230100.00,RM-002,Nomvula Mahlangu,Sandton,188618.61,77795.66,90216.79,3,575000.00,251848.99,43.8,1,967626.67,False,True,0.35,2026-10-05,543422.34,99
CL-caa3f4cf66,Tshepo,Mahlangu,Private Banking,Aggressive,Bloemfontein,Free State,31,4,71600.00,RM-002,Nomvula Mahlangu,Sandton,59080.18,29220.59,0.00,2,179000.00,72642.16,40.6,1,2713797.64,True,False,3.16,2026-10-06,276229.54,128
CL-cb3bb0d5c9,Ayesha,Mahlangu,Signature,Moderate,Cape Town,Western Cape,35,8,220400.00,RM-002,Nomvula Mahlangu,Sandton,88184.29,0.00,50232.31,2,551000.00,459518.43,83.4,0,0.00,False,False,0.00,2026-10-07,581005.91,111
CL-cd188d2b48,Johan,Venter,Private Banking,Moderate,Stellenbosch,Western Cape,57,8,66000.00,RM-002,Nomvula Mahlangu,Sandton,41727.07,0.00,0.00,1,165000.00,17785.06,10.8,1,1684112.55,True,False,2.13,2026-10-07,212196.94,123
CL-cdd56b6c37,Thabo,Maseko,Signature,Moderate,Pretoria,Gauteng,44,8,176500.00,RM-002,Nomvula Mahlangu,Sandton,150940.10,202023.75,29313.13,3,441000.00,72493.57,16.4,1,4492682.85,True,False,2.12,2026-10-07,611863.42,113
CL-ce3a07825f,Bongani,Pillay,Private Banking,Moderate,Mbombela,Mpumalanga,52,14,86400.00,RM-002,Nomvula Mahlangu,Sandton,88577.36,287565.50,0.00,2,216000.00,53130.35,24.6,1,219012.69,False,True,0.21,2026-10-07,243394.12,101
CL-ce55a0d351,Lindiwe,Nkosi,Private Banking,Moderate,Umhlanga,KwaZulu-Natal,66,12,85200.00,RM-002,Nomvula Mahlangu,Sandton,36380.54,176383.11,0.00,2,213000.00,93887.19,44.1,0,0.00,False,False,0.00,2026-10-07,301413.49,132
CL-ce56bcb4a6,Johan,Nkosi,Private Banking,Conservative,Durban,KwaZulu-Natal,54,14,72900.00,RM-002,Nomvula Mahlangu,Sandton,107621.88,150464.72,24663.61,3,182000.00,69117.60,38.0,1,1572244.01,True,False,1.80,2026-10-06,219468.39,129
CL-cfe3c4480e,Charlene,van der Merwe,Private Banking,Conservative,Stellenbosch,Western Cape,44,13,71800.00,RM-002,Nomvula Mahlangu,Sandton,89539.01,214706.90,15101.98,3,180000.00,154972.01,86.1,1,1862511.85,True,False,2.16,2026-10-07,304546.90,132
CL-d20f59384a,Refilwe,Sithole,Private Banking,Conservative,Gqeberha,Eastern Cape,50,16,81100.00,RM-002,Nomvula Mahlangu,Sandton,77446.93,76308.19,0.00,2,203000.00,12195.76,6.0,1,1055315.02,True,False,1.08,2026-10-07,234918.00,124
CL-d5b7328486,Priya,Govender,Private Banking,Moderate,Umhlanga,KwaZulu-Natal,54,17,85600.00,RM-002,Nomvula Mahlangu,Sandton,43616.68,223475.16,38057.68,3,214000.00,22713.84,10.6,1,353865.89,False,True,0.34,2026-10-07,235476.37,106
CL-d75cbf7369,Lwazi,Nkosi,Private Banking,Aggressive,Durban,KwaZulu-Natal,43,6,135600.00,RM-002,Nomvula Mahlangu,Sandton,182027.58,0.00,30265.79,2,339000.00,41370.56,12.2,1,4368229.13,True,False,2.68,2026-10-07,368007.62,111
CL-d7b0ff3a1f,Lwazi,Pillay,Private Banking,Moderate,Durban,KwaZulu-Natal,41,9,81100.00,RM-002,Nomvula Mahlangu,Sandton,26933.68,0.00,0.00,1,203000.00,160519.07,79.1,1,2195177.45,True,False,2.26,2026-10-07,321003.47,117
CL-d7cf0c8702,Kagiso,Ndlovu,Signature,Conservative,Sandton,Gauteng,59,14,219700.00,RM-002,Nomvula Mahlangu,Sandton,234892.93,0.00,45919.29,2,549000.00,59728.14,10.9,1,671516.59,False,True,0.25,2026-10-07,624833.70,134
CL-d8d7a17bec,Priya,Mahlangu,Private Banking,Moderate,Gqeberha,Eastern Cape,31,8,89300.00,RM-002,Nomvula Mahlangu,Sandton,827719.11,0.00,21456.52,2,223000.00,20530.95,9.2,0,0.00,False,False,0.00,2026-10-07,138052.01,96
CL-da8858903b,Themba,Venter,Signature,Conservative,Sandton,Gauteng,40,5,206500.00,RM-002,Nomvula Mahlangu,Sandton,64138.66,127296.17,36422.46,3,516000.00,191358.59,37.1,2,5443358.83,True,True,2.20,2026-10-07,573382.84,133
CL-dbd8ad425a,Mpho,Ndlovu,Private Banking,Moderate,Umhlanga,KwaZulu-Natal,64,4,63200.00,RM-002,Nomvula Mahlangu,Sandton,19188.58,66397.47,0.00,2,158000.00,11690.97,7.4,2,1826421.60,True,True,2.41,2026-10-07,193622.97,124
CL-deccb7842b,Mandla,Pretorius,Signature,Aggressive,Stellenbosch,Western Cape,31,2,181100.00,RM-002,Nomvula Mahlangu,Sandton,116626.58,101419.03,82316.46,3,453000.00,40988.86,9.0,1,7523964.42,True,False,3.46,2026-10-06,531948.20,118
CL-dee1e67853,Johan,Ndlovu,Signature,Aggressive,Johannesburg,Gauteng,34,9,127300.00,RM-002,Nomvula Mahlangu,Sandton,77773.18,0.00,60635.73,2,318000.00,36628.42,11.5,0,0.00,False,False,0.00,2026-10-07,356661.14,116
CL-df8db2efb9,Ayesha,Venter,Private Banking,Aggressive,Bloemfontein,Free State,53,10,90400.00,RM-002,Nomvula Mahlangu,Sandton,101260.03,0.00,0.00,1,226000.00,23349.33,10.3,1,2990391.13,True,False,2.76,2026-10-07,277128.36,133
CL-e1283eea75,Kagiso,van der Merwe,Private Banking,Moderate,Johannesburg,Gauteng,33,7,88000.00,RM-002,Nomvula Mahlangu,Sandton,105274.24,166457.41,0.00,2,220000.00,13038.66,5.9,0,0.00,False,False,0.00,2026-10-07,234038.56,114
CL-e27f1e1007,Lindiwe,Pretorius,Private Banking,Moderate,Cape Town,Western Cape,50,15,67600.00,RM-002,Nomvula Mahlangu,Sandton,80153.31,0.00,0.00,1,169000.00,21185.96,12.5,1,406253.82,False,True,0.50,2026-10-07,185413.70,125
CL-e28cd189c0,Anika,van der Merwe,Signature,Moderate,Umhlanga,KwaZulu-Natal,37,3,179600.00,RM-002,Nomvula Mahlangu,Sandton,137893.85,0.00,50806.23,2,449000.00,48909.09,10.9,1,660542.32,False,True,0.31,2026-10-05,574149.95,123
CL-e3e69bf6ed,Naledi,Sithole,Signature,Aggressive,Johannesburg,Gauteng,61,13,185400.00,RM-002,Nomvula Mahlangu,Sandton,134444.33,290912.73,82913.69,3,464000.00,51120.44,11.0,1,677089.95,False,True,0.30,2026-10-05,531412.12,127
CL-e3e851b5e5,Zanele,Zulu,Private Banking,Conservative,Sandton,Gauteng,46,3,131700.00,RM-002,Nomvula Mahlangu,Sandton,98510.92,90897.74,0.00,2,329000.00,41300.03,12.6,1,542535.60,False,True,0.34,2026-10-07,340888.98,114
CL-e5cb26755b,Mpho,Govender,Private Banking,Conservative,Cape Town,Western Cape,33,4,60700.00,RM-002,Nomvula Mahlangu,Sandton,53624.88,127798.30,0.00,2,152000.00,48383.11,31.8,1,1690346.75,True,False,2.32,2026-10-07,178139.33,131
CL-e6a9a3576d,Lwazi,Zulu,Private Banking,Moderate,Sandton,Gauteng,37,4,62600.00,RM-002,Nomvula Mahlangu,Sandton,629169.91,0.00,0.00,1,156000.00,14398.65,9.2,1,1550917.69,True,False,2.06,2026-10-07,127837.32,105
CL-e9cc443221,Charlene,Pretorius,Private Banking,Conservative,Pretoria,Gauteng,49,4,78300.00,RM-002,Nomvula Mahlangu,Sandton,77410.53,0.00,0.00,1,196000.00,89361.64,45.6,1,2747371.81,True,False,2.92,2026-10-07,234346.24,117
CL-ebd03cb05c,Lerato,Zulu,Private Banking,Aggressive,Stellenbosch,Western Cape,36,1,85000.00,RM-002,Nomvula Mahlangu,Sandton,830386.61,52224.39,0.00,2,212000.00,192154.35,90.6,1,615746.38,False,True,0.60,2026-10-07,140764.67,110
CL-ed41b95aba,Bongani,Khumalo,Signature,Conservative,Durban,KwaZulu-Natal,60,7,155000.00,RM-002,Nomvula Mahlangu,Sandton,196340.24,0.00,39991.24,2,388000.00,170392.95,43.9,1,5328775.84,True,False,2.86,2026-10-06,483478.87,116
CL-ed4dd1eace,Ayesha,Sithole,Private Banking,Aggressive,Pretoria,Gauteng,48,12,73800.00,RM-002,Nomvula Mahlangu,Sandton,449797.19,0.00,24232.47,2,184000.00,75794.19,41.2,1,2202564.92,True,False,2.49,2026-10-07,145574.54,103
CL-ed80581125,Lerato,Kruger,Private Banking,Moderate,Pretoria,Gauteng,30,7,71000.00,RM-002,Nomvula Mahlangu,Sandton,807626.72,209078.84,0.00,2,178000.00,90958.33,51.1,1,423413.39,False,True,0.50,2026-10-06,128867.81,111
CL-ee55197231,Nomvula,Pillay,Private Banking,Moderate,Durban,KwaZulu-Natal,38,11,62500.00,RM-002,Nomvula Mahlangu,Sandton,68268.90,0.00,0.00,1,156000.00,13538.69,8.7,1,2045432.91,True,False,2.73,2026-10-07,181451.21,119
CL-ee65c5cc68,Mpho,Nkosi,Signature,Conservative,Gqeberha,Eastern Cape,57,11,99800.00,RM-002,Nomvula Mahlangu,Sandton,144015.35,293863.10,21178.22,3,250000.00,30598.83,12.2,0,0.00,False,False,0.00,2026-10-07,268642.41,111
CL-ef843c4a2b,Pieter,Mthembu,Signature,Conservative,Sandton,Gauteng,39,7,113600.00,RM-002,Nomvula Mahlangu,Sandton,78669.57,67642.33,25553.16,3,284000.00,267821.68,94.3,0,0.00,False,False,0.00,2026-10-07,336659.02,131
CL-f135552a9b,Pieter,Naidoo,Private Banking,Conservative,Pretoria,Gauteng,35,4,81100.00,RM-002,Nomvula Mahlangu,Sandton,67680.30,123795.77,0.00,2,203000.00,30715.54,15.1,1,2238508.71,True,False,2.30,2026-10-07,243098.50,119
CL-f13a52dfef,Kagiso,Molefe,Signature,Conservative,Cape Town,Western Cape,33,5,204300.00,RM-002,Nomvula Mahlangu,Sandton,147894.19,161735.51,55889.92,3,511000.00,14564.49,2.9,1,511999.26,False,True,0.21,2026-10-07,496441.16,101
CL-f2e65315e5,Refilwe,Mokoena,Private Banking,Conservative,Sandton,Gauteng,43,9,127100.00,RM-002,Nomvula Mahlangu,Sandton,133871.52,75721.03,0.00,2,318000.00,99065.35,31.2,1,1111745.83,False,True,0.73,2026-10-07,340582.34,126
CL-f89f120045,Karabo,Pillay,Signature,Conservative,Mbombela,Mpumalanga,46,2,172200.00,RM-002,Nomvula Mahlangu,Sandton,86303.64,50017.04,55411.56,3,430000.00,22263.02,5.2,1,4449973.47,True,False,2.15,2026-10-06,542504.45,135
CL-f8b6fa6e93,Dineo,Mokoena,Signature,Moderate,Mbombela,Mpumalanga,32,1,229400.00,RM-002,Nomvula Mahlangu,Sandton,2041123.44,0.00,40979.75,2,574000.00,83049.99,14.5,0,0.00,False,False,0.00,2026-10-06,436571.29,112
CL-f8f9faad17,Kagiso,Pillay,Private Banking,Moderate,Bloemfontein,Free State,63,2,80900.00,RM-002,Nomvula Mahlangu,Sandton,77742.05,0.00,0.00,1,202000.00,134686.81,66.7,0,0.00,False,False,0.00,2026-10-07,322664.48,117
CL-fd68b1510e,Pieter,Maseko,Signature,Aggressive,Durban,KwaZulu-Natal,66,1,122400.00,RM-002,Nomvula Mahlangu,Sandton,182395.59,0.00,52618.30,2,306000.00,268753.40,87.8,0,0.00,False,False,0.00,2026-10-05,493685.29,134
`;

const GOLD_CLIENT_SIGNALS = `
client_id,idle_cash,idle_months_of_income,forex_growth,forex_trips_first_3m,forex_trips_last_3m,upgrade_candidate,salary_increase,lowest_salary_zar,highest_salary_zar,salary_raise_pct,anomaly,anomaly_txn_count,anomaly_largest_zar,signal_count
CL-003a2b80fa,False,,False,,,False,False,,,,False,0,,0
CL-031c05aeb7,False,,True,3.0,13.0,False,False,,,,False,0,,1
CL-0349012d37,False,,False,,,False,True,96300.00,121300.00,26.0,False,0,,1
CL-04aa8f144b,False,,False,,,False,False,,,,False,0,,0
CL-0507b1fc1c,False,,False,,,False,False,,,,False,0,,0
CL-05d3a87157,False,,True,2.0,16.0,False,False,,,,False,0,,1
CL-06719770f2,False,,True,5.0,23.0,False,False,,,,False,0,,1
CL-0975179958,False,,False,,,False,True,103100.00,128300.00,24.4,False,0,,1
CL-0b0dc59bd4,False,,False,,,False,True,73300.00,88200.00,20.3,False,0,,1
CL-0b61c50255,False,,False,,,False,False,,,,False,0,,0
CL-0ced6c3c6f,False,,True,2.0,19.0,False,False,,,,False,0,,1
CL-0db2469637,False,,False,,,False,False,,,,False,0,,0
CL-15b8f7a7f7,False,,False,,,False,False,,,,True,1,-87670.49,1
CL-161df04ee9,False,,False,,,False,False,,,,True,1,-58222.03,1
CL-1847010e09,False,,True,5.0,18.0,False,False,,,,False,0,,1
CL-18e7196c4e,False,,False,,,False,False,,,,False,0,,0
CL-19f757e4fd,False,,False,,,False,False,,,,False,0,,0
CL-1a66c082c9,False,,False,,,False,False,,,,False,0,,0
CL-1a8c811898,False,,True,5.0,15.0,False,False,,,,False,0,,1
CL-1ef9dba5ad,False,,False,,,False,False,,,,False,0,,0
CL-1fab465004,False,,True,2.0,24.0,False,False,,,,False,0,,1
CL-213fec23f6,False,,False,,,False,True,204800.00,248100.00,21.1,False,0,,1
CL-27028b7dbc,True,8.6,False,,,False,False,,,,False,0,,1
CL-27719be68a,False,,False,,,False,False,,,,False,0,,0
CL-27c3d0932a,False,,True,2.0,16.0,False,False,,,,False,0,,1
CL-2a807f522c,False,,False,,,False,False,,,,False,0,,0
CL-2c94ff84c0,False,,False,,,False,False,,,,False,0,,0
CL-2cd7ecfc71,False,,True,3.0,17.0,False,False,,,,False,0,,1
CL-2d94d61567,False,,True,7.0,16.0,False,False,,,,False,0,,1
CL-2dfa3adf34,False,,False,,,False,False,,,,False,0,,0
CL-3000b97226,False,,True,2.0,15.0,False,False,,,,False,0,,1
CL-30598b20ca,False,,True,0.0,16.0,False,False,,,,False,0,,1
CL-320e72a22a,False,,True,2.0,14.0,False,False,,,,False,0,,1
CL-3297911483,False,,False,,,False,False,,,,True,1,-60269.47,1
CL-335907ea79,False,,False,,,False,False,,,,False,0,,0
CL-340aebbca5,False,,False,,,False,False,,,,False,0,,0
CL-3416d1c0ae,False,,False,,,False,False,,,,False,0,,0
CL-38c3229251,False,,False,,,False,False,,,,False,0,,0
CL-3964133bea,False,,False,,,False,False,,,,False,0,,0
CL-3e1388fe89,False,,True,8.0,20.0,False,False,,,,False,0,,1
CL-3ed682a39f,False,,False,,,False,False,,,,False,0,,0
CL-4368fed448,False,,False,,,False,True,181200.00,210400.00,16.1,False,0,,1
CL-43ee536f2b,False,,True,4.0,24.0,False,False,,,,False,0,,1
CL-451a0eb112,False,,False,,,False,False,,,,False,0,,0
CL-48626ba124,False,,True,3.0,18.0,False,False,,,,False,0,,1
CL-4c7c62c1f7,False,,False,,,False,False,,,,False,0,,0
CL-4f5b450357,False,,True,3.0,13.0,False,False,,,,False,0,,1
CL-4f85917783,False,,False,,,True,False,,,,False,0,,1
CL-5180e3a0e6,False,,False,,,False,False,,,,False,0,,0
CL-5d4bab61ad,False,,False,,,False,False,,,,False,0,,0
CL-5db1b5e77a,True,8.1,False,,,False,False,,,,False,0,,1
CL-5def5417b3,False,,False,,,False,False,,,,False,0,,0
CL-5e516ec94f,False,,True,3.0,19.0,False,False,,,,False,0,,1
CL-5ed35b4407,False,,False,,,False,False,,,,False,0,,0
CL-62dbdac83c,False,,False,,,False,False,,,,False,0,,0
CL-64f4826973,True,11.8,False,,,False,False,,,,False,0,,1
CL-6a88cc026c,False,,False,,,False,False,,,,False,0,,0
CL-6dd4c83abc,False,,True,5.0,18.0,False,False,,,,False,0,,1
CL-7171a36add,False,,False,,,False,False,,,,True,1,-93889.11,1
CL-71e1313bed,False,,True,0.0,18.0,False,False,,,,False,0,,1
CL-721109f71a,False,,False,,,False,False,,,,False,0,,0
CL-751278c126,True,9.7,False,,,False,False,,,,False,0,,1
CL-76aca2e448,False,,False,,,True,False,,,,False,0,,1
CL-7b6de6e5bb,False,,True,8.0,12.0,False,False,,,,False,0,,1
CL-7f83a850df,False,,True,4.0,23.0,False,False,,,,False,0,,1
CL-7fc93f97cb,False,,True,5.0,16.0,False,False,,,,False,0,,1
CL-809a54a045,False,,False,,,False,False,,,,False,0,,0
CL-81302cddd5,False,,False,,,False,False,,,,False,0,,0
CL-8192147438,True,8.9,False,,,False,False,,,,False,0,,1
CL-8804d52414,False,,False,,,False,False,,,,False,0,,0
CL-88f1701099,False,,False,,,False,False,,,,False,0,,0
CL-8949e7708b,False,,False,,,False,False,,,,False,0,,0
CL-8ace3a10b2,False,,False,,,False,False,,,,False,0,,0
CL-8b817a9e09,False,,False,,,False,False,,,,False,0,,0
CL-8be4b0de8c,False,,False,,,False,False,,,,False,0,,0
CL-8c9266af89,False,,False,,,True,False,,,,False,0,,1
CL-8d6c254bed,True,6.6,False,,,False,False,,,,False,0,,1
CL-8f8bf9b8a4,False,,False,,,False,False,,,,False,0,,0
CL-919121475a,False,,False,,,False,False,,,,False,0,,0
CL-959f218060,False,,False,,,False,True,65400.00,82400.00,26.0,False,0,,1
CL-99ce9e274b,False,,False,,,True,False,,,,False,0,,1
CL-9a8856b991,False,,False,,,True,False,,,,False,0,,1
CL-9d8205b04b,False,,False,,,False,False,,,,False,0,,0
CL-9eed3c4508,False,,False,,,False,False,,,,False,0,,0
CL-a19aba9a42,False,,False,,,False,False,,,,False,0,,0
CL-a3af7baecc,False,,False,,,False,False,,,,True,1,-58579.84,1
CL-a55b990c53,True,10.5,False,,,False,False,,,,False,0,,1
CL-a602f55e61,True,11.7,False,,,False,False,,,,False,0,,1
CL-a662baa10a,False,,False,,,True,False,,,,False,0,,1
CL-a6cc621806,False,,True,7.0,12.0,False,False,,,,False,0,,1
CL-a72a375a0e,False,,False,,,False,False,,,,False,0,,0
CL-a7fe800b76,False,,False,,,True,False,,,,False,0,,1
CL-a957ec6cd5,False,,False,,,True,False,,,,False,0,,1
CL-aa108989bf,False,,True,1.0,19.0,False,False,,,,False,0,,1
CL-ac152e36f8,False,,False,,,True,False,,,,False,0,,1
CL-ac5801a7b1,False,,False,,,True,False,,,,False,0,,1
CL-ad1992d985,False,,False,,,True,False,,,,False,0,,1
CL-ad35af023b,False,,True,5.0,15.0,False,False,,,,False,0,,1
CL-b0fdea4c87,False,,False,,,False,False,,,,True,1,-102507.91,1
CL-b13c71cb8a,False,,False,,,True,False,,,,False,0,,1
CL-b1446ed661,False,,False,,,False,False,,,,False,0,,0
CL-b30954c2ef,False,,False,,,False,False,,,,True,1,-91132.30,1
CL-b30de4f5a2,False,,True,4.0,10.0,False,False,,,,False,0,,1
CL-b442d39096,False,,False,,,False,True,185000.00,225300.00,21.8,False,0,,1
CL-b4b1f5e6b8,False,,True,2.0,14.0,False,False,,,,False,0,,1
CL-b4f3935dc4,False,,False,,,True,False,,,,False,0,,1
CL-b51978d5e6,False,,False,,,True,False,,,,False,0,,1
CL-b55f6e60cd,False,,False,,,False,False,,,,False,0,,0
CL-b93d8fc44c,False,,False,,,False,False,,,,False,0,,0
CL-bb07addb6f,False,,False,,,False,False,,,,False,0,,0
CL-bb67e76800,False,,False,,,False,False,,,,False,0,,0
CL-bb9d378a09,False,,False,,,False,False,,,,False,0,,0
CL-bbaa04bbef,False,,False,,,False,False,,,,False,0,,0
CL-bd5d6f583e,False,,False,,,False,False,,,,False,0,,0
CL-c0e2932ba8,False,,False,,,False,False,,,,False,0,,0
CL-c1702efb48,True,10.3,False,,,False,False,,,,False,0,,1
CL-c2c9fe63ad,False,,False,,,False,False,,,,False,0,,0
CL-c50d1e5e1c,False,,False,,,False,False,,,,False,0,,0
CL-c5bf1ba059,False,,False,,,False,False,,,,False,0,,0
CL-c90cf51294,True,7.5,False,,,False,False,,,,False,0,,1
CL-caa34b5852,False,,False,,,False,False,,,,False,0,,0
CL-caa3f4cf66,False,,True,4.0,20.0,False,False,,,,False,0,,1
CL-cb3bb0d5c9,False,,False,,,False,False,,,,False,0,,0
CL-cd188d2b48,False,,False,,,False,False,,,,False,0,,0
CL-cdd56b6c37,False,,True,0.0,17.0,False,False,,,,False,0,,1
CL-ce3a07825f,False,,False,,,False,False,,,,False,0,,0
CL-ce55a0d351,False,,True,3.0,14.0,False,False,,,,False,0,,1
CL-ce56bcb4a6,False,,False,,,False,False,,,,False,0,,0
CL-cfe3c4480e,False,,True,6.0,21.0,False,False,,,,False,0,,1
CL-d20f59384a,False,,False,,,False,False,,,,False,0,,0
CL-d5b7328486,False,,False,,,False,False,,,,False,0,,0
CL-d75cbf7369,False,,False,,,True,False,,,,False,0,,1
CL-d7b0ff3a1f,False,,False,,,False,False,,,,True,1,-85828.66,1
CL-d7cf0c8702,False,,False,,,False,False,,,,False,0,,0
CL-d8d7a17bec,True,9.3,False,,,False,False,,,,False,0,,1
CL-da8858903b,False,,False,,,False,False,,,,False,0,,0
CL-dbd8ad425a,False,,False,,,False,False,,,,False,0,,0
CL-deccb7842b,False,,False,,,False,False,,,,False,0,,0
CL-dee1e67853,False,,False,,,False,False,,,,False,0,,0
CL-df8db2efb9,False,,False,,,False,False,,,,False,0,,0
CL-e1283eea75,False,,False,,,False,False,,,,False,0,,0
CL-e27f1e1007,False,,False,,,False,False,,,,False,0,,0
CL-e28cd189c0,False,,False,,,False,False,,,,False,0,,0
CL-e3e69bf6ed,False,,False,,,False,False,,,,False,0,,0
CL-e3e851b5e5,False,,False,,,True,False,,,,False,0,,1
CL-e5cb26755b,False,,False,,,False,False,,,,False,0,,0
CL-e6a9a3576d,True,10.1,False,,,False,False,,,,False,0,,1
CL-e9cc443221,False,,False,,,False,False,,,,False,0,,0
CL-ebd03cb05c,True,9.8,False,,,False,False,,,,False,0,,1
CL-ed41b95aba,False,,False,,,False,False,,,,False,0,,0
CL-ed4dd1eace,True,6.1,False,,,False,False,,,,False,0,,1
CL-ed80581125,True,11.4,False,,,False,False,,,,False,0,,1
CL-ee55197231,False,,False,,,False,False,,,,False,0,,0
CL-ee65c5cc68,False,,False,,,False,False,,,,False,0,,0
CL-ef843c4a2b,False,,False,,,False,False,,,,False,0,,0
CL-f135552a9b,False,,False,,,False,False,,,,False,0,,0
CL-f13a52dfef,False,,False,,,False,False,,,,False,0,,0
CL-f2e65315e5,False,,False,,,True,False,,,,False,0,,1
CL-f89f120045,False,,False,,,False,True,148300.00,172200.00,16.1,False,0,,1
CL-f8b6fa6e93,True,8.9,False,,,False,False,,,,False,0,,1
CL-f8f9faad17,False,,False,,,False,False,,,,True,1,-74938.30,1
CL-fd68b1510e,False,,True,6.0,15.0,False,False,,,,False,0,,1
`;

const GOLD_ANOMALY_TRANSACTIONS = `
client_id,txn_id,txn_ts,txn_date_sast,txn_hour_sast,amount_zar,merchant_name,country_code,channel
CL-a3af7baecc,TX-2149464d4390eb21,2026-09-29 02:16:10,2026-09-29,4,-58579.84,Global Electronics Online,HK,Online
CL-161df04ee9,TX-2723fe7632238131,2026-09-18 01:16:21,2026-09-18,3,-58222.03,Global Electronics Online,HK,Online
CL-15b8f7a7f7,TX-3cc6cb4fb5bc50df,2026-10-03 01:52:19,2026-10-03,3,-87670.49,Global Electronics Online,HK,Online
CL-f8f9faad17,TX-404f1de1b39b50ac,2026-09-30 22:00:02,2026-10-01,0,-74938.30,Global Electronics Online,HK,Online
CL-3297911483,TX-463c6e74d6ca1527,2026-10-04 01:32:54,2026-10-04,3,-60269.47,Global Electronics Online,HK,Online
CL-b30954c2ef,TX-9b880273fbc2ccad,2026-09-30 01:06:47,2026-09-30,3,-91132.30,Global Electronics Online,HK,Online
CL-7171a36add,TX-e539f46afa659566,2026-10-01 01:17:04,2026-10-01,3,-93889.11,Global Electronics Online,HK,Online
CL-d7b0ff3a1f,TX-e9d703ffeb715abc,2026-09-22 02:06:37,2026-09-22,4,-85828.66,Global Electronics Online,HK,Online
CL-b0fdea4c87,TX-f05b7d431b95133b,2026-10-03 23:59:59,2026-10-04,1,-102507.91,Global Electronics Online,HK,Online
`;

/** Minimal CSV reader: the Gold exports have no quoted fields. */
function parseCsv(text: string): Record<string, string>[] {
  const [head, ...lines] = text.trim().split("\n");
  const cols = head.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    return Object.fromEntries(cols.map((col, i) => [col, values[i] ?? ""]));
  });
}

const num = (v: string) => Number(v);
const numOrNull = (v: string) => (v === "" ? null : Number(v));
const bool = (v: string) => v === "True";

function goldDetails(): ClientDetail[] {
  const signals = new Map(parseCsv(GOLD_CLIENT_SIGNALS).map((s) => [s.client_id, s]));
  return parseCsv(GOLD_CLIENT_360).map((c) => {
    const s = signals.get(c.client_id)!;
    return {
      clientId: c.client_id,
      firstName: c.first_name,
      lastName: c.last_name,
      segment: c.segment as Segment,
      riskProfile: c.risk_profile,
      city: c.city,
      province: c.province,
      age: num(c.age),
      yearsAsClient: num(c.years_as_client),
      monthlyIncomeZar: num(c.monthly_income_zar),
      rmId: c.rm_id,
      rmName: c.rm_name,
      branch: c.branch,
      mainBalanceZar: num(c.main_balance_zar),
      tfsaBalanceZar: num(c.tfsa_balance_zar),
      offshoreBalanceUsd: num(c.offshore_balance_usd),
      accountCount: num(c.account_count),
      creditLimitZar: num(c.credit_limit_zar),
      cardBalanceZar: num(c.card_balance_zar),
      cardUtilisationPct: numOrNull(c.card_utilisation_pct),
      loanCount: num(c.loan_count),
      loansOutstandingZar: num(c.loans_outstanding_zar),
      hasHomeLoan: bool(c.has_home_loan),
      hasVehicleFinance: bool(c.has_vehicle_finance),
      debtToAnnualIncome: numOrNull(c.debt_to_annual_income),
      lastTxnDate: c.last_txn_date,
      spendLast90dZar: num(c.spend_last_90d_zar),
      txnsLast90d: num(c.txns_last_90d),
      signalCount: num(s.signal_count),
      idleCash: bool(s.idle_cash),
      idleMonthsOfIncome: numOrNull(s.idle_months_of_income),
      forexGrowth: bool(s.forex_growth),
      forexTripsFirst3m: numOrNull(s.forex_trips_first_3m),
      forexTripsLast3m: numOrNull(s.forex_trips_last_3m),
      upgradeCandidate: bool(s.upgrade_candidate),
      salaryIncrease: bool(s.salary_increase),
      lowestSalaryZar: numOrNull(s.lowest_salary_zar),
      highestSalaryZar: numOrNull(s.highest_salary_zar),
      salaryRaisePct: numOrNull(s.salary_raise_pct),
      anomaly: bool(s.anomaly),
      anomalyTxnCount: num(s.anomaly_txn_count),
      anomalyLargestZar: numOrNull(s.anomaly_largest_zar),
      dataAsOf: runInfo.dataLoadedAtUtc,
    };
  });
}

function goldAnomalies(): ClientAnomaly[] {
  return parseCsv(GOLD_ANOMALY_TRANSACTIONS).map((a) => ({
    clientId: a.client_id,
    txnId: a.txn_id,
    txnTsUtc: `${a.txn_ts.replace(" ", "T")}Z`,
    txnDateSast: a.txn_date_sast,
    txnHourSast: num(a.txn_hour_sast),
    amountOutZar: -num(a.amount_zar),
    merchantName: a.merchant_name,
    countryCode: a.country_code,
    channel: a.channel,
  }));
}

// ---------------------------------------------------------------------------
// Other RMs: generated books with the Gold run's counts per top signal
// ---------------------------------------------------------------------------

type BookPlan = {
  rmId: string;
  fraud: number;
  idle: number;
  forex: number;
  salary: number;
  upgrade: number;
  quiet: number;
};

const bookPlans: BookPlan[] = [
  { rmId: "RM-001", fraud: 8, idle: 23, forex: 22, salary: 8, upgrade: 13, quiet: 82 },
  { rmId: "RM-003", fraud: 4, idle: 18, forex: 20, salary: 13, upgrade: 21, quiet: 68 },
  { rmId: "RM-004", fraud: 1, idle: 18, forex: 24, salary: 8, upgrade: 15, quiet: 90 },
  { rmId: "RM-005", fraud: 6, idle: 27, forex: 30, salary: 5, upgrade: 24, quiet: 101 },
  { rmId: "RM-006", fraud: 2, idle: 18, forex: 18, salary: 5, upgrade: 17, quiet: 86 },
  { rmId: "RM-007", fraud: 6, idle: 17, forex: 13, salary: 10, upgrade: 23, quiet: 86 },
  { rmId: "RM-008", fraud: 4, idle: 13, forex: 21, salary: 5, upgrade: 12, quiet: 98 },
  { rmId: "RM-009", fraud: 2, idle: 15, forex: 20, salary: 7, upgrade: 19, quiet: 93 },
  { rmId: "RM-010", fraud: 5, idle: 21, forex: 21, salary: 10, upgrade: 16, quiet: 98 },
  { rmId: "RM-011", fraud: 6, idle: 22, forex: 11, salary: 10, upgrade: 21, quiet: 81 },
  { rmId: "RM-012", fraud: 5, idle: 13, forex: 14, salary: 3, upgrade: 14, quiet: 72 },
  { rmId: "RM-013", fraud: 4, idle: 17, forex: 24, salary: 1, upgrade: 13, quiet: 77 },
];

function seeded(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST_NAMES = [
  "Ayanda", "Bongani", "Chantelle", "Daniel", "Elise", "Farah", "Gugu", "Hendrik", "Imran", "Jabu",
  "Karabo", "Lindiwe", "Mandla", "Nomsa", "Olwethu", "Priya", "Qhawe", "Ruan", "Sibusiso", "Tshepo",
  "Unathi", "Vusi", "Werner", "Xolani", "Yusuf", "Zanele", "Anika", "Kagiso", "Lebo", "Nadia",
  "Kabelo", "Megan", "Musa", "Palesa", "Riaan", "Siyabonga", "Thuli", "Zinhle", "Ashwin", "Mpho",
];
const SURNAMES = [
  "Botha", "Cele", "Daniels", "Essop", "Fourie", "Govender", "Hlongwane", "Jacobs", "Khoza", "Le Roux",
  "Mabaso", "Naidoo", "Molefe", "Pillay", "Radebe", "Sithole", "Tshabalala", "Venter", "Zulu", "Moodley",
  "Coetzee", "Dube", "Mthembu", "Nel", "Ntuli", "Shabalala", "Steyn", "Baloyi", "Maseko", "Kruger",
];
const PLACES: [string, string][] = [
  ["Johannesburg", "Gauteng"], ["Pretoria", "Gauteng"], ["Cape Town", "Western Cape"],
  ["Durban", "KwaZulu-Natal"], ["Gqeberha", "Eastern Cape"], ["Bloemfontein", "Free State"],
];
const RISK_PROFILES = ["Conservative", "Moderate", "Aggressive"];
const FRAUD_MERCHANTS: [string, string][] = [
  ["Global Electronics Online", "HK"], ["Nuvexa Digital", "MT"], ["QuickBuy Global Ltd", "GB"], ["Orbix Online", "CY"],
];

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;
const hundreds = (n: number) => Math.round(n / 100) * 100;

/** ISO date `days` before AS_OF. */
function daysBefore(days: number): string {
  const d = new Date(`${AS_OF}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

function generateBook(plan: BookPlan, seed: number): { details: ClientDetail[]; anomalies: ClientAnomaly[] } {
  const rand = seeded(seed);
  const between = (lo: number, hi: number) => lo + rand() * (hi - lo);
  const int = (lo: number, hi: number) => Math.floor(between(lo, hi + 1));
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  const hex = () => Array.from({ length: 10 }, () => Math.floor(rand() * 16).toString(16)).join("");
  const rm = relationshipManagers.find((r) => r.rmId === plan.rmId)!;

  const kinds: (SignalKind | null)[] = [
    ...Array<SignalKind>(plan.fraud).fill("possible_fraud"),
    ...Array<SignalKind>(plan.idle).fill("idle_cash"),
    ...Array<SignalKind>(plan.forex).fill("forex_growth"),
    ...Array<SignalKind>(plan.salary).fill("salary_increase"),
    ...Array<SignalKind>(plan.upgrade).fill("upgrade_candidate"),
    ...Array<null>(plan.quiet).fill(null),
  ];

  const used = new Set<string>();
  const details: ClientDetail[] = [];
  const anomalies: ClientAnomaly[] = [];

  for (const kind of kinds) {
    let firstName = pick(FIRST_NAMES);
    let lastName = pick(SURNAMES);
    while (used.has(`${firstName} ${lastName}`)) {
      firstName = pick(FIRST_NAMES);
      lastName = pick(SURNAMES);
    }
    used.add(`${firstName} ${lastName}`);

    const clientId = `CL-${hex()}`;
    const upgrade = kind === "upgrade_candidate";
    const segment: Segment = upgrade ? "Private Banking" : rand() < 0.4 ? "Signature" : "Private Banking";
    const income =
      segment === "Signature" || upgrade ? hundreds(between(92000, 160000)) : hundreds(between(55000, 91900));
    const mainBalance = round2(income * (kind === "idle_cash" ? between(4.3, 12) : between(0.3, 3.5)));
    const creditLimit = Math.round((income * between(1.5, 3)) / 1000) * 1000;
    const cardBalance = round2(creditLimit * between(0.03, 0.75));
    const hasHomeLoan = rand() < 0.5;
    const hasVehicleFinance = rand() < 0.4;
    const loans = round2((hasHomeLoan ? income * between(15, 40) : 0) + (hasVehicleFinance ? income * between(2, 6) : 0));
    const [city, province] = pick(PLACES);
    const offshore = rand() < 0.3 ? round2(between(5000, 60000)) : 0;
    const tfsa = rand() < 0.4 ? round2(between(10000, 200000)) : 0;

    let lowestSalary: number | null = null;
    let raisePct: number | null = null;
    if (kind === "salary_increase") {
      lowestSalary = hundreds(income / (1 + between(0.08, 0.3)));
      raisePct = round1((income / lowestSalary - 1) * 100);
    }

    if (kind === "possible_fraud") {
      const [merchantName, countryCode] = pick(FRAUD_MERCHANTS);
      const date = daysBefore(int(0, 9));
      const hour = int(0, 5);
      const utc = new Date(`${date}T${String(hour).padStart(2, "0")}:${String(int(0, 59)).padStart(2, "0")}:00+02:00`);
      anomalies.push({
        clientId,
        txnId: `TX-${hex()}${hex().slice(0, 6)}`,
        txnTsUtc: utc.toISOString().replace(".000", ""),
        txnDateSast: date,
        txnHourSast: hour,
        amountOutZar: round2(between(40000, 110000)),
        merchantName,
        countryCode,
        channel: "Online",
      });
    }
    const fraudRow = anomalies.find((a) => a.clientId === clientId);

    details.push({
      clientId,
      firstName,
      lastName,
      segment,
      riskProfile: pick(RISK_PROFILES),
      city,
      province,
      age: int(28, 66),
      yearsAsClient: int(1, 20),
      monthlyIncomeZar: income,
      rmId: rm.rmId,
      rmName: rm.rmName,
      branch: rm.branch,
      mainBalanceZar: mainBalance,
      tfsaBalanceZar: tfsa,
      offshoreBalanceUsd: offshore,
      accountCount: 1 + Number(tfsa > 0) + Number(offshore > 0),
      creditLimitZar: creditLimit,
      cardBalanceZar: cardBalance,
      cardUtilisationPct: round1((cardBalance / creditLimit) * 100),
      loanCount: Number(hasHomeLoan) + Number(hasVehicleFinance),
      loansOutstandingZar: loans,
      hasHomeLoan,
      hasVehicleFinance,
      debtToAnnualIncome: round2(loans / (income * 12)),
      lastTxnDate: daysBefore(int(0, 2)),
      spendLast90dZar: round2(between(120000, 380000)),
      txnsLast90d: int(90, 145),
      signalCount: kind ? 1 : 0,
      idleCash: kind === "idle_cash",
      idleMonthsOfIncome: kind === "idle_cash" ? round1(mainBalance / income) : null,
      forexGrowth: kind === "forex_growth",
      forexTripsFirst3m: kind === "forex_growth" ? int(0, 3) : null,
      forexTripsLast3m: kind === "forex_growth" ? int(8, 22) : null,
      upgradeCandidate: upgrade,
      salaryIncrease: kind === "salary_increase",
      lowestSalaryZar: lowestSalary,
      highestSalaryZar: kind === "salary_increase" ? income : null,
      salaryRaisePct: raisePct,
      anomaly: kind === "possible_fraud",
      anomalyTxnCount: fraudRow ? 1 : 0,
      anomalyLargestZar: fraudRow ? -fraudRow.amountOutZar : null,
      dataAsOf: runInfo.dataLoadedAtUtc,
    });
  }
  return { details, anomalies };
}

// ---------------------------------------------------------------------------
// The views, derived the way the SQL derives them
// ---------------------------------------------------------------------------

const generated = bookPlans.map((plan, i) => generateBook(plan, 100 + i));
const allDetails: ClientDetail[] = [...goldDetails(), ...generated.flatMap((b) => b.details)];
const allAnomalies: ClientAnomaly[] = [...goldAnomalies(), ...generated.flatMap((b) => b.anomalies)];

/** v_client_anomaly_summary. */
function anomalySummaries(): Map<string, ClientAnomalySummary> {
  const out = new Map<string, ClientAnomalySummary>();
  for (const a of allAnomalies) {
    const s = out.get(a.clientId);
    if (!s) {
      out.set(a.clientId, {
        clientId: a.clientId,
        anomalyTxnCount: 1,
        anomalyTotalZar: a.amountOutZar,
        anomalyLargestZar: a.amountOutZar,
        earliestHourSast: a.txnHourSast,
        latestHourSast: a.txnHourSast,
        firstDateSast: a.txnDateSast,
        lastDateSast: a.txnDateSast,
      });
      continue;
    }
    s.anomalyTxnCount += 1;
    s.anomalyTotalZar = round2(s.anomalyTotalZar + a.amountOutZar);
    s.anomalyLargestZar = Math.max(s.anomalyLargestZar, a.amountOutZar);
    s.earliestHourSast = Math.min(s.earliestHourSast, a.txnHourSast);
    s.latestHourSast = Math.max(s.latestHourSast, a.txnHourSast);
    if (a.txnDateSast < s.firstDateSast) s.firstDateSast = a.txnDateSast;
    if (a.txnDateSast > s.lastDateSast) s.lastDateSast = a.txnDateSast;
  }
  return out;
}

/** v_client_list: the CASE expressions for top signal, category, priority and strength. */
function toClientRow(d: ClientDetail, summary: ClientAnomalySummary | null): ClientRow {
  const flags: Record<SignalKind, boolean> = {
    possible_fraud: d.anomaly,
    idle_cash: d.idleCash,
    forex_growth: d.forexGrowth,
    salary_increase: d.salaryIncrease,
    upgrade_candidate: d.upgradeCandidate,
  };
  const top = SIGNAL_ORDER.find((k) => flags[k]) ?? null;
  const strength: Record<SignalKind, number | null> = {
    possible_fraud: summary?.anomalyTotalZar ?? null,
    idle_cash: d.idleMonthsOfIncome,
    forex_growth: d.forexTripsLast3m,
    salary_increase: d.salaryRaisePct,
    upgrade_candidate: d.monthlyIncomeZar,
  };
  return {
    clientId: d.clientId,
    clientName: `${d.firstName} ${d.lastName}`,
    segment: d.segment,
    rmId: d.rmId,
    rmName: d.rmName,
    branch: d.branch,
    city: d.city,
    yearsAsClient: d.yearsAsClient,
    clientSinceYear: Number(runInfo.asOfDate.slice(0, 4)) - d.yearsAsClient,
    monthlyIncomeZar: d.monthlyIncomeZar,
    mainBalanceZar: d.mainBalanceZar,
    tfsaBalanceZar: d.tfsaBalanceZar,
    totalZarBalance: round2(d.mainBalanceZar + d.tfsaBalanceZar),
    offshoreBalanceUsd: d.offshoreBalanceUsd,
    cardBalanceZar: d.cardBalanceZar,
    creditLimitZar: d.creditLimitZar,
    cardUtilisationPct: d.cardUtilisationPct,
    spendLast90dZar: d.spendLast90dZar,
    txnsLast90d: d.txnsLast90d,
    signalCount: d.signalCount,
    anomaly: d.anomaly,
    idleCash: d.idleCash,
    forexGrowth: d.forexGrowth,
    salaryIncrease: d.salaryIncrease,
    upgradeCandidate: d.upgradeCandidate,
    topSignalKind: top,
    topSignal: top ? SIGNAL_LABELS[top] : NO_SIGNAL_LABEL,
    signalCategory: top ? signalCategoryOf(top) : null,
    signalPriority: top ? SIGNAL_ORDER.indexOf(top) + 1 : null,
    signalStrength: top ? strength[top] : null,
    lastTxnDate: d.lastTxnDate,
  };
}

/** Every client with list row, detail and fraud facts, plus call_rank as v_today_calls numbers it. */
function buildClients(): Client[] {
  const summaries = anomalySummaries();
  const built: Client[] = allDetails.map((d) => {
    const summary = summaries.get(d.clientId) ?? null;
    return {
      ...d,
      ...toClientRow(d, summary),
      callRank: null,
      anomalySummary: summary,
      flaggedPayments: allAnomalies
        .filter((a) => a.clientId === d.clientId)
        .sort((a, b) => b.txnTsUtc.localeCompare(a.txnTsUtc)),
    };
  });

  // ROW_NUMBER() OVER (PARTITION BY rm_id ORDER BY signal_priority, signal_strength DESC, client_id)
  const byRm = new Map<string, Client[]>();
  for (const c of built) {
    if (!c.topSignalKind) continue;
    byRm.set(c.rmId, [...(byRm.get(c.rmId) ?? []), c]);
  }
  for (const list of byRm.values()) {
    list
      .sort(
        (a, b) =>
          a.signalPriority! - b.signalPriority! ||
          (b.signalStrength ?? 0) - (a.signalStrength ?? 0) ||
          (a.clientId < b.clientId ? -1 : 1),
      )
      .forEach((c, i) => (c.callRank = i + 1));
  }
  return built;
}

const clients: Client[] = buildClients();

// ---------------------------------------------------------------------------
// Brief log (app.brief_log through v_brief_history). Raw model text, prompt v7 layout.
// ---------------------------------------------------------------------------

const briefLog: Omit<BriefHistoryRow, "clientName" | "rmId">[] = [
  {
    briefId: 2041,
    clientId: "CL-b0fdea4c87",
    signalKind: "possible_fraud",
    reused: false,
    model: MODEL,
    promptVersion: PROMPT_VERSION,
    inputTokens: 1415,
    outputTokens: 188,
    createdAtUtc: "2026-11-27T05:42:00Z",
    briefText: `Headline: Confirm whether Johan Ndlovu made an online payment of R102,508 to Global Electronics Online in Hong Kong in the early hours of 4 October.
Why now:
- One online payment of R102,508 to Global Electronics Online, a merchant in Hong Kong.
- The payment went through at 01:59 on 4 October 2026, during the night.
Suggested action: Call Johan today and ask whether the payment is recognised; if it is not, block the card and open a dispute.
Watch out: Do not accuse the client, and never ask for card details or a one-time PIN on the call.`,
  },
  {
    briefId: 2040,
    clientId: "CL-64f4826973",
    signalKind: "idle_cash",
    reused: false,
    model: MODEL,
    promptVersion: PROMPT_VERSION,
    inputTokens: 1128,
    outputTokens: 204,
    createdAtUtc: "2026-11-27T05:43:00Z",
    briefText: `Headline: Johan Pretorius has R1,820,135 sitting in a current account, 11.8 months of income.
Why now:
- The current account holds R1,820,135 against a monthly income of R153,700.
- That is 11.8 months of income in a transactional account.
- There is no tax-free savings balance.
Suggested action: Ask whether the cash is set aside for something specific; if not, discuss a notice deposit, a tax-free savings account or adding to the $19,172 offshore balance.
Watch out: Debt is 2.62 times annual income, so do not suggest new credit.`,
  },
  {
    briefId: 2039,
    clientId: "CL-1fab465004",
    signalKind: "forex_growth",
    reused: false,
    model: MODEL,
    promptVersion: PROMPT_VERSION,
    inputTokens: 1342,
    outputTokens: 196,
    createdAtUtc: "2026-11-27T05:43:00Z",
    briefText: `**Headline:** Karabo Mahlangu's foreign travel spending has jumped from 2 transactions to 24 in three months.
**Why now:**
• 24 foreign travel transactions in the last three months, against 2 in the first three.
• No offshore balance is held with the bank.
**Suggested action:** Ask about the travel plans and whether a multi-currency travel account would save on conversion fees.
**Watch out:** The card is at 85.5% of its limit with R173,516 owed, so do not suggest a higher limit or new credit.`,
  },
  {
    briefId: 2038,
    clientId: "CL-0349012d37",
    signalKind: "salary_increase",
    reused: false,
    model: MODEL,
    promptVersion: PROMPT_VERSION,
    inputTokens: 1096,
    outputTokens: 201,
    createdAtUtc: "2026-11-27T05:44:00Z",
    briefText: `Headline: Dineo Naidoo's salary rose 26%, from R96,300 to R121,300 a month.
Why now:
- The highest salary credit is R121,300, up from R96,300.
- The tax-free savings balance is R28,155, with $51,415 held offshore.
Suggested action: Congratulate Dineo and ask whether the extra income could go into monthly tax-free savings or the offshore account.
Watch out: Debt is 2.58 times annual income, so do not suggest new credit.`,
  },
  {
    briefId: 2037,
    clientId: "CL-a7fe800b76",
    signalKind: "upgrade_candidate",
    reused: false,
    model: MODEL,
    promptVersion: PROMPT_VERSION,
    inputTokens: 1184,
    outputTokens: 179,
    createdAtUtc: "2026-11-27T05:44:00Z",
    briefText: `Headline: Zanele Ndlovu earns R137,500 a month and qualifies for Signature but is still on Private Banking.
Why now:
- Monthly income is R137,500.
- The client has banked with Iris for 4 years.
Suggested action: Ask whether Zanele would like to hear what changes on Signature, and check the monthly fee against the current one.
Watch out: The card balance is R143,323, 41.7% of the limit; confirm affordability before any credit product.`,
  },
  {
    briefId: 2031,
    clientId: "CL-1fab465004",
    signalKind: "forex_growth",
    reused: true,
    model: MODEL,
    promptVersion: PROMPT_VERSION,
    inputTokens: 0,
    outputTokens: 0,
    createdAtUtc: "2026-11-27T09:18:00Z",
    briefText: `**Headline:** Karabo Mahlangu's foreign travel spending has jumped from 2 transactions to 24 in three months.
**Why now:**
• 24 foreign travel transactions in the last three months, against 2 in the first three.
• No offshore balance is held with the bank.
**Suggested action:** Ask about the travel plans and whether a multi-currency travel account would save on conversion fees.
**Watch out:** The card is at 85.5% of its limit with R173,516 owed, so do not suggest a higher limit or new credit.`,
  },
  {
    briefId: 2019,
    clientId: "CL-003a2b80fa",
    signalKind: null,
    reused: false,
    model: MODEL,
    promptVersion: PROMPT_VERSION,
    inputTokens: 902,
    outputTokens: 162,
    createdAtUtc: "2026-11-26T15:02:00Z",
    briefText: `Headline: No signal for Thabo Ndlovu; this is a routine check-in.
Why now:
- Monthly income is R58,200 with R25,971 in the current account.
- Vehicle finance of R363,029 is outstanding.
Suggested action: Ask whether anything has changed at work or at home that the bank should know about.
Watch out: The data does not show any savings product, so ask before suggesting one.`,
  },
  {
    // An older prompt version that drifted from the layout: parseBrief puts it all in the headline.
    briefId: 1987,
    clientId: "CL-64f4826973",
    signalKind: "idle_cash",
    reused: false,
    model: MODEL,
    promptVersion: "v6",
    inputTokens: 1102,
    outputTokens: 231,
    createdAtUtc: "2026-11-24T05:40:00Z",
    briefText: `Johan Pretorius is holding a large balance in the current account, roughly 11 months of income. It may be worth asking whether the money is earmarked, and if not, suggesting a notice deposit. Debt is above two times annual income, so avoid credit products.`,
  },
];

/** v_brief_history: brief_log joined to the client for name and RM. */
function briefHistoryRows(): BriefHistoryRow[] {
  return briefLog
    .map((b) => {
      const client = clients.find((c) => c.clientId === b.clientId);
      return client ? { ...b, clientName: client.clientName, rmId: client.rmId } : null;
    })
    .filter((b): b is BriefHistoryRow => b !== null);
}

/** Stand-in for the Generate brief call (Lab 19) when no brief is logged for the client. */
function placeholderBriefText(c: Client): string {
  if (!c.topSignalKind) {
    return [
      `Headline: No signal for ${c.firstName} today; this is a routine check-in.`,
      "Why now:",
      `- No signal in the data up to ${AS_OF}.`,
      "Suggested action: Ask whether anything has changed at work or at home that the bank should know about.",
      "Watch out: Nothing urgent on this account; keep the call short.",
    ].join("\n");
  }
  return [
    `Headline: ${SIGNAL_LABELS[c.topSignalKind]} for ${c.firstName} ${c.lastName}.`,
    "Why now:",
    `- ${signalReason(c)}`,
    `Suggested action: ${PLACEHOLDER_ACTIONS[c.topSignalKind]}`,
    `Watch out: ${PLACEHOLDER_WATCH_OUTS[c.topSignalKind]}`,
  ].join("\n");
}

const PLACEHOLDER_ACTIONS: Record<SignalKind, string> = {
  possible_fraud: "Call today and ask whether the client recognises the payments; if not, block the card and open a dispute.",
  idle_cash: "Ask whether the cash is set aside for something specific; if not, discuss a notice deposit or tax-free savings.",
  forex_growth: "Ask about the travel plans and whether a multi-currency travel account would save on conversion fees.",
  salary_increase: "Congratulate the client and ask whether some of the increase could go into savings.",
  upgrade_candidate: "Ask whether the client would like to hear what changes on Signature.",
};

const PLACEHOLDER_WATCH_OUTS: Record<SignalKind, string> = {
  possible_fraud: "Do not accuse the client, and never ask for card details or a one-time PIN on the call.",
  idle_cash: "Check affordability before suggesting any credit product.",
  forex_growth: "Check the card balance before suggesting a higher limit.",
  salary_increase: "Keep it a conversation, not a sales pitch.",
  upgrade_candidate: "Check the Signature monthly fee against the current one before the call.",
};

const signalRules: SignalRule[] = [
  {
    kind: "possible_fraud",
    label: "Possible fraud",
    rule: "Online payment to a foreign merchant of R40,000 or more, between 00:00 and 05:59.",
    scoredOn: "Each transaction",
    result: "100%",
  },
  {
    kind: "idle_cash",
    label: "Idle cash",
    rule: "Current account balance above four months of the client's income.",
    scoredOn: "Each client",
    result: "100%",
  },
  {
    kind: "forex_growth",
    label: "Forex growth",
    rule: "Eight or more foreign travel transactions in the last three months.",
    scoredOn: "Each client",
    result: "about 99%",
  },
  {
    kind: "salary_increase",
    label: "Salary increase",
    rule: "The highest salary credit in 12 months is above the lowest.",
    scoredOn: "Each client",
    result: "100%",
  },
  {
    kind: "upgrade_candidate",
    label: "Upgrade candidate",
    rule: "Private Banking client earning R92,000 or more a month, where Signature starts.",
    scoredOn: "Each client",
    result: "100%",
  },
];

// ---------------------------------------------------------------------------
// Getters: swap these bodies for SQL queries in Lab 18. Keep the signatures.
// ---------------------------------------------------------------------------

/** app.v_run_info. */
export async function getRunInfo(): Promise<RunInfo> {
  return runInfo;
}

/** app.v_rm_list. */
export async function getRelationshipManagers(): Promise<RelationshipManager[]> {
  return relationshipManagers;
}

export async function getRelationshipManager(id: string): Promise<RelationshipManager | null> {
  return relationshipManagers.find((rm) => rm.rmId === id) ?? null;
}

export async function getFeaturedRelationshipManager(): Promise<RelationshipManager> {
  return relationshipManagers.find((rm) => rm.featured) ?? relationshipManagers[0];
}

/**
 * app.v_today_calls for one RM, by call_rank (risk first, then strongest).
 * Pass `limit` for the dashboard's top rows; the full count is in TodaySummary.
 */
export async function getTodayCalls(rmId: string, limit?: number): Promise<Client[]> {
  const calls = clients
    .filter((c) => c.rmId === rmId && c.callRank !== null)
    .sort((a, b) => a.callRank! - b.callRank!);
  return limit === undefined ? calls : calls.slice(0, limit);
}

/** app.v_rm_summary for one RM, with app.v_run_info. */
export async function getTodaySummary(rmId: string): Promise<TodaySummary> {
  const book = clients.filter((c) => c.rmId === rmId);
  return {
    rmId,
    bookSize: book.length,
    riskCount: book.filter((c) => c.signalCategory === "risk").length,
    opportunityCount: book.filter((c) => c.signalCategory === "opportunity").length,
    quietCount: book.filter((c) => c.signalCategory === null).length,
    spendLast90dTotalZar: round2(book.reduce((sum, c) => sum + c.spendLast90dZar, 0)),
    txnsLast90dTotal: book.reduce((sum, c) => sum + c.txnsLast90d, 0),
    ...runInfo,
  };
}

/** app.v_rm_top_spenders for one RM, spend_rank <= limit. */
export async function getTopSpenders(rmId: string, limit = TOP_SPENDERS_SHOWN): Promise<RmTopSpender[]> {
  return clients
    .filter((c) => c.rmId === rmId)
    .sort((a, b) => b.spendLast90dZar - a.spendLast90dZar || (a.clientId < b.clientId ? -1 : 1))
    .slice(0, limit)
    .map((c, i) => ({
      rmId,
      clientId: c.clientId,
      clientName: c.clientName,
      spendLast90dZar: c.spendLast90dZar,
      txnsLast90d: c.txnsLast90d,
      spendRank: i + 1,
    }));
}

/** app.v_client_list for one RM: flagged clients first by call rank, then by name. */
export async function getClientBook(rmId: string): Promise<ClientRow[]> {
  return clients
    .filter((c) => c.rmId === rmId)
    .sort((a, b) => (a.callRank ?? Infinity) - (b.callRank ?? Infinity) || a.clientName.localeCompare(b.clientName));
}

export async function getClient(id: string): Promise<Client | null> {
  return clients.find((c) => c.clientId === id) ?? null;
}

/**
 * The latest logged brief for a client, parsed. Clients with none get a
 * placeholder in the same layout. Lab 19 turns this into the API route that
 * calls DeepSeek, reuses today's brief and logs the call.
 */
export async function getBrief(client: Client): Promise<Brief> {
  const latest = briefHistoryRows()
    .filter((b) => b.clientId === client.clientId)
    .sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc))[0];
  if (latest) {
    return parseBrief(latest.briefText, {
      model: latest.model,
      promptVersion: latest.promptVersion,
      generatedAt: latest.createdAtUtc,
    });
  }
  return parseBrief(placeholderBriefText(client), {
    model: MODEL,
    promptVersion: PROMPT_VERSION,
    generatedAt: runInfo.lastLoadFinishedUtc ?? runInfo.dataLoadedAtUtc,
  });
}

/** app.v_brief_history, every RM, newest first. */
export async function getBriefLog(): Promise<BriefLogEntry[]> {
  return briefHistoryRows().sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc));
}

/** app.v_brief_history for one RM, newest first, each brief parsed for reading. */
export async function getBriefHistory(rmId: string): Promise<BriefHistoryEntry[]> {
  return (await getBriefLog())
    .filter((row) => row.rmId === rmId)
    .map((row) => ({
      ...row,
      signalLabel: row.signalKind ? SIGNAL_LABELS[row.signalKind] : null,
      category: row.signalKind ? signalCategoryOf(row.signalKind) : null,
      brief: parseBrief(row.briefText, {
        model: row.model,
        promptVersion: row.promptVersion,
        generatedAt: row.createdAtUtc,
      }),
    }));
}

export async function getSignalRules(): Promise<SignalRule[]> {
  return signalRules;
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export type Dashboard = {
  rm: RelationshipManager;
  /** Full counts, from v_rm_summary. */
  summary: TodaySummary;
  /** The first TODAY_CALLS_SHOWN rows of v_today_calls. */
  calls: Client[];
  /** v_rm_top_spenders, spend_rank <= TOP_SPENDERS_SHOWN. */
  topSpenders: RmTopSpender[];
};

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

// ---------------------------------------------------------------------------
// Categories: one per signal
// ---------------------------------------------------------------------------

/** URL slug for a signal, e.g. possible_fraud -> possible-fraud. */
export function signalSlug(kind: SignalKind): string {
  return kind.replace(/_/g, "-");
}

export type Category = {
  kind: SignalKind;
  slug: string;
  label: string;
  category: SignalCategory;
  rule: string;
  /** How the rule scored against the sealed answer key, e.g. "100%". */
  result: string;
  /** Clients in this RM's book whose top signal this is, by call rank. */
  clients: Client[];
};

/** The five signals, risk first, each with the RM's clients whose top signal it is. */
export async function getCategories(rmId: string): Promise<Category[]> {
  const calls = await getTodayCalls(rmId);
  return SIGNAL_ORDER.map((kind) => {
    const rule = signalRules.find((r) => r.kind === kind)!;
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
