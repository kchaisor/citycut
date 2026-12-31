# Feature: Street network (through-movement)

## What it does

A **Through-movement** view shades every walkable street in the cut by how many shortest walking routes pass along it. The bright streets are the ones people are most likely to walk through, not just to. It answers "which street does my site face onto, a through-route or a backwater?" and uses only the streets already in the cut.

Kelvin's ask (29 Dec 2026): the "Street network" sheet from the 13 site analysis methods post (Instagram, 17 Dec 2026), picked first from the shortlist.

## What it looks like

Screens this touches:

- **Walkability card (right-hand column):** a **Through-movement** switch under the site controls. It is part of Walkability rather than a new Analysis bar button, because the bar already holds eight analyses and both use the same street network.
- **Drawing site plan:** with the switch on, the streets are drawn by route share, from dim to bright, over a darkened plan. The walk circle, reach tint and junction dots hide while it is on, so the two readings do not mix.
- **3D model:** not touched.

Card section, top to bottom (shown while the switch is on):

1. **Radius.** **Whole cut** (default) or **Walk circle**, which counts only routes that start and end inside the Walkability circle. The circle uses the existing radius slider and drag.
2. **Top streets.** The five busiest named streets, with their share, for example "Swanston St · 18% of routes". Unnamed footpaths are listed as "Footpath near Swanston St" only if they make the top five.
3. **Your site.** With a building picked, one line for the street it fronts: "Faces Little Collins St, 6% of routes, 41st of 312 street pieces".
4. **Legend.** A four-step scale from "few routes" to "most routes", and one line on the method.
5. **Note.** "Routes that leave the cut are not counted, so streets near the edge read low."

Method:

- **Network.** The Walkability street network: all roads and paths in the cut except motorways, motorway links and rail. Pieces are split at every junction.
- **Measure.** Betweenness: for every pair of junctions, take the shortest walk between them in metres, and add one to every street piece it uses. Each piece is shown as its share of all routes. On a 1.4 km cut this is about 5,000 junctions, so it runs off the main thread and shows "Counting routes 40%" while it works.
- **Edges.** Junctions within 100 m of the cut edge can be route ends but are not shaded, so the edge does not look falsely quiet.
- **No invented data.** No traffic counts or footfall. The card says it is a street-shape measure only.

Sketch or screenshot:

Reference: slide 11, "Street network", in the post Kelvin sent on 29 Dec 2026 (four cities at the same 1 km scale, dim to bright streets by shortest-path betweenness).

## How we'll know it works

Observable checks (tick these on the real desktop view, not implementation details):

- [ ] On the Melbourne CBD at 1 km, Swanston, Elizabeth and Bourke streets read among the brightest. Laneways read dim.
- [ ] Turning Through-movement on hides the walk circle and reach tint. Turning it off brings them back.
- [ ] Walk circle mode changes the shading when the circle is dragged.
- [ ] With a building picked, "Your site" names the street it faces and its rank.
- [ ] A 1.4 km cut finishes counting in under 10 seconds on a desktop, and the page stays responsive while it runs.
- [ ] A tiny hand-made network (a cross of four streets) gives the expected shares in a unit test.

## Out of scope

- Car or cycling through-movement, angular (space syntax) measures, or weighting by land use.
- Footfall or pedestrian counter data.
- 3D overlay, Rhino or Illustrator export of the shading, and A3 sheets.
- A separate Analysis bar button.

## Estimated runs

- 2 to 3 runs: one for the betweenness worker with tests, one for the card section and plan shading with a screenshot, and one polish round if needed.
