# Feature: Measured building heights for Sydney from NSW LiDAR

## What it does

Sydney buildings get heights measured from NSW airborne LiDAR instead of the current estimates from Overture and OpenStreetMap ("height, floors × 3 m, or a default"). The 3D model, sections, sun and wind studies and exports all use the measured heights. CityCut says "NSW has no open measured building heights" today; this feature changes that for the area covered.

The first version covers the City of Sydney local government area only. It extends further once the method is proven.

## What it looks like

Screens this touches:

- **3D model (Sydney cuts):** buildings stand at their measured height. Towers that are wrong today, such as defaulted towers or ones estimated as floors × 3 m, are corrected.
- **Building card:** height shows "LiDAR (NSW, captured <year>)" as its source, the same way Melbourne shows its height source now.
- **Model details sources list:** the building height row gives counts by source, for example "Heights: 1,204 LiDAR, 96 Overture, 12 default". The "NSW has no open measured building heights" note is removed for the covered area.

There are no new controls or layouts. Melbourne cuts do not change.

Sketch or screenshot:

<!-- drop a sketch or screenshot here -->

### The data

- **Source:** NSW Spatial Services airborne LiDAR, available through the national ELVIS elevation portal. It comes as classified point clouds, with ground and building classes, plus a 1 m ground elevation model. Licence CC BY 4.0, to be confirmed for the tiles ordered.
- **The catch:** ELVIS point clouds are ordered through a web form, which emails download links. The existing building-heights pipeline already has a LiDAR step for Melbourne that has never run for this reason ("ELVIS not ordered"). So this feature depends on a one-off manual order, not an automatic weekly download.
- **Capture date:** Sydney LiDAR is a few years old. Buildings finished after the capture won't be in it. Those keep their Overture or OpenStreetMap height, and the card says so.

### How it works

1. **Order (Kelvin, one-off).** Order the NSW LiDAR point clouds and 1 m elevation model tiles that cover the City of Sydney area from ELVIS, and share the download links. I give the exact area and tile list in the first run.
2. **Bake (one-off script, re-run when new LiDAR is released).** For each building footprint already in the baked building data:
   - take the building-class points inside the footprint, shrunk 1 m to avoid edges
   - roof height = the 90th percentile point
   - ground = the 1 m elevation model under the footprint
   - height = roof minus ground
   - skip footprints with fewer than 20 building points, which keep their current height
3. **Store.** Write the heights into the existing building data file as the LiDAR height source, which the app already understands for Melbourne. Record the capture year, tile list and counts in the manifest. The heavy processing happens once, so the published file only grows by a small amount.
4. **Checks.** Flag footprints where the LiDAR height and the Overture height differ by more than 30% in the existing height-outlier review script. Spot-check the 23 known landmark heights (the cited heights file) and record the result in the PR.
5. **Runtime.** No new requests while a model loads. Sydney cuts read the measured heights from the baked file, as Melbourne does.
6. **Failure.** If the LiDAR heights file is missing, Sydney buildings keep today's estimates, and the note says measured heights are unavailable. Heights are never invented.
7. **Attribution.** Credit "NSW Spatial Services LiDAR (via ELVIS), CC BY 4.0" with the capture year.

## How we'll know it works

Observable checks on the real desktop view (1440×900):

- [ ] A CBD cut's towers match their known heights within a few metres. Spot-check Sydney landmarks against cited heights.
- [ ] A Surry Hills or Glebe cut's terraces and low-rise look right, with no spikes from trees or cranes and no sunken buildings.
- [ ] A building finished after the LiDAR capture keeps its Overture height, and its card says it isn't measured.
- [ ] The building card and sources list show LiDAR as the source with the capture year.
- [ ] Sun and wind studies run on the new heights with no errors.
- [ ] A Melbourne cut looks the same as before.

## Out of scope

- Areas outside the City of Sydney (later, once the method is proven).
- Roof shapes, setbacks or stepped massing from LiDAR. This sets one height per footprint.
- Replacing ground terrain with LiDAR ground. That's possible later.
- A scheduled automatic download, unless ELVIS offers direct links for these tiles.
- Melbourne LiDAR (the pipeline step that has never run). That would be its own follow-up.

## Before work starts

- Kelvin places the ELVIS order (I provide the tile list) and shares the download links.
- The raw point clouds are several GB, so I process them in a run and commit only the small result, never the raw files.

## Estimated runs

- This is bigger than the other specs. About 6 runs over 2 PRs:
  - **PR 1, about 4 runs:** tile list, height extraction script and its tests, then a bake and landmark accuracy check on one test area.
  - **PR 2, about 2 runs:** the full City of Sydney bake, wired into the app with card and source notes, then a desktop visual check plus `verify:ui`.
- Stop after the PR 1 accuracy check and send Kelvin the results before going on.
