# Feature: Master plan blocks

## What it does

Kelvin can test a quick master plan inside a cut. He draws a parcel on the 3D view or the plan (or uses the site parcel CityCut already finds for an address), picks a block type, and CityCut fills the parcel with simple building massing straight away. He can change storeys, setbacks and gaps and watch the massing and the numbers update. It is the "generate, then tweak" loop from the reference reel (i.ildar, Instagram, 15 Dec 2026), built as CityCut's own tool.

## What it looks like

Screens this touches:

- **Left sidebar:** a new **Master plan** panel on the icon rail, after Buildings.
  - **Parcels:** "Draw parcel" (click corners, double-click to close) and "Use site parcel" when the cut has one. Each parcel is listed with its area and can be deleted.
  - **Block type** for the selected parcel, one of four:
    1. **Townhouses:** rows of narrow terraces along the long edge, with gardens between rows.
    2. **Perimeter block:** buildings around the parcel edge with a green courtyard in the middle; long edges split into a few blocks with gaps.
    3. **Slab rows:** parallel mid-rise bars, spaced by a set gap.
    4. **Podium and tower:** a podium on the parcel with one or more towers on top.
  - **Controls:** storeys, storey height (default 3 m), setback from the parcel edge, building depth, and gap between buildings. Townhouses also get a lot width.
  - **Numbers:** footprint, gross floor area, site coverage and floor space ratio for each parcel and for the whole plan. A short warning shows when a parcel is too small or thin for the chosen type ("Too narrow for a perimeter block").
- **3D model:** generated buildings draw as their own "Proposed" layer in one flat token colour, with courtyards and gardens as green ground. Map buildings inside a parcel are hidden while the parcel has a plan, so new and old don't clash.
- **Drawing (site plan):** proposed buildings draw with a distinct fill and the parcel outline, and count in the plan legend.
- **Sun and wind:** proposed buildings cast and receive shadows and block wind like any other building.
- **Exports:** Rhino gets a `Proposed` layer with a sublayer per parcel; the site-plan Illustrator file gets a Proposed layer.
- **Saved with the cut**, like imported models.

Sketch or screenshot:

Reference frames from the reel: a parcel shown as a dashed outline is filled with terraces, then perimeter blocks with green courtyards, then the courtyards are broken up and one building is edited with a height handle.

## How we'll know it works

- [ ] On Melbourne CBD, drawing a parcel and picking each of the four types fills it with massing in under a second, all inside the setback.
- [ ] Changing storeys from 4 to 8 doubles the gross floor area shown, and the buildings grow in 3D.
- [ ] A parcel too thin for a perimeter block shows the warning and no broken geometry.
- [ ] Proposed buildings show in the site plan, cast shadows in the Sun panel, and appear on the Proposed layer in the Rhino file.
- [ ] Reloading the cut brings the parcels and their settings back.

## Out of scope

- Dragging individual buildings or a per-building height handle (a follow-up once the generator works).
- Rooftop solar panels, windows, balconies and facade detail.
- Dwelling counts, unit mixes, parking and planning-control checks (no data to back them; would be guesses).
- Roads or streets inside the parcel.
- Several design options side by side.
- Any AI or remote generation; all layouts are worked out in the browser from the rules above.

## Estimated runs

- About 6 runs for the first draft (panel, parcel drawing, four generators, numbers, 3D, plan, Rhino, save), then up to 2–3 polish rounds.
