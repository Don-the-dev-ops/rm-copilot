import { ArrowUpRight, Target, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { GLOSS_CARD } from "@/components/gloss";
import { buttonVariants } from "@/components/ui/button";
import { SignalArt } from "@/components/signal-art";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getCategories, type Category, type SignalKind } from "@/mock/data";
import { getCurrentRelationshipManager } from "@/lib/current-rm";

export const metadata: Metadata = { title: { absolute: "Categories | RM Copilot" } };

/**
 * Categories: possible fraud as a tall glossy card, then the four opportunities
 * as onboarding-style cards, each with its picture and today's count. A card
 * opens that signal's clients (/categories/<slug>).
 */
const delay = (ms: number) => ({ "--intro-delay": `${ms}ms`, "--intro-duration": "650ms" }) as CSSProperties;

/** A few words on what each opportunity means, under its title. */
const SUBTITLES: Partial<Record<SignalKind, string>> = {
  idle_cash: "Money sitting still",
  forex_growth: "Travelling more often",
  salary_increase: "Earning more than before",
  upgrade_candidate: "Ready for Signature",
};

/**
 * An opportunity, after the onboarding choice card: a white card with deep
 * rounded corners, an inset photo, a bold title, a grey subtitle, a row of
 * small facts and a glass pill at the foot. The whole card is one link; the
 * pill is drawn inside it, not a second button.
 */
function OpportunityCard({ c, style }: { c: Category; style?: CSSProperties }) {
  const n = c.clients.length;
  return (
    <li className="intro-in rise flex min-h-0" style={style}>
      <Link
        href={`/categories/${c.slug}`}
        className={cn(
          "group/card flex w-full flex-col rounded-[28px] bg-white p-2.5 text-left outline-none",
          "shadow-[0_0_0_1px_rgba(11,11,12,0.06),0_24px_48px_-28px_rgba(11,11,12,0.35)] transition-shadow duration-300",
          "hover:shadow-[0_0_0_1px_rgba(11,11,12,0.1),0_28px_56px_-26px_rgba(11,11,12,0.45)]",
          "focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/40 focus-visible:ring-offset-4",
        )}
      >
        <SignalArt
          kind={c.kind}
          slug={c.slug}
          category={c.category}
          sizes="(min-width: 1280px) 30vw, (min-width: 640px) 50vw, 100vw"
          className="aspect-[16/10] w-full shrink-0 rounded-[20px] xl:aspect-auto xl:min-h-[4rem] xl:flex-1"
        />
        <span className="flex flex-col px-2.5 pt-3 pb-1">
          <span className="text-[21px] leading-tight font-semibold tracking-[-0.02em] text-[#0b0b0c]">{c.label}</span>
          <span className="mt-0.5 text-[14px] text-[#6b6b72]">{SUBTITLES[c.kind]}</span>
          <span className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-[14px] text-[#0b0b0c]">
            <span className="inline-flex items-center gap-1.5">
              <Users aria-hidden="true" className="size-[17px] stroke-[1.75] text-[#6b6b72]" />
              <span>
                <b className="num font-semibold">{n}</b> {plural(n, "client", "clients")} today
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Target aria-hidden="true" className="size-[17px] stroke-[1.75] text-[#6b6b72]" />
              <span>
                <b className="num font-semibold">{c.result}</b> accurate
              </span>
            </span>
          </span>
          <span className={cn("mt-3", buttonVariants({ variant: "glass", size: "pill" }), "h-11 w-full text-[15px]")}>
            <span className="relative">See clients</span>
          </span>
        </span>
      </Link>
    </li>
  );
}

async function CategoriesContent() {
  const rm = await getCurrentRelationshipManager();
  const categories = await getCategories(rm.rmId);
  const firstName = rm.rmName.split(" ")[0];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 sm:gap-4">
      {/* Pulled up into the shell's top padding, so the cards below get the height. */}
      <div className="intro-in rise -mt-2 px-1 sm:-mt-4" style={delay(0)}>
        <h1 className="text-[34px] leading-none font-semibold tracking-[-0.03em] text-[#0b0b0c] sm:text-[38px]">Categories</h1>
        <p className="mt-1.5 text-[15px] text-[#6b6b72]">
          The five signals RM Copilot looks for in {firstName}&apos;s book. Open one to see its clients.
        </p>
      </div>

      {/*
        From xl: three columns filling the window. Possible fraud is the tall
        card in the first column (both rows); the four opportunities sit 2 by 2
        beside it in the onboarding card style (photo, title, facts, glass pill).
        Below xl: fraud full width on top, then the four in two columns.
      */}
      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:min-h-0 xl:flex-1 xl:grid-cols-3 xl:grid-rows-2">
        {categories.map((c, i) => {
          if (c.category !== "risk") return <OpportunityCard key={c.kind} c={c} style={delay(80 + i * 50)} />;
          const n = c.clients.length;
          // Possible fraud: the tall glossy card, picture on top.
          return (
            <li key={c.kind} className="intro-in rise flex min-h-0 sm:col-span-2 xl:col-span-1 xl:row-span-2" style={delay(80 + i * 50)}>
              <Link
                href={`/categories/${c.slug}`}
                className={cn(
                  "group/cat flex w-full flex-col gap-1 rounded-[24px] border border-[#0b0b0c] p-3 outline-none focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30 focus-visible:ring-offset-2",
                  GLOSS_CARD,
                )}
              >
                <SignalArt
                  kind={c.kind}
                  slug={c.slug}
                  category={c.category}
                  sizes="(min-width: 1280px) 45vw, 100vw"
                  className="aspect-[3/2] w-full shrink-0 xl:aspect-auto xl:min-h-0 xl:flex-1"
                />
                <div className="flex min-w-0 flex-col px-2 pt-3 pb-2">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-[22px] font-semibold tracking-[-0.01em] text-[#0b0b0c]">{c.label}</h2>
                    <span
                      aria-hidden="true"
                      className="grid size-9 shrink-0 place-items-center rounded-full bg-[#0b0b0c] text-white transition-transform duration-300 group-hover/cat:rotate-45"
                    >
                      <ArrowUpRight className="size-[18px]" />
                    </span>
                  </div>
                  <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    <span className="w-fit rounded-full bg-[#a12a2a] px-2.5 py-1 text-[12.5px] font-medium text-white">
                      <span className="num">{n}</span> {plural(n, "client", "clients")} today
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[14px] text-[#0b0b0c]">
                      <Target aria-hidden="true" className="size-[17px] stroke-[1.75] text-[#6b6b72]" />
                      <span>
                        <b className="num font-semibold">{c.result}</b> accurate
                      </span>
                    </span>
                  </span>
                  <p className="mt-3 text-[14.5px] leading-snug text-[#6b6b72]">{c.rule}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function CategoriesPage() {
  return (
    <Suspense fallback={null}>
      <CategoriesContent />
    </Suspense>
  );
}
