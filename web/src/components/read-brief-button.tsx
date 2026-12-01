"use client";

import { FileText, RotateCw, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { formatSast } from "@/lib/format";
import { parseBrief } from "@/lib/parse-brief";
import { cn } from "@/lib/utils";
import type { Brief } from "@/mock/data";

/**
 * "Read brief": opens the client's brief in a panel from the right, so the
 * RM reads it without leaving the list.
 *
 * If the client already has a brief today it comes with the page. If not, the
 * panel offers "Generate brief": it POSTs to /api/briefs/[clientId] (the server
 * calls DeepSeek and logs the brief), shows a spinner, then the parsed brief.
 *
 * Laid out as prompt v7 asks the model to write it (split by lib/parse-brief.ts):
 * Headline, Why now, Suggested action, Watch out. If the model ignored the
 * layout, everything is in the headline and the panel says so.
 */
type GenerateState =
  | { status: "idle" }
  | { status: "writing" }
  | { status: "error"; message: string }
  | { status: "done"; brief: Brief };

/** "deepseek-flash, prompt v7, 07:42 SAST". */
export function briefStamp(brief: Brief): string {
  return `${brief.model}, prompt ${brief.promptVersion}, ${formatSast(brief.generatedAt, "time")} SAST`;
}

export function ReadBriefButton({
  clientId,
  clientName,
  signalLabel,
  risk,
  brief,
  generatedLabel,
  quiet = false,
}: {
  /** Needed to generate a brief when there is none yet. */
  clientId?: string;
  clientName: string;
  signalLabel: string;
  risk: boolean;
  /** No signal (a routine check-in): the label shows in grey, not green. */
  quiet?: boolean;
  /** Today's brief, or null to offer Generate brief. */
  brief: Brief | null;
  /** e.g. "Written 8 Oct 2026, 07:42 SAST by deepseek-flash, prompt v7". Defaults to the brief's stamp. */
  generatedLabel?: string;
}) {
  const [state, setState] = useState<GenerateState>({ status: "idle" });
  const shown = brief ?? (state.status === "done" ? state.brief : null);
  const label = shown ? (brief && generatedLabel ? generatedLabel : briefStamp(shown)) : "No brief yet today";

  async function generate() {
    if (!clientId) return;
    setState({ status: "writing" });
    try {
      const res = await fetch(`/api/briefs/${clientId}`, { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        briefText?: string;
        model?: string;
        promptVersion?: string;
        createdAtUtc?: string;
      };
      if (!res.ok || !body.ok || !body.briefText) {
        setState({ status: "error", message: body.error ?? "The brief could not be written just now." });
        return;
      }
      setState({
        status: "done",
        brief: parseBrief(body.briefText, {
          model: body.model ?? "",
          promptVersion: body.promptVersion ?? "",
          generatedAt: body.createdAtUtc ?? new Date().toISOString(),
        }),
      });
    } catch {
      setState({ status: "error", message: "No connection to the server. Check your network and try again." });
    }
  }

  return (
    <Sheet>
      <SheetTrigger
        className="inline-flex h-9 items-center gap-2 rounded-full bg-[#0b0b0c] px-4 text-[13.5px] font-medium whitespace-nowrap text-white outline-none hover:bg-[#2a2a2e] focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30 focus-visible:ring-offset-2"
      >
        <FileText aria-hidden="true" className="size-4" />
        Read brief
        <span className="sr-only">for {clientName}</span>
      </SheetTrigger>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto bg-white p-0 sm:max-w-[30rem]">
        <div className="border-b border-[#ececef] px-6 pt-6 pb-5">
          <span
            className={cn(
              "w-fit rounded-full px-2.5 py-1 text-[12.5px] font-medium",
              risk ? "bg-[#a12a2a] text-white" : quiet ? "bg-[#ececef] text-[#3a3a3f]" : "bg-[#e6f2ea] text-[#17603d]",
            )}
          >
            {signalLabel}
          </span>
          <SheetTitle className="mt-3 text-[24px] font-semibold tracking-[-0.02em] text-[#0b0b0c]">{clientName}</SheetTitle>
          <SheetDescription className="mt-1 text-[13px] text-[#6b6b72]">{label}</SheetDescription>
        </div>

        {shown ? (
          <BriefBody brief={shown} risk={risk} />
        ) : (
          <div className="flex flex-col items-start gap-4 px-6 py-6 text-[15px] leading-relaxed text-[#0b0b0c]" aria-live="polite">
            {state.status === "writing" ? (
              <p className="flex items-center gap-3 text-[#3a3a3f]">
                <Spinner className="size-5" />
                Writing the brief, about 10 seconds
              </p>
            ) : (
              <>
                <p className="text-[#3a3a3f]">
                  {state.status === "error"
                    ? state.message
                    : "No brief for this client today. The AI reads the client's numbers and writes one; it is saved, so later opens today reuse it."}
                </p>
                {clientId && (
                  <Button variant="gloss" className="h-11 gap-2 px-5" onClick={generate}>
                    {state.status === "error" ? (
                      <RotateCw aria-hidden="true" className="relative size-4" />
                    ) : (
                      <Sparkles aria-hidden="true" className="relative size-4" />
                    )}
                    <span className="relative">{state.status === "error" ? "Try again" : "Generate brief"}</span>
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** The four prompt v7 parts. */
function BriefBody({ brief, risk }: { brief: Brief; risk: boolean }) {
  // parseBrief puts the whole text in the headline when the labels are missing.
  const drifted = brief.whyNow.length === 0 && !brief.suggestedAction && !brief.watchOut;
  return (
        <div className="flex flex-col gap-6 px-6 py-6 text-[15px] leading-relaxed text-[#0b0b0c]">
          {drifted ? (
            <section>
              <h3 className="text-[13px] font-semibold text-[#6b6b72]">Brief, as written</h3>
              <p className="mt-1.5">{brief.headline}</p>
              <p className="mt-3 text-[13px] text-[#6b6b72]">
                The model did not use the Headline, Why now, Suggested action and Watch out layout, so the brief is shown as it came back.
              </p>
            </section>
          ) : (
            <>
              <section>
                <h3 className="text-[13px] font-semibold text-[#6b6b72]">Headline</h3>
                <p className="mt-1.5 text-[17px] leading-snug font-semibold tracking-[-0.01em]">{brief.headline}</p>
              </section>
              {brief.whyNow.length > 0 && (
                <section>
                  <h3 className="text-[13px] font-semibold text-[#6b6b72]">Why now</h3>
                  <ul className="mt-1.5 flex flex-col gap-2">
                    {brief.whyNow.map((point, i) => (
                      <li key={i} className="flex gap-3">
                        <span aria-hidden="true" className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-[#0b0b0c]" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {brief.suggestedAction && (
                <section>
                  <h3 className="text-[13px] font-semibold text-[#6b6b72]">Suggested action</h3>
                  <p className="mt-1.5">{brief.suggestedAction}</p>
                </section>
              )}
              {brief.watchOut && (
                <section className={cn("rounded-[16px] p-4", risk ? "bg-[#fbefed]" : "bg-[#f4f4f5]")}>
                  <h3 className={cn("text-[13px] font-semibold", risk ? "text-[#a12a2a]" : "text-[#6b6b72]")}>Watch out</h3>
                  <p className="mt-1.5">{brief.watchOut}</p>
                </section>
              )}
            </>
          )}
        </div>
  );
}
