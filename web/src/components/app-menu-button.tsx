"use client";

import { Menu } from "lucide-react";
import { useState } from "react";
import { AppBrand, AppNav } from "@/components/app-sidebar";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/** The hamburger on phones and tablets: opens the menu as a sheet from the left. */
export function AppMenuButton({ callsToday }: { callsToday: number }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label="Open the menu"
        className="grid size-11 place-items-center rounded-[14px] bg-white text-[#0b0b0c] shadow-[0_0_0_1px_rgba(11,11,12,0.08)] outline-none hover:bg-[#f4f4f5] focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30"
      >
        <Menu aria-hidden="true" className="size-5" />
      </SheetTrigger>
      <SheetContent side="left" className="w-[19rem] gap-0 bg-white px-5 pt-6 pb-5">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <AppBrand className="mb-9" />
        {/* Close the sheet when a link is chosen. */}
        <AppNav callsToday={callsToday} onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
