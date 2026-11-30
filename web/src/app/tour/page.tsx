import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { GlideFromCentre } from "@/components/glide-from-centre";
import { PersonaPortrait } from "@/components/persona-portrait";
import { TourHeading } from "@/components/tour-heading";
import { BriefPreview, RmPreview, RulesPreview, TodayPreview } from "@/components/tour-previews";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  getClient,
  getFeaturedRelationshipManager,
  getRelationshipManagers,
  getSignalRules,
  getTodayCalls,
  getTodaySummary,
  type SignalKind,
} from "@/mock/data";

export const metadata: Metadata = { title: { absolute: "Guided tour | Iris Bank" } };

const STOP_COUNT = 4;

/** The calls the tour's Today preview shows, by signal: Refilwe, Johan and Lerato. */
const TOUR_TODAY_SIGNALS: SignalKind[] = ["possible_fraud", "forex_growth", "salary_increase"];

/**
 * When each part of a stop fades up (see `.intro-in` in globals.css). The
 * values are CSS variables set by class, so they can differ by screen width.
 *
 * QUICK: every stop on desktop, and stops without `opening` everywhere. A
 * short stagger.
 * OPENING: stops marked `opening` (1 to 3) below 1280px, in the manner of
 * the onboarding screen (times in ms):
 *   300   headline fades in at the centre of the screen; photo (if any) at 450
 *   1700  both glide up to their place (GLIDE, 1100)
 *   3800  sentence, top bar and footer: 1 s after the glide lands (2800)
 *   5300  preview unrolls, 1.5 s after the sentence; its rows settle in after it
 *   6000  the button, as the preview finishes
 * One easing throughout, about 1.1 s each. Done by about 7.1 s.
 * OPENING_LONG_READ (stop 2): the sentence sits 2.5 s; preview 6300, button 7000.
 * OPENING_BRIEF (stop 3): the brief's parts pop in one at a time after the
 * unroll (BRIEF_POPS); the button waits for the last, at 9000.
 */
const QUICK = {
  head: "[--intro-delay:80ms]",
  portrait: "",
  body: "[--intro-delay:200ms]",
  preview: "[--intro-delay:320ms]",
  actions: "[--intro-delay:440ms]",
};
const OPENING = {
  head: "[--intro-delay:80ms] max-xl:[--intro-delay:300ms] max-xl:[--intro-duration:1000ms]",
  portrait: "portrait-in [--intro-delay:450ms] [--intro-duration:1100ms]",
  body: "[--intro-delay:200ms] max-xl:[--intro-delay:3800ms] max-xl:[--intro-duration:1100ms]",
  preview: "[--intro-delay:320ms] max-xl:[--intro-delay:5300ms] max-xl:[--intro-duration:1200ms]",
  actions: "[--intro-delay:440ms] max-xl:[--intro-delay:6000ms] max-xl:[--intro-duration:1100ms]",
  chrome: "chrome-in max-xl:[--intro-delay:3800ms] max-xl:[--intro-duration:1100ms]",
};
/** OPENING with a longer read: the sentence sits 2.5 s (not 1.5 s) before the preview unrolls. */
const OPENING_LONG_READ = {
  ...OPENING,
  preview: "[--intro-delay:320ms] max-xl:[--intro-delay:6300ms] max-xl:[--intro-duration:1200ms]",
  actions: "[--intro-delay:440ms] max-xl:[--intro-delay:7000ms] max-xl:[--intro-duration:1100ms]",
};
/** OPENING for the brief: its parts pop in for about 3.7 s, so the button comes after them. */
const OPENING_BRIEF = {
  ...OPENING,
  actions: "[--intro-delay:440ms] max-xl:[--intro-delay:9000ms] max-xl:[--intro-duration:1100ms]",
};
type Timing = typeof OPENING;
const GLIDE = { delay: 1700, duration: 1100 };

type Stop = {
  /** Short lines in the display face, one per entry. Gold goes on one word only. */
  headline: ReactNode[];
  body: string;
  preview: ReactNode;
  /** A photo beside the headline, below 1280px. */
  portrait?: ReactNode;
  /**
   * Below 1280px: a slow opening sequence (OPENING or a variant), with the
   * headline gliding up and the preview unrolling. Left out: the quick stagger.
   */
  opening?: Timing;
  /** A headline line too wide for the full size: set smaller on phones and from xl. */
  compactHeadline?: boolean;
};

/** The stop number from `?stop=`, kept between 1 and STOP_COUNT. */
function parseStop(value: string | string[] | undefined): number {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(n) && n >= 1 && n <= STOP_COUNT ? n : 1;
}

async function getStop(n: number): Promise<Stop> {
  const rm = await getFeaturedRelationshipManager();
  const first = rm.name.split(" ")[0];

  if (n === 1) {
    const rms = await getRelationshipManagers();
    return {
      headline: ["Meet", <span key="g" className="text-gold">{first}</span>],
      body: `${first} serves ${rm.clientCount} clients by helping them manage their finances better, find the products that benefit them most, and stay protected with alerts when fraud appears.`,
      preview: <RmPreview managers={rms} featuredId={rm.id} />,
      portrait: <PersonaPortrait src="/tour/thandi-portrait.jpg" className="w-[160px] shrink-0 sm:w-[210px]" />,
      opening: OPENING,
    };
  }

  if (n === 2) {
    const [calls, summary] = await Promise.all([getTodayCalls(rm.id), getTodaySummary(rm.id)]);
    return {
      headline: [
        // The comma is pulled back over the metallic word's italic padding.
        <>Less <span className="text-red">digging</span><span className="-ml-[0.08em]">,</span></>,
        <>more <span className="text-gold">calling</span></>,
      ],
      body: `Before each call, ${first} reviews client statements by hand, and fraud only reaches her once another team flags it. That leaves little time to call. RM Copilot reviews every client overnight and uses rules to sort who needs a call today.`,
      // The tour shows three of the five calls: one risk and two opportunities.
      preview: (
        <TodayPreview
          calls={calls.filter((c) => TOUR_TODAY_SIGNALS.includes(c.signal!.kind))}
          summary={summary}
        />
      ),
      opening: OPENING_LONG_READ,
    };
  }

  if (n === 3) {
    const [top] = await getTodayCalls(rm.id);
    const client = (await getClient(top.id))!;
    const clientFirst = client.name.split(" ")[0];
    return {
      headline: ["One client,", <>one <span key="g" className="text-gold">brief</span></>],
      body: `${clientFirst} is first on the list. The AI read her accounts and wrote ${first} a brief: why to call, what to say and what to avoid.`,
      preview: <BriefPreview client={client} />,
      opening: OPENING_BRIEF,
    };
  }

  const rules = await getSignalRules();
  return {
    // "The logic behind" is too wide for a phone and the desktop column at full size.
    headline: ["The logic behind", <span key="g" className="text-gold">RM Copilot</span>],
    body: "RM Copilot checks every client against five rules to see what each one needs. The AI then writes the brief, and every brief is saved in an audit log.",
    preview: <RulesPreview rules={rules} />,
    opening: OPENING,
    compactHeadline: true,
  };
}

function TourStop({ n, stop }: { n: number; stop: Stop }) {
  const last = n === STOP_COUNT;
  const t = stop.opening ?? QUICK;

  return (
    // Keyed by stop so each one mounts fresh and its reveal plays again.
    <div
      key={n}
      className="grid w-full gap-8 [grid-template-areas:'text'_'preview'_'actions'] xl:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] xl:items-center xl:gap-x-16 xl:gap-y-10 xl:[grid-template-areas:'text_preview'_'actions_preview']"
    >
      <div className="flex flex-col gap-5 [grid-area:text] xl:gap-7 xl:self-end">
        {/* Below 1280px the stop number sits in the top bar instead. */}
        <p className="intro-in num hidden text-[13px] text-[#4a4a50] [--intro-delay:0ms] xl:block">
          Stop {n} of {STOP_COUNT}
        </p>
        {/* On the opening stop (below 1280px) the headline and photo start at the
            centre of the screen and glide up; the children do the fading. */}
        <GlideFromCentre
          enabled={!!stop.opening}
          media="(width < 80rem)"
          delay={GLIDE.delay}
          duration={GLIDE.duration}
          className="flex items-center justify-between gap-4"
        >
          <div className={cn("intro-in", t.head)}>
            <TourHeading
              className={cn(
                "font-display font-extrabold tracking-[-0.02em] italic [font-stretch:112%] text-[#0b0b0c] sm:text-[60px]",
                stop.compactHeadline
                  ? "text-[34px] xl:text-[clamp(48px,3.9vw,56px)]"
                  : "text-[40px] xl:text-[clamp(60px,4.8vw,88px)]",
                // After the sizes: cn() drops a line height that comes before a font size.
                "leading-[0.98]",
              )}
            >
              {stop.headline.map((line, i) => (
                <span key={i} className="block whitespace-nowrap">
                  {line}
                </span>
              ))}
            </TourHeading>
          </div>
          {stop.portrait && <div className={cn("xl:hidden", t.portrait)}>{stop.portrait}</div>}
        </GlideFromCentre>
        <p className={cn("intro-in rise max-w-[44ch] text-[18px] leading-relaxed text-[#4a4a50] sm:text-[19px]", t.body)}>
          {stop.body}
        </p>
      </div>

      {/* Opening stops unroll like a scroll below 1280px; the others fade up. */}
      <div className={cn(stop.opening ? "unroll-in" : "intro-in rise", "[grid-area:preview]", t.preview)}>{stop.preview}</div>

      <div className={cn("intro-in rise flex flex-wrap items-center gap-x-8 gap-y-4 [grid-area:actions] xl:self-start", t.actions)}>
        {/* The last stop leads back to the start for now; point it at Today once that screen exists. */}
        <Link
          href={last ? "/start" : `/tour?stop=${n + 1}`}
          className={cn(buttonVariants({ variant: "gloss", size: "pill" }), "w-full max-w-[18rem]")}
        >
          <span className="relative">{last ? "Finish the tour" : "Next stop"}</span>
        </Link>
        {n > 1 && (
          <Link
            href={`/tour?stop=${n - 1}`}
            className="rounded-sm py-2 text-[15px] text-[#4a4a50] underline decoration-[#4a4a50]/40 underline-offset-4 hover:text-black hover:decoration-black"
          >
            Previous stop
          </Link>
        )}
      </div>
    </div>
  );
}

/** Four bars, one per stop, filled up to the current one. Below 1280px the stop number sits beside them. */
function Progress({ n }: { n: number }) {
  return (
    <span className="flex items-center gap-3">
      <span className="num text-[13px] text-[#4a4a50] xl:hidden">
        Stop {n} of {STOP_COUNT}
      </span>
      <span aria-hidden="true" className="flex gap-1.5">
        {Array.from({ length: STOP_COUNT }, (_, i) => (
          <span
            key={i}
            className={cn("block h-[3px] w-7 rounded-full transition-colors duration-500", i < n ? "bg-[#0b0b0c]" : "bg-[#e4e4e7]")}
          />
        ))}
      </span>
    </span>
  );
}

async function Tour({ searchParams }: { searchParams: PageProps<"/tour">["searchParams"] }) {
  const n = parseStop((await searchParams).stop);
  const stop = await getStop(n);
  // On opening stops below 1280px, the top bar and footer come in with the sentence.
  const chrome = stop.opening ? OPENING.chrome : "";

  return (
    <>
      <div className={cn("flex items-center justify-between gap-6 px-6 pt-5 sm:px-10 lg:px-[7vw] lg:pt-8", chrome)}>
        {/* Below 1280px: a small red gloss tile with an exit icon (a label would
            wrap on narrow phones). The gloss is the Next stop pill's, in red: a
            hard midline and a white sheen on the top half. From xl: the quiet
            underlined link. */}
        <Link
          href="/start"
          aria-label="Leave the tour"
          title="Leave the tour"
          className="relative grid size-9 place-items-center overflow-hidden rounded-[11px] bg-[linear-gradient(180deg,#e2464c_0%,#b8222a_48%,#93141b_52%,#ab1b22_100%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.4),inset_0_-1px_0_rgba(255,255,255,0.1),0_5px_12px_-5px_rgba(147,20,27,0.7)] before:pointer-events-none before:absolute before:inset-x-[3px] before:top-[2px] before:h-[45%] before:rounded-[8px] before:bg-[linear-gradient(180deg,rgba(255,255,255,0.4),rgba(255,255,255,0.05))] before:content-[''] hover:brightness-110 xl:hidden"
        >
          {/* LogOut mirrored, so the arrow leaves the door to the left. */}
          <LogOut aria-hidden="true" className="relative size-[18px] -scale-x-100 stroke-[2.25]" />
        </Link>
        <Link
          href="/start"
          className="hidden rounded-sm py-2 text-[13px] text-[#4a4a50] underline decoration-[#4a4a50]/40 underline-offset-4 hover:text-black hover:decoration-black xl:block"
        >
          Leave the tour
        </Link>
        <Progress n={n} />
      </div>

      <div className="flex w-full flex-1 items-start px-6 pt-8 pb-12 sm:px-10 sm:pt-12 lg:pb-16 xl:items-center xl:py-16 xl:pr-[6vw] xl:pl-[7vw]">
        <div className="mx-auto w-full max-w-[46rem] xl:max-w-none">
          <TourStop n={n} stop={stop} />
        </div>
      </div>

      <p className={cn("px-6 pb-6 text-[13px] text-[#4a4a50] sm:px-10 lg:px-[7vw]", chrome)}>
        The clients, bankers and money here are synthetic.
      </p>
    </>
  );
}

export default function TourPage({ searchParams }: PageProps<"/tour">) {
  return (
    <main id="main" className="relative flex min-h-dvh flex-col bg-white">
      <Suspense fallback={null}>
        <Tour searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
