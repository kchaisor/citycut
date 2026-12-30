# Feature: Open space heatmap

## What it does

Colours the open ground in the cut by how much open space you can see from each spot, standing at eye level. Big, open views read warm; tight, hemmed-in spots read cool. It helps place entries, seating and plazas: a plaza wants a spot that sees a lot, a quiet seat wants a spot that sees little. It works from building footprints only, so it suits dense city sites.

## What it looks like

Screens this touches:

- **Analysis bar and right-hand column:** an **Open space** button opens an Open space card, in the same style and accordion as the other analysis cards.
- **Drawing site plan:** the heatmap on the ground, and the picked spot's view shape, shown only while the card is open.
- **3D model:** not touched in this version. The card says "Open Drawing to see the heatmap".

How it's measured:

- A grid of points every 5 m over the open ground in the cut. Points inside buildings are skipped.
- From each point, 72 sight lines (one every 5°) run out until they meet a building wall or reach the chosen distance.
- The ends of the sight lines make the shape of what you can see from that point (an isovist). Its area is the point's score in m².
- Buildings block the view at any height, so this is the view at eye level. Trees, fences and level changes are ignored, and the card says so.
- A sight line that leaves the cut counts as open up to the chosen distance, and points near the cut's edge are marked as less certain in the legend note.

Card, top to bottom:

1. **Reach pills:** 50 m, 100 m (default), 200 m. Changing it recomputes the map.
2. **Big number:** the share of open ground that sees more than a set area ("38% of open ground sees over 2,000 m²"), and the most open spot's area.
3. **Legend:** five bands in m², with the share of ground in each. At 100 m reach: under 500, 500 to 2,000, 2,000 to 5,000, 5,000 to 12,000, over 12,000. The bands scale with the reach.
4. **Pick a spot** button. Click the plan and the card shows that spot's area and how far you can see at most, and the plan draws its view shape as a thin outline.
5. **Sources:** one line, "Isovists after Benedikt (1979). Buildings: as in the cut."

Plan overlay:

- Each grid cell filled in its band colour from the design tokens, under the buildings and above the base map, slightly transparent so streets still read.
- The picked spot as a dot with its view shape outlined.

Sketch or screenshot:

<!-- no sketch yet: one desktop screenshot will come with the draft -->

## How we'll know it works

Open the Melbourne CBD at 0.5 km in Drawing and click Open space.

- [ ] The ground is coloured, buildings are not, and the legend shares add up to 100%.
- [ ] Laneways read in the lowest bands, and wide streets, crossings and squares read in the top bands.
- [ ] Picking a spot in a laneway draws a long thin view shape; picking one on a wide street draws a large one, and the card shows each area.
- [ ] Hand-check: a spot with no buildings within 100 m (the middle of a park) reads close to π × 100² ≈ 31,400 m² at 100 m reach.
- [ ] Switching to 200 m reach recolours the map within a few seconds.
- [ ] Closing the card removes everything it drew.

## Out of scope

- 3D view of the heatmap, and views from upper floors.
- Trees, fences, terrain or street furniture as view blockers.
- Other isovist measures (how far, how jagged, how many directions). Area only in this version.
- Picking spots by footfall or combining with Walkability.
- Export and A3 sheets.

## Estimated runs

- 2 runs: one for the measuring with tests (reusing the wall index from Window gaps for the sight lines), one for the card, the plan colouring and the screenshot.
