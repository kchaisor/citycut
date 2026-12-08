# Feature: Use my model as context

## What it does

Kelvin can tell CityCut to use his imported Rhino files as the whole building context for a cut. One switch in the Buildings import panel takes every map building out of the cut, and optionally the map trees, so only his own massing shows and counts. Sun and wind are then worked out from his model alone. Ground, roads, water and terrain stay from the map.

Today, hiding the map buildings layer only hides them from view. Wind still treats hidden map buildings as obstacles, except where an imported building sits on top of one. This feature makes "my model only" mean the same thing everywhere.

## What it looks like

Screens this touches:

- **Buildings import panel (left sidebar):** a new switch under the imported files: "Use my model as context". It is off by default and only available once at least one file is imported. A second switch under it, "Also remove map trees", is off by default.
- **3D and Drawing:** with the switch on, no map buildings are drawn in the cut, in 3D, the plan, the exploded axo or the isometric. With "Also remove map trees" on, no map trees are drawn either. Imported buildings draw as they do today.
- **Solar Study and Direct Sun Hours:** only visible imported buildings (and map trees, unless removed) cast and receive shadows.
- **Wind (Wind Rose streaks and plan wind):** only visible imported buildings are obstacles. A note in the wind card says "Wind uses your model only".
- **Map building card:** can't be opened while the switch is on, because there are no map buildings to click.
- **Exports (3D model and site plan):** follow what is shown: no map buildings with the switch on.

The switch is saved with the cut, like the imported files.

Sketch or screenshot:

<!-- drop a sketch or screenshot here -->

### Speed

Imports keep today's limits: 50 MB per file, 20 files, and 500,000 triangles in total across all imported files. Wind reads only footprints on a fixed grid, so the number of triangles barely affects it. Sun shadows and the 3D view are what slow down with detail.

The target, measured with a heavy test file (about 450,000 triangles across 300 buildings) on the desktop view, is:

- the file imports without the page freezing for more than 1 second;
- the 3D view orbits smoothly (at least 30 frames per second);
- Direct Sun Hours finishes within 2× the time it takes for the same cut with map buildings.

If a target is missed, the fixes, in order, are:

1. Read the file in a background worker so the page stays responsive while it parses.
2. Merge each file's buildings into fewer draw calls for the 3D view.
3. Give sun shadows a lighter copy of each building, with flat faces merged, while the 3D view keeps the full mesh.

Each fix is only done if the measurement shows it is needed.

### Open questions for Kelvin

1. Should "Also remove map trees" exist, or should trees always stay (or always go) with the switch?
2. Should the switch remove map buildings from the whole cut, or only inside the outline of the imported files? This spec assumes the whole cut.

## How we'll know it works

Tick these on the real desktop view, with a test `.3dm` of a few context buildings placed by MGA in a cut that has map buildings and trees:

- [ ] With the switch off, everything behaves as it does today.
- [ ] With the switch on, no map buildings show in 3D, the plan, the exploded axo or the isometric. Imported buildings still show.
- [ ] With the switch on, Direct Sun Hours and the Solar Study shadows come only from imported buildings (and trees, unless removed). A spot shaded only by a map building is now in sun.
- [ ] With the switch on, wind streaks and plan wind flow through where map buildings were and around imported buildings only. The wind card says "Wind uses your model only".
- [ ] With "Also remove map trees" on, map trees are gone from 3D, Drawing and the sun results.
- [ ] Hiding an imported building with its eye still removes it from view, sun and wind.
- [ ] The 3D and site plan exports match what is shown.
- [ ] The switch is remembered after reloading the cut.
- [ ] The switch can't be turned on with no imported files.
- [ ] The heavy test file meets the speed targets above, with the numbers in the PR.
- [ ] typecheck, test, build, lint and verify:ui pass, with one desktop screenshot attached.

## Out of scope

- Other file formats (glTF, IFC, SketchUp, OBJ).
- Replacing roads, terrain, water or ground with imported geometry.
- Full 3D wind (podium and tower, overhangs, undercrofts). Wind keeps treating each building as its footprint pushed straight up.
- Comparing two schemes side by side.
- Raising the import size limits.

## Estimated runs

- 1: the switch, the panel and drawing (3D, plan, exports).
- 1: sun and wind inputs, the wind card note, and tests.
- 1: the speed test with the heavy file, plus fixes only if a target is missed.
