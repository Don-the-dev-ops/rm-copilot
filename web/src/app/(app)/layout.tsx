import { Search } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { AppMenuButton } from "@/components/app-menu-button";
import { AppBrand, AppNav } from "@/components/app-sidebar";
import { LoadingBook } from "@/components/loading-book";
import { RmAvatar } from "@/components/rm-avatar";
import { getTodaySummary } from "@/data";
import { getCurrentRelationshipManager } from "@/lib/current-rm";
import { shortName } from "@/lib/format";

/**
 * The frame around every working screen, after the reference dashboard: a
 * light grey canvas, the menu as a white panel on the left (from lg), and a
 * white top bar with search and the RM's profile. Below lg the menu hides
 * behind a hamburger in the top bar.
 *
 * Whose book is open comes from the Team screen (a cookie); see lib/current-rm.ts.
 */
async function Shell({ children }: { children: ReactNode }) {
  const rm = await getCurrentRelationshipManager();
  const summary = await getTodaySummary(rm.rmId);
  const callsToday = summary.riskCount + summary.opportunityCount;

  // From lg the frame is exactly the window's height: screens fit it, and long lists scroll inside their cards.
  return (
    <div className="flex min-h-dvh gap-4 bg-[#f1f1f3] p-3 sm:p-4 lg:h-dvh">
      <aside className="hidden h-full w-[17rem] shrink-0 flex-col rounded-[28px] bg-white px-5 pt-7 pb-5 lg:flex">
        <AppBrand className="mb-10 px-1" />
        <AppNav callsToday={callsToday} />
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 sm:gap-4">
        <header className="flex items-center gap-3 rounded-[24px] bg-white px-3 py-3 sm:px-5">
          {/* On phones the bar holds only the hamburger and the avatar: no logo or name. */}
          <div className="max-sm:mr-auto lg:hidden">
            <AppMenuButton callsToday={callsToday} />
          </div>

          {/* Search sends you to the client list (a scaffold until Clients is built). */}
          <form action="/clients" role="search" className="mr-auto hidden w-full max-w-[22rem] sm:block">
            <label className="flex h-11 items-center gap-2.5 rounded-full bg-[#f4f4f5] px-4 text-[#6b6b72] focus-within:ring-3 focus-within:ring-[#0b0b0c]/20">
              <Search aria-hidden="true" className="size-[18px] shrink-0" />
              <span className="sr-only">Search clients</span>
              <input
                name="q"
                type="search"
                placeholder="Search clients"
                className="w-full bg-transparent text-[15px] text-[#0b0b0c] outline-none placeholder:text-[#8a8a91]"
              />
            </label>
          </form>

          <div className="flex items-center gap-3">
            <RmAvatar rm={rm} size={44} className="size-10! sm:size-11!" />
            <span className="hidden flex-col sm:flex">
              <span className="text-[15px] font-semibold text-[#0b0b0c]">{shortName(rm.rmName)}</span>
              <span className="text-[13px] text-[#6b6b72]">
                {rm.branch} · <span className="num">{rm.clientCount}</span> clients
              </span>
            </span>
          </div>
        </header>

        {/* Cards sit straight on the grey canvas; each screen draws its own. */}
        <main id="main" className="flex min-h-0 flex-1 flex-col px-1 pt-3 pb-4 sm:px-2 sm:pt-5 lg:overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingBook />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
