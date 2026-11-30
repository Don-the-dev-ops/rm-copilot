---
name: Iris Bank, welcome look
source: web/src/app/page.tsx, web/src/components/welcome-video.tsx, web/src/app/globals.css
status: set by the welcome screen (commit 442101d); later screens extend it
colors:
  page: "#FFFFFF"
  ink: "#0B0B0C"
  ink-soft: "#4A4A50"
  gold:
    gradient: "linear-gradient(172deg, #8C5A1C 0%, #BF8336 34%, #7E4E16 58%, #B47A30 80%, #8C5A1C 100%)"
    fallback: "#A8702B"
  bronze-edge:
    gradient: "#F3D29A to #C98A3E to #8F5A23 (top to bottom)"
  pill:
    gradient: "linear-gradient(180deg, #4A4A4F 0%, #1D1D20 48%, #050506 52%, #1A1A1C 100%)"
    text: "#FFFFFF"
typography:
  display:
    family: Archivo (Google, variable, wdth axis)
    style: italic
    weight: 800
    stretch: 112%
    tracking: -0.02em
    leading: 0.98
    sizes: { phone: 48px, tablet: 72px, desktop: "clamp(56px, 5.6vw, 96px)" }
  ui:
    family: IBM Plex Sans
    button: 16px / 500
    small: 13px / 400
radius:
  pill: 9999px
layout:
  desktop: "text panel left (52%), video panel right (58%), overlapping on a 26% slant"
  phone: "video panel top (60dvh), bottom edge slants from 84% to 100%; text below"
---

# Iris Bank: welcome look

This is the visual language the welcome screen set. It reads like a premium
metal card: white space, black type, one word in metallic gold, a glossy black
control, and the card itself in motion behind a slanted edge. Use it as the
starting point for the next screens and change it deliberately, not by drift.

## Colour

| Role | Value | Used for | Contrast on white |
| --- | --- | --- | --- |
| Page | `#FFFFFF` | Background of the text panel | n/a |
| Ink | `#0B0B0C` | "Welcome to", primary text | 19.6:1 |
| Ink soft | `#4A4A50` | Secondary links (Pause background video) | 8.9:1 |
| Gold | gradient, `.text-gold` | The brand name only ("Iris Bank") | lightest stop `#BF8336` 3.2:1 |
| Bronze edge | gradient | The 1.5px line on the slanted cut | decorative |
| Pill | black gloss gradient | Primary action (Get started) | white label above 15:1 |

- Gold appears **once per screen**, on the brand name or the single most
  important word. Never on body text: at 3.2:1 it only passes for large text
  (24px and up, or 19px bold).
- The gold for white backgrounds is deliberately deep. The pale gold
  (`#F8E4B4` to `#B57B3C`) only works on black; on white it drops to 1.3:1.
- No colour wash over the video. It plays at full strength.

## Typography

- **Display: Archivo, extra-bold italic, 112% width.** Headlines only, in the
  spirit of the embossed lettering on the card. Each line is set
  `whitespace-nowrap` and the size scales with the viewport so lines never break
  mid-phrase. The italic needs `padding-right: 0.08em` so the last letter is not
  clipped by the gradient fill.
- **UI: IBM Plex Sans.** Buttons 16px medium; small links 13px.
- Mixed case, not capitals. One headline per screen.

## Layout

```
Desktop                                   Phone
┌──────────────────────┬──────────────┐  ┌───────────────┐
│                     /               │  │  [ video ]    │
│  Welcome to        /   [ video ]    │  │_______________/│ ← slant
│  Iris Bank        /                 │  │ Welcome to    │
│  (Get started)   /                  │  │ Iris Bank     │
│                 /                   │  │ (Get started) │
│ Pause video    /                    │  │ Pause video   │
└──────────────────────────────────────┘  └───────────────┘
```

- Text left-aligned, vertically centred on desktop, anchored to the bottom on a
  phone. Left inset `7vw` on desktop, 24 to 40px on smaller screens.
- The **slanted divider** is the signature: `clip-path` on the video panel
  (`polygon(26% 0, 100% 0, 100% 100%, 0 100%)` on desktop,
  `polygon(0 0, 100% 0, 100% 84%, 0 100%)` on a phone), with a bronze SVG line
  drawn along the cut using `vector-effect: non-scaling-stroke`.
- Breakpoint for the split: `lg` (1024px).

## Components

**Primary pill (Get started).** shadcn `Button`, `h-14`, full width up to
`18rem`, `rounded-full`, black gloss gradient with a hard midline at 50%, a
white sheen on the top 45% (`::before`, 32% to 4% white), a 1px inner top
highlight and a soft drop shadow. The label sits in a `relative` span so the
sheen never covers it. One primary pill per screen.

**Video panel.** `<video muted loop playsInline preload="auto">` with WebM then
MP4 sources and a JPEG poster. Started from script, not `autoPlay`, so
reduced-motion visitors get the poster. `aria-hidden`: it is decoration.

**Pause control.** Required for any looping motion (WCAG 2.2.2). A real
`<button>` with `aria-pressed`, styled as a quiet underlined text link in ink
soft, bottom-left of the text panel. Its label follows the video's own
play/pause events.

## Onboarding (`/start`)

The screen after welcome. White, centred, and revealed in sequence.

- **Reveal** (ms from load): 0 blank; 400 headline fades in at the centre of
  the screen; 1900 it rises to its place (`IntroHeadline`, Web Animations,
  1100ms ease-in-out); 2500 subline; 4000 and 4150 the two cards; 4500 Back
  and the notice. Fades use `.intro-in` (globals.css): 900ms, rise 14px from a
  6px blur, delay from `--intro-delay`. Reduced motion: opacity only, no rise.
- **Headline + subline.** The display face holds a short headline only ("Say
  hello to / your Copilot", gold on "Copilot"). Longer copy goes in a Plex Sans
  subline ("Built for Relationship Managers. ..."), 18 to 19px, ink soft, max 44ch. Never set a sentence in the display
  face.
- **Choice cards** (`ChoiceCard`), after a travel-card reference: white, 32px
  radius, 12px inset photo with 24px radius (16:10), 26px semibold title, grey
  `#6B6B72` subtitle, a row of icon + fact (lucide, bold value), and a 52px
  pill at the foot. Soft shadow plus a 1px hairline. Two side by side from
  `sm`, stacked on a phone. The whole card is one link; the pill is drawn
  inside it. Guided tour gets the black gloss pill; Explore the clear `glass` pill
  (see-through, same midline and sheen, ink label).
- **Card photos** (Pexels, resized to 1200px): `tour-banker.jpg`, a banker reviewing
  papers with a client (pexels-rdne-7821680), framed on him with
  `imagePosition="40% 35%"`; `explore-coins.jpg`, a magnifying glass over a world
  map of coins (pexels-gabby-k-7412089).
- **Layout.** Below 1280px: one centred column (headline, subline, cards,
  notice). From `xl` (1280px): a split. Text column left (max 34rem,
  left-aligned, headline up to 96px, subline 20px, notice under it), cards
  right (up to 56rem, side by side), insets 7vw left and 6vw right. The
  headline fades in at the screen centre, then glides up and left into place.
- **Synthetic-data notice** under the cards (or under the subline from `xl`),
  13px ink soft. **Back** top-left.

The gloss pill lives in `button.tsx` as `variant="gloss"` with `size="pill"`;
links use `buttonVariants(...)` on a `<Link>` so they stay links.

## Guided tour (`/tour`)

Opened by the Guided tour card on `/start`. Four stops on one route, one at a
time, in the same white, black and gold look.

- **Stops** (`?stop=1` to `4`; anything else shows stop 1): Meet *Thandi* (the
  RM picker), Less **digging**, / more *calling* (Today; "digging" in
  metallic red, `.text-red`, the gold's twin, its comma pulled back 0.08em
  over the italic padding), One client, one *brief* (Refilwe
  Dlamini's brief), The logic behind / *RM Copilot* (the signal rules and
  scores; `compactHeadline`: 34px on phones so "The logic behind" fits).
  Copy and numbers come from `src/mock/data.ts` getters, so they stay true
  when the data changes.
- **Each stop**: "Stop n of 4" (13px), a two-line display headline with one
  gold word, a Plex Sans sentence (18 to 19px, ink soft, max 44ch), a preview,
  then the gloss pill (Next stop; Finish the tour on the last) and a quiet
  Previous stop link.
- **Previews** (`tour-previews.tsx`): pictures of a screen, not the screen.
  The choice card's shell (white, 32px radius, 12px inset, a 1px black
  outline at every width), an inner
  `#f6f6f7` panel with 24px radius, white rows with hairlines. Amounts
  tabular and right-aligned. Risk red (`text-risk`) only on Possible fraud.
  Nothing inside is a link. Stop 2's Today preview is simplified for the
  tour: three of the five calls (possible fraud, forex growth, salary
  increase; `TOUR_TODAY_SIGNALS`), amounts cut to thousands (R145k, R84k), a
  wider gap before the figure, and the footer "3 of 154 clients"
  (154 is the book size). The real Today screen keeps full
  figures. On stop 1 the demo's banker (Thandi) has a
  1.5px metallic gold border, the gradient of `.text-gold`, set as a
  border-box background: the one place gold appears twice on a screen,
  because it ties her row to the gold "Thandi" in the headline.
- **Navigation** is plain links (`/tour?stop=n`), so the browser's Back works,
  each stop can be linked to, and it works without script. The stop is keyed,
  so its `.intro-in` fade-up replays (delays 0, 80, 200, 320, 440 ms).
  `TourHeading` moves focus to the new headline on every stop after the first.
- **Layout.** Below 1280px: one column (text, preview, actions). From `xl`:
  the headline on **one line** across the top (every stop the same size,
  clamp(56px, 5vw, 104px); stop 1's photo clamp(112px, 8vw, 160px) beside it),
  then the sentence (clamp(19px, 1.3vw, 24px)) and actions left
  (clamp(26rem, 30vw, 38rem)) and the preview right, their tops aligned, 6vw
  apart. Top bar, content and footer share one frame: 5vw side padding, max
  120rem, so wide screens are filled rather than left with empty sides. The
  preview scales as a whole with CSS `zoom`: 1.08 from xl, 1.18 from 2xl,
  1.3 from 1800px. From 1800px the pill is 64px tall with 17px text. Top bar: Leave the tour
  (to `/start`) left, four progress bars right. Synthetic-data notice at the
  foot.
- **Top bar, at every width:** the stop number sits beside the progress
  bars. Below 1280px the content starts at the top rather than centred.
  Leave the tour is a 36px red gloss tile (11px radius; the gloss
  pill's midline and top sheen, in red, `#e2464c` to `#93141b`) with an 18px
  white exit icon (lucide `LogOut`, mirrored) and `aria-label`; a text label
  wrapped on narrow phones. Desktop uses the same tile (since the
  `desktop-cleanup` branch; it was a quiet underlined link before).
- **Opening sequence (all four stops, `opening: OPENING` or a variant), at every width.** Thandi's photo (`public/tour/thandi-portrait.jpg`, a square
  crop of pexels-mizunokozuki-12903012, 600px) sits beside "Meet Thandi" in a circle
  frame (`PersonaPortrait`: 160px, 210px from `sm`; 4px white rim, grey
  hairline, soft shadow). From xl it is 112px, 32px right of the one-line headline. Opening sequence, in the manner of onboarding
  (ms): 300 headline fades in at the centre of the screen, 450 photo grows
  in from 92% (`.portrait-in`); 1700 both glide up to their place
  (`GlideFromCentre`, 1100, the onboarding glide's easing); 3800 sentence,
  top bar and footer (1s after the glide lands at 2800); 5300 (1.5s after
  the sentence, never together)
  preview unrolls like a scroll (`.unroll-in`: top
  strip, then it opens downward, its rows settling in 150ms apart); 6000
  button. One ease-out curve, about 1.1s each; done by
  about 7.1s. Blur only on the headline (`.rise` fades without it), since
  blurring large blocks drops frames on phones. Desktop plays the same
  sequence; the headline glides from the screen centre to the left column. Stop 2 uses the same sequence with a longer read (`OPENING_LONG_READ`:
  the sentence sits 2.5s, preview 6300, button 7000; no photo; its three rows settle in
  150ms apart). Stop 3 (`OPENING_BRIEF`): 1.5s read, then once the brief
  unrolls its parts pop in one at a time, 600ms apart (`.pop`, offsets in
  `BRIEF_POPS`, ms after the unroll starts): Why call with its paragraph 400,
  the "What to talk about" label 1000, talking points 1300 / 1900 / 2500,
  "Written by" 3100. Pop: 650ms, rise 10px from 94% scale, swell to 102%,
  settle. The button waits until 9000. Stop 4 uses the standard sequence
  (1.5s read; its five rule rows settle in 150ms apart).
- **Finish the tour** returns to `/start` for now. Point it at `/today` once
  Today exists.

## Media

- Source: `That looks nice.mp4` (3200×2400, 4.5s). Only the right half (the
  floating card) is used: `crop=1584:2400:1616:0`, scaled to 1000px wide, 30fps,
  no audio. WebM (VP9, crf 34) 365 KB; MP4 (H.264, crf 25, faststart) 735 KB;
  poster 60 KB. Files live in `web/public/video/`.

## Do and don't

- Do keep one gold word, one display headline and one pill per screen.
- Do let the video or imagery bleed off the edge behind a slanted cut.
- Don't put the display face or gold on paragraphs, labels or numbers.
- Don't add overlays, glows or blurs to the video.
- Don't place white or gold text on the video: its frames range from black to
  light grey, so contrast can't be guaranteed.

## Known gaps

- **Brand clash.** `CLAUDE.md` names navy and the logo's orange as the only
  brand colours. This screen is black, white and gold. Decide which rules the
  working screens, or document how the two meet.
- **Logo.** The Iris Bank petal logo doesn't appear on this screen.
- **Third-party marks in the video.** The card shows an orange chevron logo
  (not Iris Bank's) and a Visa mark. Check the video's licence before
  publishing.
- **Explore on your own leads nowhere yet.** It is shown but inactive
  (`aria-disabled`, no `href`) until Today exists. Pass `href` to `ChoiceCard`
  then. Guided tour links to `/tour`.
