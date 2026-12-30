# Feature: Stepped podium-and-tower shape in every study

## What it does

Every CityCut study (plan shadows, ground sun hours, viewshed, wind, and sky angle) now uses each building's real stepped podium-and-tower parts, matching the 3D model and the wall sun study. Previously, those five studies stretched the tallest tower height across the whole podium footprint.

## What it looks like

Screens this touches: 2D site plan shadows (and .ai / .3dm shadow exports), ground sun hours heatmap, viewshed overlay, ground wind field, and sky angle view. No controls or panels change.

## How we'll know it works

Observable checks (desktop 1440×900):

- [ ] A podium-and-setback-tower building casts a smaller plan shadow than a full-width tower of the same peak height, matching the 3D model.
- [ ] Ground sun hours give more sun beside the setback tower and keep open courtyards unshaded by a fake solid fill.
- [ ] Viewshed, wind, and sky angle treat the podium at podium height and the setback tower at tower height and setback distance.
- [ ] Simple single-part buildings produce identical results to before.

## Out of scope

- Nearby buildings outside the cut and site-local time zones (research step 2, separate PR).
- Steps 3–9 of the research roadmap (on hold).
- 3D model geometry or photo-mesh trial files (#363) and 3D sun handoff fade (#366).

## Estimated runs

- 1–2 Claude Code runs (Sonnet 5.5).
