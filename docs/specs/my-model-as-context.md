# Feature: Use my model as context

## What it does

Kelvin can tell CityCut to use his imported Rhino files as the whole context for a cut. One switch in the Buildings import panel takes everything from the map out of the cut: buildings, trees, roads, rail, water, green areas, blocks, contours, site lines, terrain, ground and the base. Only his own model shows and counts, at its own MGA and AHD position. Sun and wind are then worked out from his model alone.

Today, hiding the map buildings layer only hides them from view. Wind still treats hidden map buildings as obstacles, except where an imported building sits on top of one. This feature makes "my model only" mean the same thing everywhere.

It also lets him import much bigger files: up to 500 MB each, and up to 2 million triangles in total.

## What it looks like

Screens this touches:

- **Buildings import panel (left sidebar):** a new switch under the imported files: "Use my model as context". It is off by default and only available once at least one file is imported. While a file is being read, the panel shows "Reading <file name>…" and the rest of the page keeps working.
- **3D and Drawing:** with the switch on, nothing from the map is drawn anywhere in the cut, in 3D, the plan, the exploded axo or the isometric: no terrain, ground or base under the model. Imported buildings draw as they do today. The exploded axo shows only the buildings layer.
- **Solar Study and Direct Sun Hours:** only visible imported buildings cast and receive shadows.
- **Wind (Wind Rose streaks and plan wind):** only visible imported buildings are obstacles. A note in the wind card says "Wind uses your model only".
- **Map building and tree cards:** can't be opened while the switch is on, because there are no map buildings or trees to click.
- **Exports (3D model and site plan):** follow what is shown, so nothing from the map with the switch on.
- **Site Intelligence:** counts the imported buildings, 0 trees and 0 km of road.

The switch is saved with the cut, like the imported files.

**Whole model, not just the cut (10 Dec 2026).** With the switch on, sun hours, sun shadows and the Plan fit cover the same whole-model area as wind (up to 3 km a side). With the switch on or off, the 3D view never slices off part of an imported model.

Sketch or screenshot:

<!-- drop a sketch or screenshot here -->

### Choices (8 Dec 2026)

Kelvin confirmed these on 8 Dec 2026:

1. **No separate trees switch.** The one switch removes map trees along with map buildings.
2. **Whole cut.** The switch clears map buildings from the whole cut, not only underneath the imported files.
3. **Bigger files.** The file limit goes from 50 MB to 200 MB, then to 500 MB (Kelvin, 10 Dec 2026).
4. **Nothing from the map at all.** After trying the first build, Kelvin asked for the switch to also hide the map terrain, ground, roads and other layers, with nothing drawn under his model: "my model will come in the right AHD and MGA location". This replaces "Ground, roads, water and terrain stay from the map".

5. **Wind follows my model, not the A3 cut (13 Dec 2026).** Kelvin asked for the wind to stop getting stuck on his contour model and to cover his whole model instead of the A3 cut:
   - **Ground:** a layer whose surfaces stack storey by storey (2.5 m or more apart) is a building, not raised ground. White-card contour sheets count as ground at the top sheet. A deep solid slab counts as ground where its top meets the surfaces beside it.
   - **Walls:** a part of the model blocks wind only where it stands 3 m or more above the ground beneath it. Holes in a sheet stay open.
   - **Area:** wind covers a square big enough for the whole model, up to 3 km a side. Parts placed more than 1.5 km away are ignored.
   - **Edges:** wind is trimmed to where the model has surfaces, plus any gap the model encloses, such as a site with no ground modelled.

### Size and speed

New limits:

- up to 500 MB per file (was 50 MB; 200 MB until 10 Dec 2026), with the "Large file" warning from 100 MB (was 25 MB);
- up to 2 million triangles in total across all imported files (was 500,000);
- up to 20 files (unchanged).

To keep that usable:

1. **Read files in the background.** The file is read off the main page, both on import and on reload, so the page never freezes while a big file loads.
2. **Fewer objects for the 3D view.** Each file's buildings are merged into a few draw calls. Clicking, hiding and colouring a single building still work.
3. **A lighter copy for sun.** Sun shadows use a simplified copy of each building (flat faces merged). The 3D view keeps the full mesh.

Wind reads only footprints on a fixed grid, so file size barely affects it.

Targets, measured on the desktop view with a test file of about 200 MB and close to 2 million triangles:

- importing or reloading never freezes the page for more than 1 second at a time;
- the 3D view orbits at 30 frames per second or more;
- Direct Sun Hours finishes within 2× the time it takes for the same cut with map buildings.

### Open question

The 2 million triangle limit is a starting guess. If the targets can't be met at 2 million, the PR says the highest total that meets them, and Kelvin picks the limit.

## How we'll know it works

Tick these on the real desktop view, with a test `.3dm` of a few context buildings placed by MGA in a cut that has map buildings and trees:

- [ ] With the switch off, everything behaves as it does today (apart from the new limits).
- [ ] With the switch on, nothing from the map shows anywhere in the cut (no terrain, ground, base, roads, water, green or contours), in 3D, the plan, the exploded axo or the isometric. Imported buildings still show at their MGA and AHD position.
- [ ] With the switch on, Direct Sun Hours and the Solar Study shadows come only from imported buildings. A spot shaded only by a map building or tree is now in sun.
- [ ] With the switch on, wind streaks and plan wind flow through where map buildings were and around imported buildings only. The wind card says "Wind uses your model only".
- [ ] Hiding an imported building with its eye still removes it from view, sun and wind.
- [ ] With a contour model as context, wind runs over the land and stops only at buildings, across the whole model past the cut, and over a site enclosed by the model.
- [ ] The 3D and site plan exports match what is shown.
- [ ] The switch is remembered after reloading the cut.
- [ ] The switch can't be turned on with no imported files.
- [ ] A 150 MB file imports, while a 250 MB file is refused with a clear message.
- [ ] Clicking, hiding and colouring a single imported building still work after the 3D view merges a file's buildings.
- [ ] The heavy test file meets the speed targets above, with the numbers in the PR.
- [ ] typecheck, test, build, lint and verify:ui pass, with one desktop screenshot attached.

## Out of scope

- Other file formats (glTF, IFC, SketchUp, OBJ).
- Direct Sun Hours on the imported model's own ground surfaces. The sun hours ground grid still follows the map terrain's height, now hidden.
- Full 3D wind (podium and tower, overhangs, undercrofts). Wind keeps treating each building as its footprint pushed straight up.
- Comparing two schemes side by side.
- Removing map buildings only under the imported files (Kelvin chose the whole cut).

## Estimated runs

- 1: the switch, the panel and drawing (3D, plan, exports), with sun and wind inputs and the wind card note.
- 1: the new limits and background reading of files.
- 1: merged draw calls and the lighter sun copy, then the speed test with the heavy file and the numbers in the PR.
