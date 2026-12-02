import type { Metadata } from "next";
import { Suspense, type CSSProperties } from "react";
import { getClientBook } from "@/data";
import { ClientsBrowser } from "./clients-browser";
import { FILTERS, type FilterId } from "./filters";
import { getCurrentRelationshipManager } from "@/lib/current-rm";

export const metadata: Metadata = { title: { absolute: "Clients | RM Copilot" } };

/**
 * Clients: the RM's whole book in one table (v_client_list), flagged clients
 * first by call rank. Filter pills across the top (all, flagged, fraud,
 * opportunities, quiet) and a search box, filtered in the browser by
 * ClientsBrowser so switching is instant; the URL still holds the view.
 *
 * Same look as the dashboard: a glossy white card with a black border, and
 * from lg it fills the window; the table scrolls inside the card.
 */
const delay = (ms: number) => ({ "--intro-delay": `${ms}ms`, "--intro-duration": "650ms" }) as CSSProperties;

type ClientsSearch = { filter?: string; q?: string; id?: string };

async function ClientsContent({ searchParams }: { searchParams: Promise<ClientsSearch> }) {
  const params = await searchParams;
  const rm = await getCurrentRelationshipManager();
  const book = await getClientBook(rm.rmId);
  const firstName = rm.rmName.split(" ")[0];

  const filter: FilterId = FILTERS.some((f) => f.id === params.filter) ? (params.filter as FilterId) : "all";
  const q = (params.q ?? "").trim();
  // ?id=CL-... (from a name link elsewhere) highlights that one client's row; ids are unique, names are not.
  const highlightId = /^CL-[0-9a-f]{10}$/.test(params.id ?? "") ? params.id : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 sm:gap-4">
      <div className="intro-in rise px-1" style={delay(0)}>
        <h1 className="text-[34px] leading-tight font-semibold tracking-[-0.03em] text-[#0b0b0c] sm:text-[38px]">Clients</h1>
        <p className="mt-0.5 text-[15px] text-[#6b6b72]">
          {firstName}&apos;s book of <span className="num">{book.length}</span> clients, flagged clients first.
        </p>
      </div>

      {/* Keyed by the URL's view: a real navigation here (the top bar's search) starts it afresh. */}
      <ClientsBrowser key={`${filter}|${q}|${highlightId ?? ""}`} book={book} initialFilter={filter} initialQuery={q} highlightId={highlightId} />
    </div>
  );
}

export default function ClientsPage({ searchParams }: { searchParams: Promise<ClientsSearch> }) {
  return (
    <Suspense fallback={null}>
      <ClientsContent searchParams={searchParams} />
    </Suspense>
  );
}
