# Feature: Walkability numbers

## What it does

A Walk panel measures how walkable the streets around the site are, from the streets already in the cut. It gives two numbers, each against a published benchmark: the **pedshed ratio** (how much of a 400 m circle you can actually reach in a 400 m walk) and **junction density** (walkable junctions per km²). Both are drawn on the Drawing site plan so you can see why the number is what it is.

## What it looks like

Screens this touches:

- **Analysis bar and right-hand column:** a **Walkability** button after Viewshed Walk in the Analysis bar opens a Walkability card in the right-hand column, in the same style as the Solar Study, Wind Rose and Viewshed Walk cards. (Built here rather than on the icon rail, because the rail no longer holds the analyses.)
- **Drawing site plan:** a Walk overlay, shown only while the Walk panel is open.
- **3D model:** not touched.

Walk panel, top to bottom:

1. **Site.** "Cut centre" by default. **Pick a building** sets the site to a building's footprint instead; **Reset** goes back to the centre. The walk starts from every street point within 50 m of the site (the centre point, or the footprint edge).
2. **Pedshed ratio.** Big number (for example "0.42"), a half-gauge from 0 to 1 with the benchmark tick, and one line: "Reach in 400 m on foot ÷ the 400 m circle". Below it: "Reached 0.21 of 0.50 km²".
3. **Junction density.** Big number (for example "105 per km²"), a bar with the benchmark tick, and "61 junctions of 3+ ways within 400 m, merged within 25 m. Dead ends not counted."
4. **Sources.** One line naming the benchmarks and "Streets: Overture transportation (OpenStreetMap)".

Drawing overlay:

- The 400 m circle, dashed.
- The area reached, as a soft tint: each walkable street segment reached within 400 m, buffered 50 m either side (the usual pedshed method), clipped to the circle.
- Streets reached in a darker line, the rest as now.
- Junctions as dots: 3-way and 4+ way in two tones, from the design tokens.
- The site marked.

Walkable streets: everything in the cut's roads and paths except motorways, motorway links and rail. Trunk roads are kept, because in Melbourne they are usually streets with footpaths. Footways, paths, steps, cycleways and pedestrian streets count. Service roads count for the walk but are not counted as junctions.

When the cut is too small: if the cut side is under 0.8 km the 400 m circle would leave the cut, so the panel shows "Make the cut at least 0.8 km a side to measure a 400 m walk" and no numbers. If the site is moved within 400 m of the cut edge, the same note shows. No numbers are guessed.

If the cut has no walkable streets, the panel says so and shows no numbers.

Benchmarks, quoted with their source on the card:

- Pedshed ratio: 0.6, the Western Australian Liveable Neighbourhoods target within a 400 m walk.
- Junction density: LEED v4 Neighborhood Development, 140 intersections per square mile (54 per km²). LEED measures it over 800 m around the project, so the card says so.

Sketch or screenshot:

Reference: the "pedshed against its circle" and "junctions counted into a density" sheets in the Instagram reel Kelvin sent on 25 Dec 2026.

### Kelvin's follow-up (25 Dec 2026)

Closer to the reel: drag the circle on the plan, a radius slider from 200 to 600 m in 50 m steps (a note says the benchmarks assume 400 m), the reached area shaded by walking distance in four bands with a legend, and a half-dial for the pedshed ratio. The city comparison scale is left out because each city needs a sourced figure.

## How we'll know it works

Observable checks (tick these on the real desktop view, not implementation details):

- [ ] On the default Melbourne CBD cut at 1 km, Walk shows both numbers, and the plan shows the circle, the reached tint and the junction dots.
- [ ] Picking a building moves the site, and both numbers and the overlay update.
- [ ] Hand-check on one small cut: the junction count on the panel matches the dots on the plan.
- [ ] A 0.5 km cut shows the "at least 0.8 km" note and no numbers.
- [ ] A motorway in the cut is not walked along or counted.
- [ ] Pick a building only works in Drawing; in 3D the card says to open Drawing.
- [ ] Closing the Walk panel removes the overlay from the plan.

## Out of scope

- Walk Ripple or any animated walk (removed on 21 Nov 2026 and staying removed).
- 3D view overlay.
- Places, shops or "15-minute" needs (a separate spec if wanted).
- Walk times in minutes, slopes, crossings or traffic lights.
- Exporting the overlay to Rhino or Illustrator, and A3 sheets.

## Estimated runs

- 3 to 4 runs: one for the network and both numbers with tests, one for the Walk panel, one for the plan overlay and the screenshot, and one polish round if needed.
