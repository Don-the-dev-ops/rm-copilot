import type { CSSProperties, ReactNode } from "react";
import { formatRand, formatSast, formatShortDate, shortName } from "@/lib/format";
import { signalKeyFigure, type KeyFigure } from "@/lib/signal-text";
import { cn } from "@/lib/utils";
import type { Brief, Client, RelationshipManager, SignalRule, TodaySummary } from "@/mock/data";

/**
 * Small, static previews of the app's screens, one per tour stop. They are
 * pictures of a screen built from the mock data, not the screens themselves:
 * nothing inside is a link or a control.
 */

/** The white sheet a preview sits on: the choice card's shell from /start. */
function PreviewFrame({
  title,
  subtitle,
  meta,
  children,
}: {
  title: string;
  /** A line under the title. */
  subtitle?: ReactNode;
  /** A note to the right of the title. */
  meta?: ReactNode;
  children: ReactNode;
}) {
  return (
    <figure className="rounded-[32px] bg-white p-3 border border-[#0b0b0c] shadow-[0_24px_48px_-28px_rgba(11,11,12,0.35)]">
      <div className="rounded-[24px] bg-[#f6f6f7] px-5 py-5 sm:px-7 sm:py-6">
        <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="flex flex-col">
            <span className="text-[17px] font-semibold tracking-[-0.01em] text-[#0b0b0c]">{title}</span>
            {subtitle && <span className="mt-0.5 text-[13px] text-[#6b6b72]">{subtitle}</span>}
          </span>
          {meta && <span className="text-[13px] text-[#6b6b72]">{meta}</span>}
        </figcaption>
        <div className="mt-4">{children}</div>
      </div>
    </figure>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-[#e4e4e7] rounded-[16px] bg-white px-4 sm:px-5">{children}</ul>;
}

function keyFigure(figure: KeyFigure): string {
  return figure.kind === "amount" ? formatRand(figure.value) : `${figure.value} ${figure.unit}`;
}

/** Stop 1: choose whose book to open. Shows three rows, the featured RM first; the meta counts the whole team. */
export function RmPreview({ managers, featuredId }: { managers: RelationshipManager[]; featuredId: string }) {
  const shown = [...managers.filter((rm) => rm.rmId === featuredId), ...managers.filter((rm) => rm.rmId !== featuredId)].slice(0, 3);
  return (
    <PreviewFrame title="Choose a relationship manager" meta={`${managers.length} bankers`}>
      <Rows>
        {shown.map((rm) => {
          const featured = rm.rmId === featuredId;
          return (
            <li
              key={rm.rmId}
              className={cn(
                "flex items-center justify-between gap-4 py-4",
                // The demo's banker: a metallic gold border, the gold of her name in the headline.
                featured &&
                  "-mx-2 my-2 rounded-[12px] border-[1.5px] border-transparent px-3 [background:linear-gradient(#fff,#fff)_padding-box,linear-gradient(172deg,#8c5a1c_0%,#bf8336_34%,#7e4e16_58%,#b47a30_80%,#8c5a1c_100%)_border-box]",
              )}
            >
              <span className="flex min-w-0 flex-col">
                <span className={cn("truncate text-[15px] text-[#0b0b0c]", featured && "font-semibold")}>{shortName(rm.rmName)}</span>
                <span className="text-[13px] text-[#6b6b72]">
                  {rm.branch}
                  {featured && " · the tour uses this book"}
                </span>
              </span>
              <span className="num text-[15px] text-[#0b0b0c]">
                {rm.clientCount} <span className="text-[#6b6b72]">clients</span>
              </span>
            </li>
          );
        })}
      </Rows>
    </PreviewFrame>
  );
}

/** A rand amount in thousands, cut not rounded, for the tour: 145765 -> "R145k". */
function shortRand(value: number): string {
  return `R${Math.floor(value / 1000)}k`;
}

/**
 * Stop 2: today's calls, risk first. The tour shows a few of them (`calls`)
 * with short figures so each row breathes. The number beside each name is its
 * place on the full call list (call_rank); the footer counts the whole list.
 */
export function TodayPreview({ calls, totalCalls, summary }: { calls: Client[]; totalCalls: number; summary: TodaySummary }) {
  const loadedAt = summary.lastLoadFinishedUtc ?? summary.dataLoadedAtUtc;
  return (
    <PreviewFrame
      title="Today"
      meta={`Data up to ${formatShortDate(summary.asOfDate)} · loaded ${formatSast(loadedAt, "date")}, ${formatSast(loadedAt, "time")}`}
    >
      <Rows>
        {calls.map((c) => {
          const kf = signalKeyFigure(c);
          const figure = kf ? (kf.kind === "amount" ? shortRand(kf.value) : keyFigure(kf)) : null;
          return (
            <li key={c.clientId} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-baseline gap-x-3 py-4 sm:gap-x-4">
              <span className="num text-[13px] text-[#6b6b72]">{c.callRank}</span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[15px] font-medium text-[#0b0b0c]">{c.clientName}</span>
                <span className={cn("text-[13px]", c.signalCategory === "risk" ? "font-medium text-risk" : "text-[#6b6b72]")}>
                  {c.topSignal}
                </span>
              </span>
              <span className="num pl-6 text-right text-[15px] text-[#0b0b0c]">{figure}</span>
            </li>
          );
        })}
      </Rows>
      <p className="mt-3 text-[13px] text-[#6b6b72]">
        {calls.length} of {totalCalls} calls today, from {summary.bookSize} clients
      </p>
    </PreviewFrame>
  );
}

/**
 * When each part of the brief pops in, in ms after the preview starts to
 * unroll (see `.pop` in globals.css). One part at a time, 500 ms apart, so the
 * visitor can read along. With three Why now points the last part lands at
 * 3,600 ms, just before OPENING_BRIEF brings in the button.
 */
export const BRIEF_POPS = { headline: 300, label: 800, firstPoint: 1100, step: 500 };

/** `--pop-at` for one part of the brief. */
const popAt = (ms: number) => ({ "--pop-at": `${ms}ms` }) as CSSProperties;

/**
 * Stop 3: the brief the AI wrote for the first call, in the prompt v7 layout,
 * read from app.brief_log. If none has been written yet, a note says where to
 * generate one; the tour never shows an invented brief.
 */
export function BriefPreview({ client, brief }: { client: Client; brief: Brief | null }) {
  const risk = client.signalCategory === "risk";
  if (!brief) {
    return (
      <PreviewFrame
        title={client.clientName}
        meta={<span className={risk ? "font-medium text-risk" : undefined}>{client.topSignal}</span>}
      >
        <div className="rounded-[16px] bg-white px-4 py-5 sm:px-5">
          <p className="text-[16px] leading-snug font-semibold tracking-[-0.01em] text-[#0b0b0c]">No brief written yet</p>
          <p className="mt-2 text-[15px] leading-relaxed text-[#3a3a3f]">
            Generate it in the app: open {client.topSignal} under Categories and press Read brief, then Generate brief.
            The AI writes it in about 10 seconds and it is saved in the audit log.
          </p>
        </div>
      </PreviewFrame>
    );
  }
  const afterPoints = BRIEF_POPS.firstPoint + BRIEF_POPS.step * brief.whyNow.length;
  const actionAt = afterPoints;
  const watchAt = actionAt + (brief.suggestedAction ? BRIEF_POPS.step : 0);
  const footerAt = watchAt + (brief.watchOut ? BRIEF_POPS.step : 0);
  return (
    <PreviewFrame
      title={client.clientName}
      meta={<span className={risk ? "font-medium text-risk" : undefined}>{client.topSignal}</span>}
    >
      <div className="rounded-[16px] bg-white px-4 py-4 sm:px-5 sm:py-5">
        <p className="pop text-[16px] leading-snug font-semibold tracking-[-0.01em] text-[#0b0b0c]" style={popAt(BRIEF_POPS.headline)}>
          {brief.headline}
        </p>
        {brief.whyNow.length > 0 && (
          <>
            <p className="pop mt-4 text-[13px] font-medium text-[#6b6b72]" style={popAt(BRIEF_POPS.label)}>
              Why now
            </p>
            <ul className="mt-1 flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-relaxed text-[#0b0b0c] marker:text-[#6b6b72]">
              {brief.whyNow.map((point, i) => (
                <li key={point} className="pop" style={popAt(BRIEF_POPS.firstPoint + BRIEF_POPS.step * i)}>
                  {point}
                </li>
              ))}
            </ul>
          </>
        )}
        {brief.suggestedAction && (
          <div className="pop mt-4" style={popAt(actionAt)}>
            <p className="text-[13px] font-medium text-[#6b6b72]">Suggested action</p>
            <p className="mt-1 text-[15px] leading-relaxed text-[#0b0b0c]">{brief.suggestedAction}</p>
          </div>
        )}
        {brief.watchOut && (
          <div className="pop mt-4" style={popAt(watchAt)}>
            <p className={cn("text-[13px] font-medium", risk ? "text-risk" : "text-[#6b6b72]")}>Watch out</p>
            <p className="mt-1 text-[15px] leading-relaxed text-[#0b0b0c]">{brief.watchOut}</p>
          </div>
        )}
      </div>
      <p className="pop mt-3 text-[13px] text-[#6b6b72]" style={popAt(footerAt)}>
        Written by <span className="font-mono">{brief.model}</span>, prompt {brief.promptVersion}, on{" "}
        {formatSast(brief.generatedAt, "date")} at {formatSast(brief.generatedAt, "time")} SAST.
      </p>
    </PreviewFrame>
  );
}

/** Stop 4: the rules that pick the clients, and how they scored. */
export function RulesPreview({ rules }: { rules: SignalRule[] }) {
  return (
    <PreviewFrame title="How it's built" subtitle="Rules are designed to identify">
      <Rows>
        {rules.map((r) => (
          <li key={r.kind} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-3.5">
            <span className="flex min-w-0 flex-col">
              <span className="text-[15px] font-medium text-[#0b0b0c]">{r.label}</span>
              <span className="text-[13px] leading-snug text-[#6b6b72]">{r.rule}</span>
            </span>
            <span className="num text-right text-[15px] text-[#0b0b0c]">{r.result}</span>
          </li>
        ))}
      </Rows>
      <p className="mt-3 text-[13px] text-[#6b6b72]">Precision and recall per signal. Every brief is logged.</p>
    </PreviewFrame>
  );
}
