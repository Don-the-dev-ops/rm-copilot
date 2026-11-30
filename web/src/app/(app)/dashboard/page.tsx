import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { formatLongDate, formatMonthLong, formatMonthShort, formatRand, formatRandShort, formatTime, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  MODEL,
  PROMPT_VERSION,
  getDashboard,
  type Client,
  type Dashboard,
  type KeyFigure,
} from "@/mock/data";
import { getCurrentRelationshipManager } from "@/lib/current-rm";

export const metadata: Metadata = { title: { absolute: "Dashboard | RM Copilot" } };

/**
 * The dashboard: four coloured counts across the top, then the overnight run,
 * the book's card spend and today's calls. From lg it fills the window with
 * no scrolling: the second row stretches to take whatever height is left.
 *
 * Calmer than the tour: cards fade up in a short stagger, all in by ~0.45 s.
 */
const delay = (ms: number) => ({ "--intro-delay": `${ms}ms`, "--intro-duration": "650ms" }) as CSSProperties;

/** Past months on the spend chart: green stripes on a pale green fill. */
const HATCH =
  "bg-[#eef7f1] bg-[repeating-linear-gradient(135deg,#a9d6bb_0_2px,transparent_2px_9px)] shadow-[inset_0_0_0_1px_#a9d6bb]";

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

function figureText(figure: KeyFigure): string {
  return figure.kind === "amount" ? formatRand(figure.value) : `${figure.value} ${figure.unit}`;
}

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
 * What everyone in the book spent on their cards each month: green pill bars
 * with a black line joining their tops. Past months are striped; the latest
 * is solid green with its total above it.
 *
 * Bars and line share one coordinate system: each month is an equal column
 * (no grid gap, padding inside), so a point sits at the column's centre and
 * at the bar's height.
 */
function SpendChart({ data, bookSize, style }: { data: Dashboard["bookCardSpend"]; bookSize: number; style?: CSSProperties }) {
  const max = Math.max(...data.map((d) => d.amount));
  const min = Math.min(...data.map((d) => d.amount));
  const last = data.length - 1;
  // Lowest month at 35%, highest at 82%: room above for the label.
  const heights = data.map((d) => 35 + ((d.amount - min) / (max - min || 1)) * 47);
  const x = (i: number) => ((i + 0.5) / data.length) * 100;
  const line = heights.map((h, i) => `${x(i)},${100 - h}`).join(" ");

  return (
    <Card className={cn("border border-[#0b0b0c] md:col-span-2 xl:col-span-3", GLOSS_CARD)} style={style}>
      <CardHead
        title={
          <>
            Book card spend
            <span className="mt-0.5 block text-[13px] font-normal tracking-normal text-[#6b6b72]">
              What all {bookSize} clients spent on their cards each month
            </span>
          </>
        }
        aside={<span className="shrink-0 text-[13px] text-[#6b6b72]">last 12 months</span>}
      />

      <div className="mt-5 flex min-h-[11rem] flex-1 flex-col">
        <div className="relative min-h-0 flex-1">
          <ul className="absolute inset-0 grid grid-cols-12">
            {data.map((d, i) => (
              <li key={d.month} className="flex items-end justify-center px-[3px] sm:px-1.5">
                <span
                  aria-hidden="true"
                  style={{ height: `${heights[i]}%` }}
                  className={cn(
                    "block w-full max-w-[3.25rem] rounded-full",
                    i === last
                      ? "bg-[linear-gradient(180deg,#2c8558_0%,#17603d_60%,#0c3d26_100%)]"
                      : HATCH,
                  )}
                />
                <span className="sr-only">
                  {formatMonthLong(d.month)}: {formatRand(d.amount)}
                </span>
              </li>
            ))}
          </ul>

          {/* The trend line. Stretched to the box, so the stroke keeps its width with non-scaling-stroke. */}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible">
            <polyline points={line} fill="none" stroke="#0b0b0c" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {/* Points as HTML, so they stay round however the box is stretched. */}
          {heights.map((h, i) => (
            <span
              key={i}
              aria-hidden="true"
              style={{ left: `${x(i)}%`, bottom: `${h}%` }}
              className={cn(
                "absolute block -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-[#0b0b0c] bg-white",
                i === last ? "size-3.5" : "size-2.5",
              )}
            />
          ))}
          <span
            style={{ left: `${x(last)}%`, bottom: `calc(${heights[last]}% + 14px)` }}
            className="num absolute -translate-x-1/2 rounded-[6px] bg-[#0b0b0c] px-1.5 py-0.5 text-[11px] font-semibold text-white"
          >
            {formatRandShort(data[last].amount)}
          </span>
        </div>
        <ul aria-hidden="true" className="mt-2 grid grid-cols-12 text-center text-[12px] text-[#6b6b72]">
          {data.map((d) => (
            <li key={d.month}>
              <span className="sm:hidden">{formatMonthShort(d.month).slice(0, 1)}</span>
              <span className="hidden sm:inline">{formatMonthShort(d.month)}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

/** Today's calls, risk first. */
function TodaysCalls({ calls, style }: { calls: Client[]; style?: CSSProperties }) {
  return (
    <Card className={cn("border border-[#0b0b0c]", GLOSS_CARD)} style={style}>
      <CardHead
        title="Today's calls"
        aside={
          <Link
            href="/clients"
            className="shrink-0 rounded-full border border-[#0b0b0c]/15 px-3 py-1 text-[13px] font-medium text-[#0b0b0c] outline-none hover:border-[#0b0b0c]/40 focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30"
          >
            All clients
          </Link>
        }
      />
      {/* Scrolls inside the card when the list is longer than the space. */}
      <ol className="-mr-3 mt-2 flex max-h-[22rem] min-h-0 flex-1 flex-col overflow-y-auto pr-3 lg:max-h-none">
        {calls.map((c, i) => {
          const s = c.signal!;
          const risk = s.category === "risk";
          return (
            <li key={c.id} className="flex shrink-0 items-center gap-3 border-b border-[#ececef] py-1.5 last:border-b-0">
              <span
                className={cn(
                  "num grid size-7 shrink-0 place-items-center rounded-full text-[12.5px] font-semibold",
                  risk ? "bg-[#a12a2a] text-white" : "bg-[#e6f2ea] text-[#17603d]",
                )}
              >
                {i + 1}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[15px] font-medium text-[#0b0b0c]">{c.name}</span>
                <span className={cn("text-[12.5px] font-medium", risk ? "text-risk" : "text-[#17603d]")}>{s.label}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** When the overnight run finished, on a black card like Clients in book. */
function OvernightRun({ finishedAt, bookSize, style }: { finishedAt: string; bookSize: number; style?: CSSProperties }) {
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
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Overnight run</h2>
          <span className="mt-1 text-[13px] text-white/75">finished, {bookSize} clients read</span>
        </span>
        <span className="num text-[38px] leading-none font-semibold tracking-[-0.03em]">{formatTime(finishedAt)}</span>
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
  const rm = await getCurrentRelationshipManager();
  const data = await getDashboard(rm.id);
  if (!data) return null;
  const { summary, calls } = data;
  const firstName = rm.name.split(" ")[0];
  const callsToday = summary.risk + summary.opportunities;
  const fraud = calls.find((c) => c.signal?.kind === "possible_fraud");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 sm:gap-4">
      <div className="flex flex-col gap-4 px-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="intro-in rise" style={delay(0)}>
          <h1 className="text-[34px] leading-tight font-semibold tracking-[-0.03em] text-[#0b0b0c] sm:text-[38px]">Dashboard</h1>
          <p className="mt-0.5 text-[15px] text-[#6b6b72]">
            Good morning, {firstName}. {formatLongDate(summary.asOf)}.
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
          note={`${summary.risk} ${plural(summary.risk, "risk", "risks")}, ${summary.opportunities} ${plural(summary.opportunities, "opportunity", "opportunities")}`}
          href="/categories"
          style={delay(100)}
        />
        <StatCard
          tone="red"
          label="Possible fraud"
          value={summary.risk}
          note={fraud ? `${figureText(fraud.signal!.keyFigure)} overnight` : "Nothing overnight"}
          href="/categories"
          style={delay(150)}
        />
        <StatCard
          tone="green"
          label="Opportunities"
          value={summary.opportunities}
          note="Idle cash, forex, salary, upgrade"
          href="/categories"
          style={delay(200)}
        />
        <StatCard
          tone="black"
          label="Clients in book"
          value={summary.bookSize}
          note={`${summary.quiet} quiet today`}
          href="/clients"
          style={delay(250)}
        />
      </div>

      {/* From lg this row takes the rest of the window, so nothing scrolls. */}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:min-h-[15rem] lg:flex-1 xl:grid-cols-4 xl:grid-rows-[minmax(0,1fr)]">
        <SpendChart data={data.bookCardSpend} bookSize={summary.bookSize} style={delay(300)} />
        {/* Right-hand column: today's calls on top (takes the spare height, scrolls if short), the run below. */}
        <div className="grid min-h-0 gap-3 sm:gap-4 md:col-span-2 md:grid-cols-2 xl:col-span-1 xl:grid-cols-1 xl:grid-rows-[minmax(0,1fr)_auto]">
          <TodaysCalls calls={calls} style={delay(350)} />
          <OvernightRun finishedAt={summary.runFinishedAt} bookSize={summary.bookSize} style={delay(400)} />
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
