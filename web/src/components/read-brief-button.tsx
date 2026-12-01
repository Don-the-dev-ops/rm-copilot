"use client";

import { FileText } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { Brief } from "@/mock/data";

/**
 * "Read brief": opens the client's brief in a panel from the right, so the
 * RM reads it without leaving the list. The brief comes from the server with
 * the page; nothing is fetched on click.
 *
 * Laid out as prompt v7 asks the model to write it (split by lib/parse-brief.ts):
 * Headline, Why now, Suggested action, Watch out. If the model ignored the
 * layout, everything is in the headline and the panel says so.
 */
export function ReadBriefButton({
  clientName,
  signalLabel,
  risk,
  brief,
  generatedLabel,
  quiet = false,
}: {
  clientName: string;
  signalLabel: string;
  risk: boolean;
  /** No signal (a routine check-in): the label shows in grey, not green. */
  quiet?: boolean;
  brief: Brief;
  /** e.g. "Written 8 Oct 2026, 07:42 SAST by deepseek-flash, prompt v7". */
  generatedLabel: string;
}) {
  // parseBrief puts the whole text in the headline when the labels are missing.
  const drifted = brief.whyNow.length === 0 && !brief.suggestedAction && !brief.watchOut;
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
          <SheetDescription className="mt-1 text-[13px] text-[#6b6b72]">{generatedLabel}</SheetDescription>
        </div>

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
      </SheetContent>
    </Sheet>
  );
}
