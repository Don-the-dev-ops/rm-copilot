import { existsSync } from "node:fs";
import path from "node:path";
import { Crown, Plane, ShieldAlert, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import type { SignalCategory, SignalKind } from "@/mock/data";

/**
 * The picture for a signal: `public/categories/<slug>.jpg` (or .png) when it
 * exists. Until the image is added, a placeholder in the signal's colour
 * with an icon stands in, so the card never shows a broken image.
 */
const ICONS: Record<SignalKind, LucideIcon> = {
  possible_fraud: ShieldAlert,
  idle_cash: Wallet,
  forex_growth: Plane,
  salary_increase: TrendingUp,
  upgrade_candidate: Crown,
};

function findImage(slug: string): string | null {
  for (const ext of ["jpg", "png", "webp"]) {
    if (existsSync(path.join(process.cwd(), "public", "categories", `${slug}.${ext}`))) return `/categories/${slug}.${ext}`;
  }
  return null;
}

export function SignalArt({
  kind,
  slug,
  category,
  sizes,
  className,
}: {
  kind: SignalKind;
  slug: string;
  category: SignalCategory;
  /**
   * How wide the browser should treat the picture when choosing a file. The
   * pictures are landscape (about 3:2) and get cropped to fill their box: in a
   * box taller than 3:2 this must be the box's height times 1.5, not its width,
   * or the browser picks a file that's too small and stretches it (blurry).
   */
  sizes: string;
  className?: string;
}) {
  const src = findImage(slug);
  const Icon = ICONS[kind];
  return (
    <div className={cn("relative overflow-hidden rounded-[18px]", className)}>
      {src ? (
        <Image src={src} alt="" fill sizes={sizes} quality={90} className="object-cover" />
      ) : (
        <div
          aria-hidden="true"
          className={cn(
            "grid size-full place-items-center text-white/90",
            category === "risk"
              ? "bg-[linear-gradient(160deg,#c03838_0%,#8f1419_55%,#5e0d11_100%)]"
              : "bg-[linear-gradient(160deg,#2c8558_0%,#17603d_55%,#0c3d26_100%)]",
          )}
        >
          <Icon className="size-14" strokeWidth={1.25} />
        </div>
      )}
    </div>
  );
}
