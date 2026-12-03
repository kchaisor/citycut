# Feature: Shore wind exposure

## What it does

The wind plan and pedestrian comfort maps stop painting a uniform faster strip along every water edge. Extra wind from open water applies only where that heading's wind actually arrives over water, and fades out gently over a wider distance, so exposure reads as broad areas on the windward shore rather than a thin band on every shore.

## What it looks like

Screens this touches: Wind Rose card, wind plan (Wind speed and Pedestrian comfort), A3 wind sheets.

Sketch or screenshot:

Today at White Bay (Annual, Pedestrian comfort) a 60 m orange band follows every water edge, including sheltered ones. After: the band is gone from shores facing away from the main winds, and the windward side shows a softer, wider area of Strolling and Walking that fades inland.

## How we'll know it works

- [ ] White Bay, Annual, Pedestrian comfort: no even-width band along every water edge; shores facing the prevailing winds read more exposed than sheltered ones.
- [ ] A single heading in Wind speed: the shore boost appears on the upwind water side only.
- [ ] Inland streets away from water look the same as today.
- [ ] Overall band mix at White Bay stays close to the reference (mostly Strolling, then Standing, some Walking).

## Out of scope

- NSW site boundary for the comfort clip.
- Mapping the unsafe areas.
- Any change to the station data, bands or wake model.

## Estimated runs

- 2 runs: one to build and check at White Bay, one polish if needed.
