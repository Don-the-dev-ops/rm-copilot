"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties, type MouseEvent } from "react";
import { OtherHoldings } from "@/components/other-holdings";
import type { ClientRow } from "@/data";
import { formatPercent, formatRand } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FILTERS, type FilterId } from "./filters";

/**
 * The Clients filter pills, search box and table. Filtering happens here in the
 * browser on the book the server already sent, so switching pills is instant:
 * no round trip, no blank moment, no replayed fade-in. The URL is kept in step
 * with history.replaceState, so a reload or a shared link opens the same view.
 * The pills stay real links and the search a GET form, so they still work
 * before the page's JavaScript loads.
 */
const delay = (ms: number) => ({ "--intro-delay": `${ms}ms`, "--intro-duration": "650ms" }) as CSSProperties;

/** The dashboard's glossy white card (see dashboard/page.tsx). */
const GLOSS_CARD =
  "bg-[linear-gradient(180deg,rgba(255,255,255,0.95)_0%,rgba(255,255,255,0)_46%),linear-gradient(180deg,#fdfdfd_0%,#f4f4f6_49%,#ececef_51%,#f8f8fa_100%)] shadow-[inset_0_1px_0_#fff,inset_0_-1px_0_rgba(11,11,12,0.05),0_14px_28px_-18px_rgba(11,11,12,0.45)]";

const ACTIVE: Record<(typeof FILTERS)[number]["tone"], string> = {
  black: "bg-[#0b0b0c] text-white border-[#0b0b0c]",
  gold: "bg-[#7e4e16] text-white border-[#7e4e16]",
  red: "bg-[#a12a2a] text-white border-[#a12a2a]",
  green: "bg-[#17603d] text-white border-[#17603d]",
  grey: "bg-[#6b6b72] text-white border-[#6b6b72]",
};

function matches(row: ClientRow, filter: FilterId): boolean {
  if (filter === "all") return true;
  if (filter === "flagged") return row.signalCategory !== null;
  if (filter === "quiet") return row.signalCategory === null;
  return row.signalCategory === filter;
}

function initials(name: string): string {
  const parts = name.split(" ");
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function hrefFor(filter: FilterId, q: string): string {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("filter", filter);
  if (q) params.set("q", q);
  const s = params.toString();
  return s ? `/clients?${s}` : "/clients";
}

function SignalPill({ row }: { row: ClientRow }) {
  if (!row.signalCategory) return <span className="text-[13px] text-[#8a8a91]">Quiet</span>;
  const risk = row.signalCategory === "risk";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-medium whitespace-nowrap",
        risk ? "bg-[#a12a2a] text-white" : "bg-[#e6f2ea] text-[#17603d]",
      )}
    >
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", risk ? "bg-white" : "bg-[#17603d]")} />
      {row.topSignal}
    </span>
  );
}

/** Credit card limit used (card_utilisation_pct, 0 to 100): a thin bar and the percentage. */
function CardUse({ pct }: { pct: number | null }) {
  if (pct === null) return <span className="text-[13px] text-[#8a8a91]">No card</span>;
  const high = pct >= 80;
  return (
    <span className="flex items-center justify-end gap-2.5">
      <span aria-hidden="true" className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-[#e4e4e8] sm:block">
        <span
          style={{ width: `${Math.min(pct, 100)}%` }}
          className={cn("block h-full rounded-full", high ? "bg-[#a12a2a]" : "bg-[#0b0b0c]")}
        />
      </span>
      <span className={cn("num w-10 text-right text-[14px]", high ? "font-semibold text-[#a12a2a]" : "text-[#0b0b0c]")}>
        {formatPercent(pct)}
      </span>
    </span>
  );
}

export function ClientsBrowser({
  book,
  initialFilter,
  initialQuery,
  highlightId: initialHighlight,
}: {
  book: ClientRow[];
  initialFilter: FilterId;
  initialQuery: string;
  highlightId?: string;
}) {
  const [filter, setFilter] = useState<FilterId>(initialFilter);
  const [query, setQuery] = useState(initialQuery);
  const [highlightId, setHighlightId] = useState(initialHighlight);

  const q = query.trim();
  const searched = q ? book.filter((r) => r.clientName.toLowerCase().includes(q.toLowerCase())) : book;
  const rows = searched.filter((r) => matches(r, filter));

  // Same history entry, new URL: Back still leaves Clients in one step.
  function show(nextFilter: FilterId, nextQuery: string) {
    setFilter(nextFilter);
    setQuery(nextQuery);
    setHighlightId(undefined);
    window.history.replaceState(null, "", hrefFor(nextFilter, nextQuery.trim()));
  }

  function pick(e: MouseEvent<HTMLAnchorElement>, id: FilterId) {
    // Let ctrl/cmd-click and middle-click open a new tab as usual.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    show(id, query);
  }

  return (
    <>
      <div className="intro-in rise flex flex-col gap-4 px-1 sm:gap-3 md:flex-row md:items-center md:justify-between" style={delay(60)}>
        <nav aria-label="Filter clients" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-3 sm:pb-1 md:pb-0">
          {FILTERS.map((f) => {
            const count = searched.filter((r) => matches(r, f.id)).length;
            const active = f.id === filter;
            return (
              <Link
                key={f.id}
                href={hrefFor(f.id, q)}
                onClick={(e) => pick(e, f.id)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[14px] font-medium transition-colors duration-200 outline-none focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30",
                  active ? ACTIVE[f.tone] : "border-[#0b0b0c]/15 bg-white text-[#0b0b0c] hover:border-[#0b0b0c]/40",
                )}
              >
                {f.label}
                <span className={cn("num text-[13px]", active ? "text-white/80" : "text-[#6b6b72]")}>{count}</span>
              </Link>
            );
          })}
        </nav>

        <form action="/clients" role="search" className="w-full md:max-w-[18rem]" onSubmit={(e) => e.preventDefault()}>
          {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
          <label className="flex h-10 items-center gap-2.5 rounded-full border border-[#0b0b0c]/15 bg-white px-4 text-[#6b6b72] focus-within:ring-3 focus-within:ring-[#0b0b0c]/20">
            <Search aria-hidden="true" className="size-[17px] shrink-0" />
            <span className="sr-only">Search by name</span>
            <input
              name="q"
              type="search"
              value={query}
              onChange={(e) => show(filter, e.target.value)}
              placeholder="Search by name"
              className="w-full bg-transparent text-[15px] text-[#0b0b0c] outline-none placeholder:text-[#8a8a91]"
            />
          </label>
        </form>
      </div>

      <section
        className={cn("intro-in rise flex min-h-[20rem] flex-1 flex-col overflow-hidden rounded-[24px] border border-[#0b0b0c] max-sm:h-[68dvh] max-sm:flex-none", GLOSS_CARD)}
        style={delay(120)}
      >
        {rows.length === 0 ? (
          <div className="grid flex-1 place-items-center p-8 text-center text-[15px] text-[#6b6b72]">
            <p>
              No clients match{q ? <> &ldquo;{q}&rdquo;</> : null} in this view.{" "}
              <Link
                href="/clients"
                onClick={(e) => {
                  e.preventDefault();
                  show("all", "");
                }}
                className="font-medium text-[#0b0b0c] underline underline-offset-4">
                Show all clients
              </Link>
            </p>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            {/* Phones: a fixed layout, so the Current account column stays inside the card (holdings lines may wrap). */}
            <table className="w-full table-fixed border-collapse text-left sm:table-auto md:table-fixed">
              <caption className="sr-only">
                {rows.length} {rows.length === 1 ? "client" : "clients"}
              </caption>
              <thead className="sticky top-0 z-10 bg-[#f8f8fa]/95 backdrop-blur">
                <tr className="text-[13.5px] font-semibold text-[#6b6b72]">
                  <th scope="col" className="w-[54%] py-3 pr-3 pl-5 font-semibold sm:w-auto sm:pl-6 md:w-[26%]">Client</th>
                  <th scope="col" className="hidden px-3 py-3 font-semibold md:table-cell md:w-[14%]">Segment</th>
                  <th scope="col" className="hidden px-3 py-3 text-center font-semibold sm:table-cell md:w-[20%]">Signal</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold md:w-[18%]">Current account</th>
                  <th scope="col" className="hidden py-3 pr-5 pl-3 text-right font-semibold sm:table-cell sm:pr-6 md:w-[22%]">Credit card used</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const risk = r.signalCategory === "risk";
                  return (
                    <tr
                      key={r.clientId}
                      id={r.clientId}
                      aria-current={r.clientId === highlightId ? "true" : undefined}
                      className={cn(
                        "scroll-mt-14 border-t border-[#0b0b0c]/8 hover:bg-white/70",
                        r.clientId === highlightId && "bg-[#f6ecd9] hover:bg-[#f6ecd9]",
                      )}
                    >
                      <th scope="row" className="py-2.5 pr-3 pl-5 font-normal sm:pl-6">
                        <span className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "grid size-9 shrink-0 place-items-center rounded-full text-[12.5px] font-semibold",
                              r.signalCategory === null
                                ? "bg-[#ececef] text-[#3a3a3f]"
                                : risk
                                  ? "bg-[#a12a2a] text-white"
                                  : "bg-[#e6f2ea] text-[#17603d]",
                            )}
                          >
                            {initials(r.clientName)}
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="truncate text-[15px] font-medium text-[#0b0b0c]">{r.clientName}</span>
                            <span className="text-[12.5px] text-[#6b6b72]">
                              {/* On phones the signal sits under the name; from sm it has its own column. */}
                              {r.signalCategory ? (
                                <span className={cn("font-medium sm:hidden", risk ? "text-[#a12a2a]" : "text-[#17603d]")}>
                                  {r.topSignal}
                                </span>
                              ) : (
                                <span className="sm:hidden">Quiet</span>
                              )}
                              <span className="hidden sm:inline">
                                Client since <span className="num">{r.clientSinceYear}</span>
                              </span>
                            </span>
                          </span>
                        </span>
                      </th>
                      <td className="hidden px-3 py-2.5 text-[14px] text-[#0b0b0c] md:table-cell">{r.segment}</td>
                      <td className="hidden px-3 py-2.5 text-center sm:table-cell">
                        <SignalPill row={r} />
                      </td>
                      <td className="px-3 py-2.5 text-right text-[14px] text-[#0b0b0c] sm:whitespace-nowrap">
                        {/* Current account is the money the signals use; TFSA and offshore are shown, not added in. */}
                        <span className="num block whitespace-nowrap">{formatRand(r.mainBalanceZar)}</span>
                        <OtherHoldings tfsaZar={r.tfsaBalanceZar} offshoreUsd={r.offshoreBalanceUsd} />
                      </td>
                      <td className="hidden py-2.5 pr-5 pl-3 sm:table-cell sm:pr-6">
                        <CardUse pct={r.creditLimitZar > 0 ? r.cardUtilisationPct : null} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
