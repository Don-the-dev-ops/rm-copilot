import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type CSSProperties } from "react";
import { GLOSS_CARD } from "@/components/gloss";
import { OtherHoldings } from "@/components/other-holdings";
import { ReadBriefButton } from "@/components/read-brief-button";
import { SignalArt } from "@/components/signal-art";
import { formatRand, formatSast, plural } from "@/lib/format";
import { getCurrentRelationshipManager } from "@/lib/current-rm";
import { signalKeyFigure, signalReason, type KeyFigure } from "@/lib/signal-text";
import { cn } from "@/lib/utils";
import { SIGNAL_LABELS, SIGNAL_ORDER, getCategory, getTodaysBriefs, signalSlug } from "@/data";

/**
 * One signal's clients (top signal only, by call rank): a table like Clients,
 * with the signal's key figure and reason built from view columns
 * (lib/signal-text.ts) and a Read brief button on every row.
 */
type Params = { signal: string };

// The five signals are fixed, so neither needs the database (nothing queries SQL at build time).
export async function generateStaticParams(): Promise<Params[]> {
  return SIGNAL_ORDER.map((kind) => ({ signal: signalSlug(kind) }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { signal } = await params;
  const kind = SIGNAL_ORDER.find((k) => signalSlug(k) === signal);
  return { title: { absolute: `${kind ? SIGNAL_LABELS[kind] : "Category"} | RM Copilot` } };
}

const delay = (ms: number) => ({ "--intro-delay": `${ms}ms`, "--intro-duration": "650ms" }) as CSSProperties;

function figureText(figure: KeyFigure | null): string {
  if (!figure) return "";
  return figure.kind === "amount" ? formatRand(figure.value) : `${figure.value} ${figure.unit}`;
}

function initials(name: string): string {
  const parts = name.split(" ");
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

async function CategoryContent({ params }: { params: Promise<Params> }) {
  const { signal } = await params;
  const rm = await getCurrentRelationshipManager();
  const [category, briefs] = await Promise.all([getCategory(rm.rmId, signal), getTodaysBriefs(rm.rmId)]);
  if (!category) notFound();
  const risk = category.category === "risk";
  const rows = category.clients.map((c) => ({ client: c, brief: briefs[c.clientId] ?? null }));
  const n = rows.length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 sm:gap-4">
      {/* Back link on its own line above the picture; the header sits a little lower and looser than before. */}
      <div className="intro-in rise flex flex-col gap-5 px-1 pt-2 pb-2 sm:pt-4" style={delay(0)}>
        <Link
          href="/categories"
          className="inline-flex h-9 w-fit items-center gap-1.5 rounded-full border border-[#0b0b0c]/15 bg-white px-3.5 text-[13.5px] font-medium text-[#0b0b0c] outline-none hover:border-[#0b0b0c]/40 focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Categories
        </Link>
        <div className="flex items-center gap-5 sm:gap-6">
          <SignalArt
            kind={category.kind}
            slug={category.slug}
            category={category.category}
            sizes="150px"
            className="size-20 shrink-0 rounded-[18px] sm:size-24"
          />
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="text-[30px] leading-tight font-semibold tracking-[-0.03em] text-[#0b0b0c] sm:text-[38px]">{category.label}</h1>
            <p className="text-[14px] text-[#6b6b72] sm:text-[15px]">
              <span className="num">{n}</span> {plural(n, "client", "clients")} today. {category.rule}
            </p>
          </div>
        </div>
      </div>

      <section
        className={cn("intro-in rise flex min-h-0 flex-col overflow-hidden rounded-[24px] border border-[#0b0b0c]", GLOSS_CARD)}
        style={delay(80)}
      >
        {n === 0 ? (
          <div className="grid min-h-[10rem] place-items-center p-8 text-center text-[15px] text-[#6b6b72]">
            No clients carry this signal today.
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <table className="w-full border-collapse text-left md:table-fixed">
              <caption className="sr-only">
                {category.label}: {n} {plural(n, "client", "clients")}
              </caption>
              <thead className="sticky top-0 z-10 bg-[#f8f8fa]/95 backdrop-blur">
                <tr className="text-[13.5px] text-[#6b6b72]">
                  <th scope="col" className="py-3 pr-3 pl-5 font-semibold sm:pl-6 md:w-[26%]">Client</th>
                  <th scope="col" className="hidden px-3 py-3 font-semibold md:table-cell md:w-[14%]">Segment</th>
                  <th scope="col" className="hidden px-3 py-3 font-semibold lg:table-cell md:w-[26%]">Why flagged</th>
                  <th scope="col" className="hidden px-3 py-3 text-right font-semibold sm:table-cell md:w-[16%]">Current account</th>
                  <th scope="col" className="py-3 pr-5 pl-3 text-right font-semibold sm:pr-6 md:w-[18%]">
                    <span className="sr-only">Brief</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ client: c, brief }) => {
                  return (
                    <tr key={c.clientId} className="border-t border-[#0b0b0c]/8 hover:bg-white/70">
                      <th scope="row" className="py-3 pr-3 pl-5 font-normal sm:pl-6">
                        <span className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "grid size-9 shrink-0 place-items-center rounded-full text-[12.5px] font-semibold",
                              risk ? "bg-[#a12a2a] text-white" : "bg-[#e6f2ea] text-[#17603d]",
                            )}
                          >
                            {initials(c.clientName)}
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="truncate text-[15px] font-medium text-[#0b0b0c]">{c.clientName}</span>
                            {/* Fraud rows: the amount is already in Why flagged, so it isn't repeated here. */}
                            {!risk && (
                              <span className="num text-[12.5px] font-medium text-[#17603d]">{figureText(signalKeyFigure(c))}</span>
                            )}
                          </span>
                        </span>
                      </th>
                      <td className="hidden px-3 py-3 text-[14px] text-[#0b0b0c] md:table-cell">{c.segment}</td>
                      <td className="hidden px-3 py-3 text-[13.5px] leading-snug text-[#3a3a3f] lg:table-cell">{signalReason(c)}</td>
                      <td className="num hidden px-3 py-3 text-right text-[14px] whitespace-nowrap text-[#0b0b0c] sm:table-cell">
                        <span className="block">{formatRand(c.mainBalanceZar)}</span>
                        <OtherHoldings tfsaZar={c.tfsaBalanceZar} offshoreUsd={c.offshoreBalanceUsd} />
                      </td>
                      <td className="py-3 pr-5 pl-3 text-right sm:pr-6">
                        <ReadBriefButton
                          clientId={c.clientId}
                          clientName={c.clientName}
                          signalLabel={c.topSignal}
                          risk={risk}
                          brief={brief}
                          generatedLabel={brief ? `Written ${formatSast(brief.generatedAt)} SAST by ${brief.model}, prompt ${brief.promptVersion}` : undefined}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function CategoryPage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense fallback={null}>
      <CategoryContent params={params} />
    </Suspense>
  );
}
