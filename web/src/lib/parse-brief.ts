/**
 * Splits a brief as the model writes it (prompt v7 layout, stored as
 * app.brief_log.brief_text) into its four parts:
 *
 *   Headline: one sentence.
 *   Why now: two or three bullets.
 *   Suggested action: one or two sentences.
 *   Watch out: one sentence.
 *
 * Models drift: labels in bold, bullets as "•" or "1.", sections out of order.
 * Those still parse. If there is no Headline label at all, the whole text goes
 * into `headline` so the RM still sees everything the model wrote.
 */
import type { Brief } from "@/mock/data";

/** What the log row adds to the text. */
export type BriefMeta = Pick<Brief, "model" | "promptVersion" | "generatedAt">;

type Section = "headline" | "whyNow" | "suggestedAction" | "watchOut";

const SECTION_BY_LABEL: Record<string, Section> = {
  "headline": "headline",
  "why now": "whyNow",
  "suggested action": "suggestedAction",
  "watch out": "watchOut",
};

// A label at the start of a line, allowing markdown around it: "**Why now:**", "## Watch out:".
const LABEL = /^[ \t>#*_]*(headline|why now|suggested action|watch out)[ \t*_]*:[ \t*_]*/gim;

const stripMarkdown = (s: string) => s.replace(/\*\*|__/g, "");
const oneLine = (s: string) => stripMarkdown(s).replace(/\s+/g, " ").trim();

/** Bullet lines -> items. A single unbulleted paragraph stays one item. */
function bullets(s: string): string[] {
  return s
    .split("\n")
    .map((line) => oneLine(line.replace(/^\s*(?:[-•*–]|\d+[.)])\s+/, "")))
    .filter(Boolean);
}

export function parseBrief(text: string, meta: BriefMeta): Brief {
  const clean = text.replace(/\r\n?/g, "\n").trim();

  // Where each label starts and where its text begins; first occurrence wins.
  const found: { section: Section; start: number; end: number }[] = [];
  for (const m of clean.matchAll(LABEL)) {
    const section = SECTION_BY_LABEL[m[1].toLowerCase()];
    if (found.some((f) => f.section === section)) continue;
    found.push({ section, start: m.index, end: m.index + m[0].length });
  }

  const body: Partial<Record<Section, string>> = {};
  found.forEach((f, i) => {
    body[f.section] = clean.slice(f.end, found[i + 1]?.start ?? clean.length).trim();
  });

  if (!body.headline) {
    return { headline: oneLine(clean), whyNow: [], suggestedAction: "", watchOut: "", ...meta };
  }
  return {
    headline: oneLine(body.headline),
    whyNow: bullets(body.whyNow ?? ""),
    suggestedAction: oneLine(body.suggestedAction ?? ""),
    watchOut: oneLine(body.watchOut ?? ""),
    ...meta,
  };
}
