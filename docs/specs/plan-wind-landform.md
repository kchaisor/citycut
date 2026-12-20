# Feature: Plan wind feels landform

## What it does

The plan Wind speed and Comfort maps today only see buildings. Hills, mounds, terraces and cuttings are ignored, so a site shaped from earth shows no shelter at all. With this feature, raised ground slows the wind behind it and speeds it up over its crest, using the ground already in the cut: the map terrain, or your own model's ground when "Use my model as context" is on.

Kelvin asked for this on 9 Dec 2026 after testing Terrain.3dm. That file has no building masses: its footprints are flat pads, and its shape comes from 1 m lawn terraces and mounds rising about 10–17 m above the surrounding ground.

Still indicative, not a CFD study.

## What it looks like

Screens this touches: the plan Wind speed and Comfort maps (3D model, Plan view, with Wind Rose on).

Sketch or screenshot:

<!-- drop a sketch or screenshot here -->

- Mounds stay painted with the wind colours, not filled white like a building. Their outline stays.
- Downwind of a mound: a softer, longer shelter than a building of the same height, since wind goes over a hill as well as around it.
- On the crest and the upwind shoulder: a mild speed-up.
- In a cutting or hollow: slightly calmer.
- The 3D wind streaks are unchanged; they already follow the ground.

## How it works (plain terms)

- Height is measured against the site's surrounding ground (a broad local average, about 200 m across), not sea level, so a whole cut sitting on a slope is not treated as one big hill.
- Rises under 2 m are ignored, so kerbs, paths and lawn edges don't add noise.
- Crest speed-up follows the hill rule in the Australian wind code (AS/NZS 1170.2, topographic multiplier), brought down to walking height.
- Lee shelter is weaker than a building's: up to about 30% slower right behind the crest, fading out by about 10 times the mound's height downwind.
- Buildings work as they do now and sit on top of the landform effect.

## How we'll know it works

Observable checks (tick these on the real desktop view, not implementation details):

- [ ] Terrain.3dm with "Use my model as context" on, south wind: the area just north of the big lawn mound is visibly calmer (bluer) than open ground beside it, and the mound top is a little faster.
- [ ] Same file, west wind: the shelter moves to the east side of the mound.
- [ ] The mounds are painted with wind colours, not white.
- [ ] A flat map cut (Pyrmont, 1 km) looks the same as before: no new shelter or speed-ups away from buildings.
- [ ] A hilly map cut (for example around Observatory Hill) shows shelter on the lee side of the hill and nothing odd at the cut's edges.
- [ ] The Comfort map follows the same changes.

## Out of scope

- A real CFD solve, or wind over the hill in 3D height (the plan maps stay at walking height).
- Changes to the 3D wind streaks.
- Trees or planting as wind breaks.
- The Layer0 copy in Terrain.3dm that sits at the wrong coordinates (outside the cut).

## Estimated runs

- 4–5: ground rise field and crest/lee rules with tests (2), wire into both plan maps for map terrain and imported ground (1), one desktop check on Terrain.3dm and a map cut plus a polish round (1–2).
