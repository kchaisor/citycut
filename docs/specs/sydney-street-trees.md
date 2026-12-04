# Feature: Sydney street trees from City of Sydney

## What it does

Sydney cuts inside the City of Sydney area get the council's surveyed street and park trees, each with its own measured height and canopy width. At the moment Sydney models only get OpenStreetMap trees, which mostly fall back to a default 10 m tall, 6 m wide tree. Outside the council area, Sydney cuts keep OpenStreetMap trees as they do now.

## What it looks like

Screens this touches:

- **3D model and Drawing (Sydney cuts):** trees sit where the council surveyed them, sized from their recorded height and canopy. Cuts in the CBD, Pyrmont, Ultimo, Glebe, Surry Hills, Redfern, Waterloo and Green Square should show many more correctly sized trees.
- **Tree card:** for a City of Sydney tree it shows species, common name, height, canopy width, trunk diameter, age and street or park tree, with "City of Sydney" as the source.
- **Model details sources list:** the trees row names City of Sydney with a count, for example "Trees: 312 City of Sydney, 41 OpenStreetMap".

Melbourne cuts do not change.

Sketch or screenshot:

<!-- drop a sketch or screenshot here -->

### The data

City of Sydney "Trees" layer (ArcGIS FeatureServer on services1.arcgis.com, checked 4 Dec 2026):

- 49,582 points: 35,417 street trees and 14,165 park trees.
- Fields: species, common name, tree height (m), canopy width (m), trunk diameter at breast height (cm), age class, street or park tree.
- Every tree has a height.
- No key needed. Up to 2,000 records per request, so about 25 requests for the whole layer.

### How it works

1. **Bake.** Add City of Sydney trees to the existing weekly tree bake (the same job that builds Melbourne's trees). Fetch the whole layer once a week in about 25 requests, plus OpenStreetMap tree points for Greater Sydney from Overture, and write them into the published tree file with a manifest recording the date, counts, source and licence. The app never queries City of Sydney live, so model loading adds no requests and no new 429 risk.
2. **Merge.** Where a City of Sydney tree and an OpenStreetMap tree are within 3 m of each other, keep only the City of Sydney tree, the same way Melbourne prefers council trees over OpenStreetMap.
3. **Size.** Height comes from the tree height field and crown width from the canopy width field. A tree with a missing or zero value falls back to the existing default size and is labelled as estimated. Nothing is guessed from species.
4. **Runtime.** Sydney cuts read the baked tree file the same way Melbourne cuts do, and the sources list shows City of Sydney as a new tree source.
5. **Failure.** If the weekly fetch fails, the bake keeps last week's file. If the file can't load in the app, Sydney cuts fall back to live OpenStreetMap trees, as now, and the sources list says City of Sydney trees are unavailable.
6. **Attribution.** Credit "City of Sydney" in the tree attribution, the tree card and the sources list.

## How we'll know it works

Observable checks on the real desktop view (1440×900):

- [ ] A Pyrmont or Surry Hills cut shows City of Sydney trees, and a few spot-checked trees match the council's own tree map for position and height.
- [ ] Clicking one opens a tree card with its species, height, canopy and "City of Sydney" source.
- [ ] No tree appears twice where City of Sydney and OpenStreetMap overlap.
- [ ] A Sydney cut outside the council area (for example Parramatta) still shows OpenStreetMap trees.
- [ ] A Melbourne cut looks the same as before.
- [ ] While a Sydney model loads, the browser sends no requests to City of Sydney's tree service.

## Out of scope

- Other councils' tree inventories (North Sydney, Inner West, Waverley and so on). Each would be its own follow-up once this pattern works.
- Canopy from aerial photos or LiDAR.
- The Register of Significant Trees layer. It could later be added as a marker on the tree card.
- Tree planting proposals and tree giveaways.

## Before work starts

- **Licence.** City of Sydney publishes its contours as CC BY 4.0, which CityCut already credits. The Trees layer's licence isn't shown on the service itself, and the state catalogue lists it as "not specified". Confirm it is CC BY 4.0 on City of Sydney's open data page before shipping. If it isn't open, stop and come back to Kelvin.

## Estimated runs

- About 4 runs in one PR:
  1. add Sydney to the tree bake and its tests
  2. switch Sydney cuts to the baked file and update the tree card
  3. one desktop visual check
  4. `verify:ui`
- The first weekly bake after merge needs one manual run of the tree workflow.
