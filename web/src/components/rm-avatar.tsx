import Image from "next/image";
import { cn } from "@/lib/utils";
import type { RelationshipManager } from "@/mock/data";

/**
 * An RM's portrait in a circle, or their initials in gold on black until a
 * photo is added (set `photo` in mock/data.ts). Decorative: the name always
 * sits beside it.
 */
export function RmAvatar({ rm, size, className }: { rm: RelationshipManager; size: number; className?: string }) {
  if (rm.photo) {
    return (
      <Image
        src={rm.photo}
        alt=""
        width={size}
        height={size}
        sizes={`${size}px`}
        quality={90}
        className={cn("shrink-0 rounded-full object-cover", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  const parts = rm.rmName.split(" ");
  const initials = (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={cn("grid shrink-0 place-items-center rounded-full bg-[#0b0b0c] font-semibold text-[#d9a75a]", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {initials}
    </span>
  );
}
