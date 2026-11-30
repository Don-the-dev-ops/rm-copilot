"use client";

import { History, LayoutDashboard, LogOut, Shapes, Users, UsersRound, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon; badge?: number };

/** The logo and product name, at the top of the menu and in the phone top bar. */
export function AppBrand({ className }: { className?: string }) {
  return (
    <Link href="/dashboard" className={cn("flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30", className)}>
      {/* The gold arrow mark, turned to point up; the name beside it is the link text, so the image is decorative. */}
      <Image src="/rm-copilot-mark.jpg" alt="" width={36} height={36} className="size-9 -rotate-90 object-contain" />
      <span className="text-[19px] font-semibold tracking-[-0.02em] text-[#0b0b0c]">RM Copilot</span>
    </Link>
  );
}

/**
 * The app's menu: the left panel from lg, and the content of the slide-in
 * sheet on phones. The page you are on is black with a gold bar beside it;
 * the others are grey.
 */
export function AppNav({ callsToday, onNavigate }: { callsToday: number; onNavigate?: () => void }) {
  const pathname = usePathname();
  const menu: NavItem[] = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, badge: callsToday },
    { href: "/clients", label: "Clients", icon: Users },
    { href: "/categories", label: "Categories", icon: Shapes },
    { href: "/briefs", label: "Historical briefs", icon: History },
    { href: "/team", label: "Team", icon: UsersRound },
  ];

  return (
    <nav aria-label="Main" className="flex flex-1 flex-col">
      <p className="px-3 text-[12px] font-medium tracking-[0.08em] text-[#8a8a91] uppercase">Menu</p>
      <ul className="mt-3 flex flex-col gap-1">
        {menu.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="relative">
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 bottom-1.5 -left-5 w-[4px] rounded-r-full bg-[linear-gradient(172deg,#8c5a1c_0%,#bf8336_34%,#7e4e16_58%,#b47a30_80%,#8c5a1c_100%)]"
                />
              )}
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-[16px] outline-none transition-colors",
                  "focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30",
                  active ? "font-semibold text-[#0b0b0c]" : "text-[#6b6b72] hover:bg-[#f4f4f5] hover:text-[#0b0b0c]",
                )}
              >
                <item.icon aria-hidden="true" className={cn("size-[20px] stroke-[1.75]", active && "stroke-[2.25]")} />
                <span className="flex-1">{item.label}</span>
                {item.badge ? (
                  <span className="num rounded-[6px] bg-[#0b0b0c] px-1.5 py-0.5 text-[11px] font-semibold text-white">
                    {item.badge}
                    <span className="sr-only"> calls today</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="mt-9 px-3 text-[12px] font-medium tracking-[0.08em] text-[#8a8a91] uppercase">General</p>
      <ul className="mt-3 flex flex-col gap-1">
        <li>
          <Link
            href="/start"
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-[16px] text-[#6b6b72] outline-none transition-colors hover:bg-[#f4f4f5] hover:text-[#0b0b0c] focus-visible:ring-3 focus-visible:ring-[#0b0b0c]/30"
          >
            <LogOut aria-hidden="true" className="size-[20px] -scale-x-100 stroke-[1.75]" />
            Back to start
          </Link>
        </li>
      </ul>

      {/* The bottom card: where the reference had an app download, the synthetic-data notice. */}
      <div className="relative mt-auto overflow-hidden rounded-[20px] bg-[linear-gradient(180deg,#2a2a2e_0%,#0b0b0c_55%)] p-5 text-white">
        <span
          aria-hidden="true"
          className="absolute -top-10 -right-10 size-36 rounded-full border border-white/10 shadow-[0_0_0_18px_rgba(255,255,255,0.03),0_0_0_36px_rgba(255,255,255,0.02)]"
        />
        <p className="relative text-[17px] leading-snug font-semibold">Synthetic bank</p>
        <p className="relative mt-1 text-[13px] leading-snug text-white/70">
          Every client, banker and rand here is made up.
        </p>
      </div>
    </nav>
  );
}
