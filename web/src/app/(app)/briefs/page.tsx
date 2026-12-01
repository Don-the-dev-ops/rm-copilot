import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, Suspense, type CSSProperties } from "react";
import { GLOSS_CARD } from "@/components/gloss";
import { ReadBriefButton } from "@/components/read-brief-button";
import { formatLongDate, formatSast, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getBriefHistory, type BriefHistoryEntry } from "@/mock/data";
import { getCurrentRelationshipManager } from "@/lib/current-rm";

export const metadata: Metadata = { title: { absolute: "Historical briefs | RM Copilot" } };

/**
 * Historical briefs (v_brief_history): every brief the AI has written for the
 * RM's clients, newest first, grouped by day in South African time. Each row shows the model, prompt version,
 * tokens used and whether the brief was reused (one brief per client per day,
 * so a second open costs no new call). Same glossy table as Clients.
 */
const delay = (ms: number) => ({ "--intro-delay": `${ms}ms`, "--intro-duration": "650ms" }) as CSSProperties;

const FILTERS = [
  { id: "all", label: "All briefs" },
  { id: "written", label: "Written" },
  { id: "reused", label: "Reused" },
] as const;
type FilterId = (typeof FILTERS)[number]["id"];

function matches(e: BriefHistoryEntry, filter: FilterId): boolean {
  if (filter === "all") return true;
  return filter === "reused" ? e.reused : !e.reused;
}

function initials(name: string): string {
  const parts = name.split(" ");
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

const tokens = new Intl.NumberFormat("en-US");

function SignalPill({ e }: { e: BriefHistoryEntry }) {
  if (!e.signalLabel) return <span className="text-[13px] text-[#8a8a91]">Routine check-in</span>;
  const risk = e.category === "risk";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-medium whitespace-nowrap",
        risk ? "bg-[#a12a2a] text-white" : "bg-[#e6f2ea] text-[#17603d]",
      )}
    >
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", risk ? "bg-white" : "bg-[#17603d]")} />
      {e.signalLabel}
    </span>
  );
}

/** Written = a new DeepSeek call (black); Reused = today's brief served again, no call (gold outline). */
function StatusPill({ reused }: { reused: boolean }) {
  return reused ? (
    <span className="inline-flex rounded-full border border-[#BF8336] px-2.5 py-0.5 text-[12.5px] font-medium text-[#8a5a1f]">Reused</span>
  ) : (
    <span className="inline-flex rounded-full bg-[#0b0b0c] px-2.5 py-0.5 text-[12.5px] font-medium text-white">Written</span>
  );
}

async function BriefsContent({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const params = await searchParams;
  const rm = await getCurrentRelationshipManager();
  const all = await getBriefHistory(rm.rmId);
  const firstName = rm.rmName.split(" ")[0];

  const filter: FilterId = FILTERS.some((f) => f.id === params.filter) ? (params.filter as FilterId) : "all";
  const rows = all.filter((e) => matches(e, filter));

  // Group by SAST calendar day (created_at_utc is UTC), keeping newest-first order.
  const days: { day: string; entries: BriefHistoryEntry[] }[] = [];
  for (const e of rows) {
    const day = formatSast(e.createdAtUtc, "isoDate");
    const last = days[days.length - 1];
    if (last?.day === day) last.entries.push(e);
    else days.push({ day, entries: [e] });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 sm:gap-4">
      <div className="intro-in rise px-1" style={delay(0)}>
        <h1 className="text-[34px] leading-tight font-semibold tracking-[-0.03em] text-[#0b0b0c] sm:text-[38px]">Historical briefs</h1>
        <p className="mt-0.5 text-[15px] text-[#6b6b72]">
          Every brief the AI has written for {firstName}&apos;s clients, newest first. One brief per client per day; opening it again reuses it.
        </p>
      </div>

      <nav aria-label="Filter briefs" className="intro-in rise -mx-1 flex gap-2 overflow-x-auto px-2 pb-3 sm:pb-1 md:pb-0" style={delay(60)}>
        {FILTERS.map((f) => {
          const count = all.filter((e) => matches(e, f.id)).length;
          const active = f.id === filter;
          return (
            <Link
              key={f.id}
              href={f.id === "all" ? "/briefs" : `/briefs?filter=${f.id}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[14px] font-medium outline-none focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30",
                active ? "border-[#0b0b0c] bg-[#0b0b0c] text-white" : "border-[#0b0b0c]/15 bg-white text-[#0b0b0c] hover:border-[#0b0b0c]/40",
              )}
            >
              {f.label}
              <span className={cn("num text-[13px]", active ? "text-white/80" : "text-[#6b6b72]")}>{count}</span>
            </Link>
          );
        })}
      </nav>

      <section
        className={cn("intro-in rise flex min-h-[20rem] flex-1 flex-col overflow-hidden rounded-[24px] border border-[#0b0b0c] max-sm:h-[68dvh] max-sm:flex-none", GLOSS_CARD)}
        style={delay(120)}
      >
        {rows.length === 0 ? (
          <div className="grid flex-1 place-items-center p-8 text-center text-[15px] text-[#6b6b72]">
            <p>
              No briefs in this view.{" "}
              <Link href="/briefs" className="font-medium text-[#0b0b0c] underline underline-offset-4">
                Show all briefs
              </Link>
            </p>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <table className="w-full border-collapse text-left md:table-fixed">
              <caption className="sr-only">
                {rows.length} {plural(rows.length, "brief", "briefs")}
              </caption>
              <thead className="sticky top-0 z-20 bg-[#f8f8fa]/95 backdrop-blur">
                <tr className="text-[13.5px] text-[#6b6b72]">
                  <th scope="col" className="py-3 pr-3 pl-5 font-semibold sm:pl-6 md:w-[26%]">Client</th>
                  <th scope="col" className="hidden px-3 py-3 font-semibold sm:table-cell md:w-[18%]">Signal</th>
                  <th scope="col" className="hidden px-3 py-3 font-semibold lg:table-cell md:w-[18%]">Model</th>
                  <th scope="col" className="hidden px-3 py-3 text-right font-semibold md:table-cell md:w-[14%]">Tokens in / out</th>
                  <th scope="col" className="hidden px-3 py-3 text-center font-semibold sm:table-cell md:w-[10%]">Status</th>
                  <th scope="col" className="py-3 pr-5 pl-3 text-right font-semibold sm:pr-6 md:w-[14%]">
                    <span className="sr-only">Brief</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {days.map(({ day, entries }) => (
                  <Fragment key={day}>
                    <tr className="border-t border-[#0b0b0c]/8">
                      <th
                        scope="colgroup"
                        colSpan={6}
                        className="bg-[#ececef]/70 py-2 pr-5 pl-5 text-[13px] font-semibold text-[#0b0b0c] sm:pl-6"
                      >
                        {formatLongDate(day)}
                        <span className="num ml-2 font-normal text-[#6b6b72]">
                          {entries.length} {plural(entries.length, "brief", "briefs")}
                        </span>
                      </th>
                    </tr>
                    {entries.map((e) => {
                      const risk = e.category === "risk";
                      return (
                        <tr key={e.briefId} className="border-t border-[#0b0b0c]/8 hover:bg-white/70">
                          <th scope="row" className="py-2.5 pr-3 pl-5 font-normal sm:pl-6">
                            <span className="flex items-center gap-3">
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "grid size-9 shrink-0 place-items-center rounded-full text-[12.5px] font-semibold",
                                  e.category === null
                                    ? "bg-[#ececef] text-[#3a3a3f]"
                                    : risk
                                      ? "bg-[#a12a2a] text-white"
                                      : "bg-[#e6f2ea] text-[#17603d]",
                                )}
                              >
                                {initials(e.clientName)}
                              </span>
                              <span className="flex min-w-0 flex-col">
                                <span className="truncate text-[15px] font-medium text-[#0b0b0c]">{e.clientName}</span>
                                <span className="text-[12.5px] text-[#6b6b72]">
                                  <span className="num">{formatSast(e.createdAtUtc, "time")}</span>
                                  {/* On phones the status sits under the name; from sm it has its own column. */}
                                  <span className="sm:hidden"> · {e.reused ? "Reused" : "Written"}</span>
                                </span>
                              </span>
                            </span>
                          </th>
                          <td className="hidden px-3 py-2.5 sm:table-cell">
                            <SignalPill e={e} />
                          </td>
                          <td className="hidden px-3 py-2.5 text-[14px] text-[#0b0b0c] lg:table-cell">
                            {e.model}
                            <span className="ml-1.5 text-[#6b6b72]">prompt {e.promptVersion}</span>
                          </td>
                          <td className="num hidden px-3 py-2.5 text-right text-[14px] whitespace-nowrap text-[#0b0b0c] md:table-cell">
                            {tokens.format(e.inputTokens)}
                            <span className="text-[#8a8a91]"> / </span>
                            {e.reused ? <span className="text-[#8a8a91]">0</span> : tokens.format(e.outputTokens)}
                          </td>
                          <td className="hidden px-3 py-2.5 text-center sm:table-cell">
                            <StatusPill reused={e.reused} />
                          </td>
                          <td className="py-2.5 pr-5 pl-3 text-right sm:pr-6">
                            <ReadBriefButton
                              clientName={e.clientName}
                              signalLabel={e.signalLabel ?? "Routine check-in"}
                              risk={risk}
                              quiet={e.category === null}
                              brief={e.brief}
                              generatedLabel={`${e.reused ? "Reused" : "Written"} ${formatSast(e.createdAtUtc)} SAST by ${e.model}, prompt ${e.promptVersion}`}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function BriefsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  return (
    <Suspense fallback={null}>
      <BriefsContent searchParams={searchParams} />
    </Suspense>
  );
}
