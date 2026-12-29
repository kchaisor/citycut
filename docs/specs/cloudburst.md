# Feature: Cloudburst (rain flow and pooling)

## What it does

Shows how a heavy storm divides across the cut and what that means for a site. You pick a storm size, and the plan shows:

- which area drains where (catchments)
- which streets carry the most water
- where water pools, banded by how risky each depth is

Pick a building, and the card gives the numbers you can design from: the area that drains to it, the volume that arrives, the depth beside it, and the storage that would hold its own roof's runoff. It is indicative and worst case: no drains, pipes or soaking in. This is the first pass of a cloudburst plan, like Copenhagen's.

Kelvin's ask (29 Dec 2026): "Cloudburst", from the 13 site analysis methods post. Revised the same day after the first draft (PR 353). Kelvin wasn't sure about the graphics and wanted it more analytical.

## What it looks like

Screens this touches:

- **Analysis bar and right-hand column:** the **Rain** button and Rain card, already in the first draft. The bar still fits on one row at 1440 px.
- **Drawing site plan:** redrawn as below while the card is open.
- **3D model:** not touched.

Plan, back to front:

1. **Faded base.** The plan fades to grey, so the water reads first and roads, trees and tram lines sit back.
2. **Catchments.** Each ground area is tinted by where its water ends up: a pool, or the cut edge it leaves by. The six largest catchments get their own muted tints. Smaller ones stay light grey. Thin lines mark the divides between them.
3. **Streets by water carried.** Each street piece is shaded along its length by the largest catchment flowing along it, in four steps, like Through-movement. Small chevrons show which way the water runs on the top five streets. The zigzag cell lines from the first draft go.
4. **Pools by consequence.** Pools use a separate colour family from the streets, banded by depth:
   - under 0.1 m, **nuisance** (about kerb height)
   - 0.1 to 0.3 m, **hard to walk through**, the top of the "generally safe" band
   - 0.3 to 0.5 m, **unsafe for small cars**
   - over 0.5 m, **unsafe for cars, children and older people**

   These are the depth limits of the Australian flood hazard bands (H1 to H3). Those bands also use water speed, which this does not model, so the card says depth only.
5. **Likely false pools** are hatched instead of filled, and left out of the counts and ranking. A pool counts as likely false if more than three quarters of its edge touches building footprints, which suggests a light well or a gap between walls, or if it is deeper than 1.2 m and smaller than 200 m², which suggests a pit in the ground data.
6. **Your site.** The picked building's catchment is outlined in ink, and its footprint is outlined too.

Card, top to bottom:

1. **Storm.** Pills: 25 mm, 50 mm and 100 mm (cloudburst, default), in one hour.
2. **Your site** (first, because it is what you design from). Pick a building. Then:
   - **Drains to it:** 1,840 m² of ground and roofs uphill
   - **Arrives in this storm:** 184 m³
   - **Depth beside it:** 0.2 m, hard to walk through. With no pool beside it, this says "No pool, on a flow path" or "Dry".
   - **Store your own roof:** 62 m³, which is the roof area times the storm.
3. **Streets carrying the most water.** The top five, each with its catchment in m² and its volume in this storm, for example "Elizabeth Street · 38,200 m² · 3,820 m³".
4. **Pools.** Counts by depth band. Then the five largest real pools, each with the nearest street name, area and depth band. Likely false pools are counted on a separate line.
5. **Legend.** The catchment tints, the street steps, the pool bands and the hatching.
6. **Note.** "Indicative only. No drains, pipes, soaking in or water speed, so it shows the worst case. Water that reaches the cut edge leaves the map. Ground: <terrain source>."

How it's found:

- Same model as the first draft: the terrain grid, building footprints as walls, roof rain to each footprint's lowest edge, priority-flood filling for hollows, steepest-descent flow, and fill-and-spill of pools by storm volume.
- **Catchments:** each cell is labelled by the pool or edge exit its flow ends in.
- **Streets:** each flow cell is matched to the nearest named street within 12 m. A street's figure is the largest catchment flowing along it.
- **Site:** the catchment is the area that drains into the cells around the footprint, plus the building's own roof.

What the data can and can't do:

- On Melbourne the ground is Vicmap 1 m contours turned into a grid, so gentle slopes are coarse. That is why pits and the 1 to 2 m deep pools in the first draft appear. The hatching rule is a guess at which ones are false, not a check against survey.
- I checked the first draft's main flow line on the Melbourne CBD (1 km cut at the Town Hall). Its largest line runs down Elizabeth Street to Flinders Street: two of three sample points reverse-geocode to Elizabeth Street, and the third falls at the Little Collins corner. That follows the old Williams Creek, so the flow routing looks right.
- With no water speed, the hazard bands are depth only. Street "volume" is total rain over the catchment, not a peak flow rate.

Sketch or screenshot:

Reference: the "Cloudburst" sheet in the post Kelvin sent. Background: Copenhagen Cloudburst Management Plan (2012). Hazard depth limits: Australian Disaster Resilience Handbook 7, Guideline 7-3 (H1 up to 0.3 m, H2 up to 0.5 m, H3 up to 1.2 m).

## How we'll know it works

Observable checks (tick these on the real desktop view, not implementation details):

- [ ] Melbourne CBD at 1 km: Elizabeth Street tops the "streets carrying the most water" list, or is in the top two.
- [ ] The base plan reads as grey, and roads and trees no longer compete with the water.
- [ ] The deep pools from the first draft between buildings show hatched, and are not in the ranking.
- [ ] Picking a building gives all four site numbers. A building on a ridge gets a smaller catchment than one at the bottom of Elizabeth Street.
- [ ] 25 mm to 100 mm makes the site volume and the pool depths grow, never shrink.
- [ ] Unit tests: a valley splits into two catchments at its ridge, the street match picks the right street, the false-pool rule catches a pit walled by buildings, and the site catchment on a tilted plane equals the strip uphill.

## Out of scope

- Drains, pipes, kerbs, soaking in, water speed, rain timing, and river or sea flooding.
- Council or Melbourne Water flood overlays.
- 3D water, Rhino or Illustrator export, and A3 sheets.

## Estimated runs

- 2 to 3 runs: one for catchments, street matching, the false-pool rule and site numbers with tests, one for the new plan graphics and card with a screenshot, and one polish round if needed. The flow and pool maths from the first draft stays.
