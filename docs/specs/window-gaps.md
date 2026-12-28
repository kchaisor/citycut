# Feature: Window gaps (facing-window distances)

## What it does

Measures the gap from every building wall in the cut to the wall it faces, and colours each wall by that gap on the Drawing site plan. It shows at a glance where buildings overlook each other, against the Victorian 9 m overlooking distance or the NSW Apartment Design Guide separations. Reference: the "facing-window distances" sheet in the urbansketcher.io reel Kelvin sent on 25 Dec 2026.

## What it looks like

Screens this touches:

- **Analysis bar and right-hand column:** a **Window gaps** button opens a Window gaps card, in the same style and accordion as the other analysis cards.
- **Drawing site plan:** a Window gaps overlay, shown only while the card is open.
- **3D model:** not touched in this version. The card says "Open Drawing to see the gaps".

How the gap is measured:

- Each wall of each building (edges 2 m or longer) is sampled every 3 m. From each sample a line goes straight out from the wall, up to 40 m.
- The gap is the distance to the first wall of another building that the line meets, but only when that wall faces back (within 30° of parallel). A wall at an odd angle, open ground or nothing within 40 m reads as "Open".
- Gaps under 2 m are taken as blank party walls (buildings touching, or slivers in the footprint data) and listed on their own, not as overlooking.
- CityCut doesn't know where windows are, so every wall is treated as if it had habitable-room windows. The card says so.

Card, top to bottom:

1. **Standard pills:** Victoria (default for Victorian cuts) and NSW ADG (default for NSW cuts).
   - Victoria: bands under 9 m, 9 to 12 m, 12 to 18 m, 18 to 24 m, and over 24 m. Under 9 m is flagged as inside the 9 m overlooking distance (ResCode and Building Regulation 84).
   - NSW ADG: each gap is checked against Part 3F for the taller of the two buildings, using storeys from height ÷ 3 m: up to 4 storeys 12 m, 5 to 8 storeys 18 m, 9+ storeys 24 m. Walls are "Below guide" or "Meets guide".
2. **Big number:** the share of wall length that is below the standard ("23% of facing walls are under 9 m"), and the shortest gap in the cut.
3. **Legend:** the bands with the wall length in each.
4. **Sources:** one line naming the standard used, and "Buildings: as in the cut".

Plan overlay:

- Every wall drawn as a thick line in its band colour, from the design tokens. Open walls stay thin and grey.
- Thin gap lines between facing walls, in the same colour, so you can see which wall faces which. The ten shortest gaps carry a distance label ("6.2 m").
- Clicking a wall shows its gap, and the building opposite, in the card.

Sketch or screenshot:

Reference: the facing-window distances sheet in the reel.

## How we'll know it works

- [ ] On the Melbourne CBD at 0.5 km, Window gaps colours the walls on the plan and the card shows the share under 9 m and the shortest gap.
- [ ] Hand-check one laneway: the label on the plan matches the gap measured with the ruler to within 0.5 m.
- [ ] Two buildings at right angles to each other read as Open, not as a short gap.
- [ ] A Sydney cut defaults to NSW ADG, and a 10-storey pair 20 m apart reads Below guide.
- [ ] Closing the card removes the overlay.

## Out of scope

- Real window positions, room types and screening.
- 3D façade colouring (a later version if wanted).
- Side and rear boundary setbacks, and proposed versus existing checks.
- Rhino or Illustrator export, and A3 sheets.

## Estimated runs

- 2 to 3 runs: one for the measuring with tests, one for the card and the plan overlay with the screenshot, and one polish round if needed.
