import type { CSSProperties } from "react";
import { Spinner } from "@/components/ui/spinner";

/**
 * Shown while a working screen's first data load is on its way, instead of a blank page.
 * Usually that takes well under a second, so it fades in only after 0.8 s: fast loads
 * never see it. After a quiet spell the free-tier database takes about a minute to wake;
 * the second line says so.
 */
export function LoadingBook() {
  return (
    <div
      style={{ "--intro-delay": "800ms", "--intro-duration": "500ms" } as CSSProperties}
      className="intro-in flex min-h-dvh flex-col items-center justify-center gap-3 bg-[#f1f1f3] px-6 text-center"
    >
      <Spinner className="size-6 text-[#0b0b0c]" />
      <p className="text-[17px] font-semibold tracking-[-0.01em] text-[#0b0b0c]">Loading your book…</p>
      <p className="max-w-[26rem] text-[14px] text-[#6b6b72]">
        If nobody has used the demo for a while, the database is waking up. That can take about a minute.
      </p>
    </div>
  );
}
