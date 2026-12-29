# Feature: Terminated vistas

## What it does

Finds every straight run of street in the cut and shows what closes the view at the end of it: a building, a named landmark, a park, or nothing ("open"). It is drawn on the Drawing site plan as sight lines ending on the building or park that terminates them. Reference: the "terminated vistas" sheet in the urbansketcher.io reel Kelvin sent on 25 Dec 2026.

## What it looks like

Screens this touches:

- **Analysis bar and right-hand column:** a **Vistas** button opens a Vistas card, in the same style and accordion as the other analysis cards.
- **Drawing site plan:** a Vistas overlay, shown only while the card is open.
- **3D model:** not touched in this version.

How it's found:

- Streets are the cut's roads and pedestrian streets. Rail, motorways, service lanes and footpaths are left out.
- Joined segments are merged into one straight run while the street bends less than 10° in total. Runs shorter than 60 m are dropped.
- From each end of a run, a sight line goes along the run and past its far end, up to the cut edge.
- It stops at the first building footprint or green area it meets. A building matched to a Wikidata landmark counts as a landmark. If it reaches the cut edge, the vista is "Leaves the cut", and it is not counted as open.

Card, top to bottom:

1. **Counts:** streets closed by a landmark, by a building, by a park, and open, as a stacked bar with numbers.
2. **Top terminators:** the five buildings or parks that close the most vistas, each with its name (landmark or Overture name) or "Unnamed building", and the count. Clicking one highlights it and its sight lines on the plan.
3. **Minimum run** pills: 60 m (default), 100 m, 200 m.
4. **Sources:** "Streets: Overture transportation (OpenStreetMap). Landmarks: Wikidata."

Plan overlay:

- Each sight line drawn dashed from the start of its run to where it stops, in one token colour per kind: landmark, building, park and open.
- Terminating buildings filled in the landmark or building colour, terminating parks outlined, and landmarks labelled with their name.
- Open vistas end in a small arrow at the cut edge.

Sketch or screenshot:

Reference: the terminated vistas sheet in the reel.

### As built

There is no separate "open" class: a sight line that reaches the cut edge counts as "Leaves the cut". The plan is washed with paper colour while Vistas is on so the sight lines read over the roads.

## How we'll know it works

- [ ] On the Melbourne CBD at 1 km, Vistas draws sight lines down the grid streets and the card shows the counts.
- [ ] A street known to end on a landmark (for example Bourke Street looking east to Parliament House, if inside the cut) reads as closed by that landmark.
- [ ] A curved street is split into separate runs rather than one long line.
- [ ] Changing the minimum run to 200 m drops the short lanes.
- [ ] Closing the card removes the overlay.

## Out of scope

- Real eye-level view checks in 3D (heights, trees, street furniture).
- Terminators outside the cut.
- Export and A3 sheets.

## Estimated runs

- 2 to 3 runs: one for the runs and sight lines with tests, one for the card and overlay with the screenshot, and one polish round if needed.
