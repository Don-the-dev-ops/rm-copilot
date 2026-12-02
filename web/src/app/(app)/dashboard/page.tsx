import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { formatLongDate, formatRand, formatSast, plural } from "@/lib/format";
import { formatDateSpan } from "@/lib/signal-text";
import { cn } from "@/lib/utils";
import { MODEL, PROMPT_VERSION, getDashboard, getRelationshipManagers, type Client, type Dashboard } from "@/data";
import { getCurrentRelationshipManager } from "@/lib/current-rm";

export const metadata: Metadata = { title: { absolute: "Dashboard | RM Copilot" } };

/**
 * The dashboard: four coloured counts across the top, then the book's spend
 * over the last 90 days, the top of today's calls and the last data load. From lg it fills the window with
 * no scrolling: the second row stretches to take whatever height is left.
 *
 * Calmer than the tour: cards fade up in a short stagger, all in by ~0.45 s.
 */
const delay = (ms: number) => ({ "--intro-delay": `${ms}ms`, "--intro-duration": "650ms" }) as CSSProperties;

/**
 * Card colours, each a deep gradient with a light top edge like the gloss
 * pill. Kept dark enough for white text: gold for the day's calls (the brand
 * metal), red for risk, green for opportunity, black for the whole book.
 */
const TONES = {
  gold: "bg-[linear-gradient(160deg,#a8702b_0%,#7e4e16_55%,#5a360b_100%)]",
  red: "bg-[linear-gradient(160deg,#c03838_0%,#8f1419_55%,#5e0d11_100%)]",
  green: "bg-[linear-gradient(160deg,#2c8558_0%,#17603d_55%,#0c3d26_100%)]",
  black: "bg-[linear-gradient(160deg,#3a3a3f_0%,#141416_45%,#050506_100%)]",
} as const;
type Tone = keyof typeof TONES;

/** Faint rings in the bottom-right corner of a coloured card. */
function Rings() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -right-14 -bottom-16 size-44 rounded-full border border-white/10 shadow-[0_0_0_20px_rgba(255,255,255,0.035),0_0_0_40px_rgba(255,255,255,0.02)]"
    />
  );
}

/**
 * A glossy white card, after the glass pill: a white sheen over the top half,
 * a soft midline where the light breaks, a bright top edge and a lifted
 * shadow. Painted as background layers, so nothing sits over the content.
 */
const GLOSS_CARD =
  "bg-[linear-gradient(180deg,rgba(255,255,255,0.95)_0%,rgba(255,255,255,0)_46%),linear-gradient(180deg,#fdfdfd_0%,#f4f4f6_49%,#ececef_51%,#f8f8fa_100%)] shadow-[inset_0_1px_0_#fff,inset_0_-1px_0_rgba(11,11,12,0.05),0_14px_28px_-18px_rgba(11,11,12,0.45)]";

function Card({ className, style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <section style={style} className={cn("intro-in rise flex min-h-0 flex-col rounded-[24px] bg-white p-5 sm:p-6", className)}>
      {children}
    </section>
  );
}

/** Card title with an optional link or note on the right. */
function CardHead({ title, aside }: { title: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#0b0b0c]">{title}</h2>
      {aside}
    </div>
  );
}

/** One of the four coloured counts across the top. */
function StatCard({
  label,
  value,
  note,
  href,
  tone,
  style,
}: {
  label: string;
  value: number;
  note: string;
  href: string;
  tone: Tone;
  style?: CSSProperties;
}) {
  return (
    <Link
      href={href}
      style={style}
      className={cn(
        "intro-in rise group/stat relative flex flex-col overflow-hidden rounded-[24px] p-4 text-white outline-none sm:p-5",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30 focus-visible:ring-offset-2",
        TONES[tone],
      )}
    >
      <Rings />
      <span className="relative flex items-center justify-between gap-3">
        <span className="text-[14px] leading-tight font-medium sm:text-[16px]">{label}</span>
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-[#0b0b0c] transition-transform duration-300 group-hover/stat:rotate-45 sm:size-9"
        >
          <ArrowUpRight className="size-[18px]" />
        </span>
      </span>
      <span className="num relative mt-3 text-[38px] leading-none font-semibold tracking-[-0.03em] sm:text-[46px]">{value}</span>
      <span className="relative mt-2.5 text-[12.5px] leading-snug text-white/85 sm:text-[13px]">{note}</span>
    </Link>
  );
}

/**
 * Money out of all accounts across the book in the last 90 days (v_rm_summary),
 * and the eight clients who spent most (v_rm_top_spenders) as horizontal bars,
 * each scaled to the biggest spender. Names open the client in the Clients list.
 */
function BookSpend({
  summary,
  topSpenders,
  style,
}: {
  summary: Dashboard["summary"];
  topSpenders: Dashboard["topSpenders"];
  style?: CSSProperties;
}) {
  const max = Math.max(...topSpenders.map((t) => t.spendLast90dZar), 1);

  return (
    <Card className={cn("border border-[#0b0b0c] md:col-span-2 xl:col-span-3", GLOSS_CARD)} style={style}>
      <CardHead
        title={
          <>
            Book spend, last 90 days
            <span className="mt-0.5 block text-[13px] font-normal tracking-normal text-[#6b6b72]">
              Money out of all accounts across your {summary.bookSize} clients
            </span>
          </>
        }
        aside={
          <span className="flex shrink-0 flex-col items-end text-right">
            <span className="num text-[17px] font-semibold text-[#0b0b0c]">{formatRand(summary.spendLast90dTotalZar)}</span>
            <span className="text-[12.5px] text-[#6b6b72]">
              <span className="num">{summary.txnsLast90dTotal.toLocaleString("en-US")}</span> transactions
            </span>
          </span>
        }
      />

      <h3 className="mt-4 text-[13px] font-medium text-[#6b6b72]">Top {topSpenders.length} clients by money out</h3>
      <ol className="mt-2 flex min-h-0 flex-1 flex-col justify-between gap-2">
        {topSpenders.map((t) => (
          <li key={t.clientId} className="flex flex-col gap-1">
            <span className="flex items-baseline justify-between gap-3 text-[14px]">
              {/* By id, not name: two different clients can share a name (RM-002 has two Johan Ndlovus). */}
              <Link
                href={`/clients?id=${t.clientId}#${t.clientId}`}
                className="truncate rounded-[4px] font-medium text-[#0b0b0c] underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30"
              >
                {t.clientName}
              </Link>
              <span className="num shrink-0 text-right text-[#0b0b0c]">{formatRand(t.spendLast90dZar)}</span>
            </span>
            <span aria-hidden="true" className="block h-2 rounded-full bg-[#ececef]">
              <span
                className="block h-full rounded-full bg-[#17603d]"
                style={{ width: `${(t.spendLast90dZar / max) * 100}%` }}
              />
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** The top of today's calls by call_rank (risk first), and a link to all of them. */
function TodaysCalls({ calls, total, style }: { calls: Client[]; total: number; style?: CSSProperties }) {
  return (
    <Card className={cn("border border-[#0b0b0c]", GLOSS_CARD)} style={style}>
      <CardHead
        title={
          <>
            Today&apos;s calls
            {total > calls.length && (
              <span className="num mt-0.5 block text-[13px] font-normal tracking-normal text-[#6b6b72]">
                {`Top ${calls.length} of ${total}, risk first`}
              </span>
            )}
          </>
        }
        aside={
          <Link
            href="/clients?filter=flagged"
            className="shrink-0 rounded-full border border-[#0b0b0c]/15 px-3 py-1 text-[13px] font-medium text-[#0b0b0c] outline-none hover:border-[#0b0b0c]/40 focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30"
          >
            <span className="num">{`See all ${total}`}</span>
          </Link>
        }
      />
      {/* Scrolls inside the card when the list is longer than the space. From lg
          `contain-size` keeps the list from setting the row's height: Book spend does that. */}
      <ol className="-mr-3 mt-2 flex max-h-[22rem] min-h-0 flex-1 flex-col overflow-y-auto pr-3 lg:max-h-none lg:contain-size">
        {calls.map((c) => {
          const risk = c.signalCategory === "risk";
          return (
            <li key={c.clientId} className="flex shrink-0 items-center gap-3 border-b border-[#ececef] py-1.5 last:border-b-0">
              <span
                className={cn(
                  "num grid size-7 shrink-0 place-items-center rounded-full text-[12.5px] font-semibold",
                  risk ? "bg-[#a12a2a] text-white" : "bg-[#e6f2ea] text-[#17603d]",
                )}
              >
                {c.callRank}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[15px] font-medium text-[#0b0b0c]">{c.clientName}</span>
                <span className={cn("text-[12.5px] font-medium", risk ? "text-risk" : "text-[#17603d]")}>{c.topSignal}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/**
 * When the last Gold-to-SQL load finished (v_run_info.last_load_finished_utc,
 * shown in SAST) and how many clients it read across every RM's book, on a
 * black card like Clients in book.
 */
function LastDataLoad({ finishedAt, clientsRead, style }: { finishedAt: string; clientsRead: number; style?: CSSProperties }) {
  return (
    <section
      style={style}
      className={cn(
        "intro-in rise relative flex min-h-0 flex-col overflow-hidden rounded-[24px] p-5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]",
        TONES.black,
      )}
    >
      <Rings />
      {/* Compact: the title and time share a line, so today's calls above get the height. */}
      <div className="relative flex items-end justify-between gap-4">
        <span className="flex flex-col">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Last data load</h2>
          <span className="mt-1 text-[13px] text-white/75">
            {formatSast(finishedAt, "date")} · <span className="num">{clientsRead.toLocaleString("en-US")}</span> clients read
          </span>
        </span>
        <span className="num text-[38px] leading-none font-semibold tracking-[-0.03em]">{formatSast(finishedAt, "time")}</span>
      </div>
      <p className="relative mt-3 flex items-center gap-2 text-[12.5px] text-white/75">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-[#4fc07f]" />
        <span>
          Briefs by <span className="font-mono">{MODEL}</span>, prompt {PROMPT_VERSION}
        </span>
      </p>
    </section>
  );
}

async function DashboardContent() {
  const [rm, rms] = await Promise.all([getCurrentRelationshipManager(), getRelationshipManagers()]);
  const data = await getDashboard(rm.rmId);
  // The load reads the whole bank, not one book: the sum of v_rm_list.client_count.
  const clientsRead = rms.reduce((sum, r) => sum + r.clientCount, 0);
  if (!data) return null;
  const { summary, calls, topSpenders } = data;
  const firstName = rm.rmName.split(" ")[0];
  const callsToday = summary.riskCount + summary.opportunityCount;
  // Calls are risk first, strongest first: the first fraud call is the biggest.
  const fraud = calls.find((c) => c.topSignalKind === "possible_fraud")?.anomalySummary;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 sm:gap-4">
      <div className="flex flex-col gap-4 px-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="intro-in rise" style={delay(0)}>
          <h1 className="text-[34px] leading-tight font-semibold tracking-[-0.03em] text-[#0b0b0c] sm:text-[38px]">Dashboard</h1>
          <p className="mt-0.5 text-[15px] text-[#6b6b72]">
            Good morning, {firstName}. Data up to {formatLongDate(summary.asOfDate)}.
          </p>
        </div>
        <div className="intro-in rise flex gap-3" style={delay(60)}>
          <Link href="/categories" className={cn(buttonVariants({ variant: "glass", size: "pill" }), "h-11 px-5 text-[15px]")}>
            <span className="relative">Categories</span>
          </Link>
          <Link href="/clients" className={cn(buttonVariants({ variant: "glass", size: "pill" }), "h-11 px-5 text-[15px]")}>
            <span className="relative">All clients</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          tone="gold"
          label="Calls today"
          value={callsToday}
          note={`${summary.riskCount} ${plural(summary.riskCount, "risk", "risks")}, ${summary.opportunityCount} ${plural(summary.opportunityCount, "opportunity", "opportunities")}`}
          href="/clients?filter=flagged"
          style={delay(100)}
        />
        <StatCard
          tone="red"
          label="Possible fraud"
          value={summary.riskCount}
          note={fraud ? `Largest ${formatRand(fraud.anomalyTotalZar)}, ${formatDateSpan(fraud.firstDateSast, fraud.lastDateSast)}` : "No flagged payments"}
          href="/categories/possible-fraud"
          style={delay(150)}
        />
        <StatCard
          tone="green"
          label="Opportunities"
          value={summary.opportunityCount}
          note="Idle cash, forex, salary, upgrade"
          href="/clients?filter=opportunity"
          style={delay(200)}
        />
        <StatCard
          tone="black"
          label="Clients in book"
          value={summary.bookSize}
          note={`${summary.quietCount} quiet today`}
          href="/clients"
          style={delay(250)}
        />
      </div>

      {/* From lg this row takes the rest of the window, but never less than Book spend
          needs: on a short window the page scrolls rather than cutting the card off. */}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:flex-1 xl:grid-cols-4 xl:grid-rows-[minmax(min-content,1fr)]">
        <BookSpend summary={summary} topSpenders={topSpenders} style={delay(300)} />
        {/* Right-hand column: today's calls on top (takes the spare height, scrolls if short), the run below. */}
        <div className="grid min-h-0 gap-3 sm:gap-4 md:col-span-2 md:grid-cols-2 xl:col-span-1 xl:grid-cols-1 xl:grid-rows-[minmax(0,1fr)_auto]">
          <TodaysCalls calls={calls} total={callsToday} style={delay(350)} />
          <LastDataLoad finishedAt={summary.lastLoadFinishedUtc ?? summary.dataLoadedAtUtc} clientsRead={clientsRead} style={delay(400)} />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <DashboardContent />
    </Suspense>
  );
}
