import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { Suspense, type CSSProperties } from "react";
import { GLOSS_CARD } from "@/components/gloss";
import { RmAvatar } from "@/components/rm-avatar";
import { getCurrentRelationshipManager } from "@/lib/current-rm";
import { plural, shortName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getRelationshipManagers, getTodaySummary } from "@/mock/data";
import { switchRelationshipManager } from "./actions";

export const metadata: Metadata = { title: { absolute: "Team | RM Copilot" } };

/**
 * Team: the bank's 13 relationship managers as a grid of glossy cards. Each
 * card is a button that opens that RM's book (a server action sets a cookie,
 * then goes to the dashboard). The open book has a black border and an
 * "Open now" tag; calls today are gold, as on the dashboard.
 *
 * From xl the grid is 5 x 3 and fills the window, so nothing scrolls.
 */
const delay = (ms: number) => ({ "--intro-delay": `${ms}ms`, "--intro-duration": "650ms" }) as CSSProperties;

async function TeamContent() {
  const [current, rms] = await Promise.all([getCurrentRelationshipManager(), getRelationshipManagers()]);
  const cards = await Promise.all(
    rms.map(async (rm) => {
      const s = await getTodaySummary(rm.rmId);
      return { rm, calls: s.riskCount + s.opportunityCount };
    }),
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 sm:gap-4">
      <div className="intro-in rise px-1" style={delay(0)}>
        <h1 className="text-[34px] leading-tight font-semibold tracking-[-0.03em] text-[#0b0b0c] sm:text-[38px]">Team</h1>
        <p className="mt-0.5 text-[15px] text-[#6b6b72]">
          <span className="num">{rms.length}</span> relationship managers at Iris Bank. Choose one to open their book.
        </p>
      </div>

      <ul className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5 xl:grid-rows-3">
        {cards.map(({ rm, calls }, i) => {
          const open = rm.rmId === current.rmId;
          return (
            <li key={rm.rmId} className="intro-in rise flex" style={delay(80 + i * 30)}>
              <form action={switchRelationshipManager} className="flex flex-1">
                <input type="hidden" name="rmId" value={rm.rmId} />
                <button
                  type="submit"
                  aria-current={open ? "true" : undefined}
                  className={cn(
                    "group flex flex-1 flex-col justify-between gap-4 rounded-[24px] border p-4 text-left outline-none transition-[border-color,transform] sm:p-5",
                    "focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30 focus-visible:ring-offset-2 active:scale-[0.985]",
                    GLOSS_CARD,
                    open ? "border-[#0b0b0c]" : "border-[#0b0b0c]/12 hover:border-[#0b0b0c]/45",
                  )}
                >
                  <span className="flex items-center gap-3.5">
                    <RmAvatar rm={rm} size={56} className={cn(open && "ring-2 ring-[#BF8336] ring-offset-2")} />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-[17px] font-semibold tracking-[-0.01em] text-[#0b0b0c]">{shortName(rm.rmName)}</span>
                      <span className="text-[13.5px] text-[#6b6b72]">
                        {rm.branch} · <span className="num">{rm.clientCount}</span> clients
                      </span>
                    </span>
                  </span>

                  <span className="flex items-center justify-between gap-3">
                    <span className="text-[13.5px] text-[#6b6b72]">
                      <span className={cn("num text-[20px] font-semibold", calls ? "text-gold" : "text-[#0b0b0c]")}>{calls}</span>{" "}
                      {plural(calls, "call", "calls")} today
                    </span>
                    {open ? (
                      <span className="rounded-full bg-[#0b0b0c] px-3 py-1.5 text-[12.5px] font-medium text-white">Open now</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#0b0b0c]/15 bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#0b0b0c] group-hover:border-[#0b0b0c]/40">
                        Open book
                        <ArrowRight aria-hidden="true" className="size-3.5" />
                      </span>
                    )}
                  </span>
                  <span className="sr-only">{open ? "This book is open" : `Open ${rm.rmName}'s book`}</span>
                </button>
              </form>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function TeamPage() {
  return (
    <Suspense fallback={null}>
      <TeamContent />
    </Suspense>
  );
}
