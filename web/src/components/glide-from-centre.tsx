"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Holds its content at the centre of the screen, then glides it to its place:
 * the move the onboarding headline makes (see IntroHeadline), for any block.
 *
 * The page is laid out in its final shape from the start. On mount we measure
 * how far the block sits from the screen's centre and hold it offset by that
 * distance until `delay`, then let it glide home. Only on screens matching
 * `media`; never with reduced motion; without script it is simply in place.
 * Fade the content in with a child element, not this one, so the two
 * animations don't fight over `transform`.
 */
export function GlideFromCentre({
  children,
  className,
  delay,
  duration,
  media = "all",
  enabled = true,
}: {
  children: ReactNode;
  className?: string;
  delay: number;
  duration: number;
  media?: string;
  enabled?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    if (!window.matchMedia(media).matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = el.getBoundingClientRect();
    const dx = window.innerWidth / 2 - (box.left + box.width / 2);
    const dy = window.innerHeight / 2 - (box.top + box.height / 2);
    if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
    const glide = el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], {
      delay,
      duration,
      easing: "cubic-bezier(0.65, 0, 0.35, 1)",
      fill: "backwards",
    });
    return () => glide.cancel();
  }, [delay, duration, media, enabled]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
