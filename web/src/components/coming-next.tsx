import type { ReactNode } from "react";

/**
 * Placeholder for a menu screen that isn't built yet: the title and one line
 * on what it will hold, so the menu never leads nowhere.
 */
export function ComingNext({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="px-1 pb-2">
        <h1 className="text-[34px] leading-tight font-semibold tracking-[-0.03em] text-[#0b0b0c] sm:text-[42px]">{title}</h1>
        <p className="mt-1 max-w-[56ch] text-[15px] text-[#6b6b72]">{children}</p>
      </div>
      <div className="grid min-h-[16rem] place-items-center rounded-[24px] border border-dashed border-[#0b0b0c]/15 bg-white/60 p-8 text-center text-[15px] text-[#6b6b72]">
        Coming next. This screen is built after the dashboard.
      </div>
    </div>
  );
}
