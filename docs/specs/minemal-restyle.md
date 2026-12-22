# Feature: Restyle CityCut with a Minemal-inspired look

## What it does

Gives CityCut a darker, quieter, more editorial look taken from minemal.dental: charcoal chrome, off-white type, one muted gold accent, outlined pill buttons and big uppercase headings. Every tool and data panel stays where it is; only how it looks changes.

## The taste, pulled from minemal.dental

| What they do | What it feels like |
| --- | --- |
| Charcoal background (about `#2B2B2B`) with a faint film grain | Calm, gallery-like, "less is more" |
| Warm off-white type (about `#E8E6E1`), never pure white | Soft, printed, not screen-bright |
| One accent, a muted gold (about `#C9A13B`), used on a single word per section | Accent is rare, so it means something |
| Two sizes only: huge uppercase headings with tight tracking, and tiny 12 px body | Strong scale contrast, no mid-size noise |
| Neo-grotesk sans in uppercase for nav and buttons | Clean, architectural |
| Outlined pill buttons (1 px off-white line, full radius, no fill) | Light touch, no heavy CTAs |
| Black-and-white imagery, hard-edged rectangles, no shadows, no rounded cards | Flat, cut, precise |
| Lots of empty space; headline lines staggered left/right | Editorial layout |
| Full-width wordmark as a hero and again as the footer | Brand as graphic |

## How it maps onto CityCut

All of this is token changes in `src/theme.css` first, so the work stays inside the design system.

1. **Chrome goes dark.** `--bg-card`, `--panel-bg`, `--page-bg` move to charcoal; `--ink` family flips to warm off-white with the same contrast targets (text 4.5:1 still holds).
2. **HUD islands flatten.** Drop `--shadow-hud` and the blur; cards get a 1 px off-white hairline at low opacity and a small radius (4 px) instead of 12 px.
3. **Accent goes from bright yellow to muted gold.** `--accent` `#FFF500` becomes gold, used only for the selected state and the Ready dot, exactly as today. Dark ink on gold for contrast.
4. **Buttons become outlined pills.** Export buttons (Rhino .3dm, 2x PNG) and the Create model CTA: transparent fill, 1 px off-white line, full radius; hover fills off-white with charcoal text.
5. **Type.** Keep Geist / Geist Mono (they already suit this). Section labels stay uppercase micro caps. Add one large uppercase display size, used only on the landing page and the "Your model is ready" title.
6. **Landing page.** Charcoal page, faint grain, full-width CITYCUT wordmark under the map card, and the search set small and quiet.
7. **3D model and plan.** Sky (`--model-bg`) moves to a dark neutral so the model sits on charcoal like their photos. Building fills, plan pens and exports stay as they are: exports must still print on white.

## What it looks like

Screens this touches: landing page, top bar, sidebar and its panels, Site Intelligence card, analysis bar, export buttons, model background.

## How we'll know it works

- [ ] At 1440x900, every panel reads charcoal with off-white text and no drop shadows.
- [ ] Gold appears only on selected states and the Ready dot.
- [ ] Export and Create model buttons are outlined pills.
- [ ] Landing page shows the full-width wordmark and grain.
- [ ] Contrast checks and `npm run verify:ui` pass; exports still come out on white.

## Out of scope

- Building, landscape and water fill colours, plan pens, and exported files.
- New fonts (Geist stays), photography, animation and scroll effects.
- A light/dark toggle (this replaces the look; a toggle is a later feature).

## Estimated runs

- Phase 1, tokens (dark chrome, flat cards, gold accent, pill buttons): about 3 runs.
- Phase 2, landing page wordmark and grain: about 2 runs.
- Phase 3, dark model sky and polish round: about 2 runs.
- Total about 7 runs, one draft PR, one desktop screenshot per phase.
