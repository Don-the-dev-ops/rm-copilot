import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * A persona photo in a circle frame: a white rim, a thin grey hairline round
 * it and a soft shadow. Decorative: the name beside it already says who she is.
 */
export function PersonaPortrait({ src, position = "50% 50%", className }: { src: string; position?: string; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative aspect-square overflow-hidden rounded-full bg-[#eef0f3]",
        "border-4 border-white shadow-[0_0_0_1px_#d4d6db,0_16px_32px_-14px_rgba(11,11,12,0.35)]",
        className,
      )}
    >
      <Image src={src} alt="" fill sizes="240px" style={{ objectPosition: position }} className="object-cover" />
    </div>
  );
}
