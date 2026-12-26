# Feature: Split blocks with varied heights for sun

## What it does

Auto layout can break a parcel's massing into several separate buildings and give each its own height, then keep the mix that gets the most winter sun to open space and facades while holding floor area close to the plain layout.

What Auto already does today: slab rows are several bars of one height; perimeter blocks are cut into runs of up to 60 m with an optional low north wing and high south wing; towers can pack to the south; blocks next to low neighbours drop to 4 storeys.

What this adds:

- Breaks: long bars and perimeter runs can be split into shorter buildings (about 25 to 45 m long) with 6 to 9 m gaps between them, so sun and views pass through.
- Height profiles, tried on every layout Auto already tests:
  - even (today),
  - stepped: low to the north, rising to the south, so each building shades less of the next,
  - varied: alternating taller and shorter buildings along a row,
  - sun-tuned: a quick pass that lowers the building shading the most open space and raises the one shading the least, keeping total floor area within about 5%.
- Heights stay within the zone cap from the housing standards and the low-neighbour step-down.
- The why line says what won, e.g. "Bars split into 6 buildings, stepped from 4 storeys in the north to 9 in the south."
- The search playback shows buildings splitting apart and rising or dropping to their heights.

## What it looks like

Screens this touches: 3D view (proposed blocks) and the Blocks panel's why line. No new controls.

## How we'll know it works

- [ ] On a 100 x 100 m parcel with slab rows, Auto picks split buildings with different heights when that scores better on sun, and says so.
- [ ] Floor area stays within 5% of the even-height layout.
- [ ] No building goes above the zone cap.
- [ ] The playback shows the split and the height changes.
- [ ] Re-planning one parcel still takes well under a second on a normal laptop.

## Out of scope

- Courtyard or L-shaped buildings, and townhouse rows (they stay even).
- Using Parti's own method unless its findings change these rules.

## Estimated runs

- About 2.

## Status

Built on 26 Dec 2026. Splits win when they score better on sun; on many lots an even or alternating mix still wins, and the why line says which.
