"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

// True once the first stop has been shown in this visit.
let shownOnce = false;

/**
 * The headline of a tour stop. Each stop mounts a fresh heading, so when the
 * visitor presses Next stop we move keyboard focus here: screen readers then
 * read the new stop, and Tab continues from the top of it. On the very first
 * stop focus is left alone, as on any page load.
 */
export function TourHeading({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (shownOnce) ref.current?.focus({ preventScroll: true });
    shownOnce = true;
  }, []);

  return (
    <h1 ref={ref} tabIndex={-1} className={className} style={{ outline: "none", ...style }}>
      {children}
    </h1>
  );
}
