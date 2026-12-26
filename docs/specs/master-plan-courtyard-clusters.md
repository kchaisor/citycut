# Feature: Courtyard clusters with stepped segments

## What it does

Kelvin's reference (an i.ildar post, 26 Dec 2026) shows a large site as a few U- and L-shaped buildings around green courtyards. Each building is made of joined segments of different heights, with open gaps between the buildings. Auto can now make this.

How it differs from what Auto makes today:

- Today a perimeter block is one closed ring of runs. At most the north wing is lower and the south wing is higher.
- Today split slabs are separate bars with a gap between each one. There are no joined segments, and the heights only change from one bar to the next.

What this adds to the Perimeter block in Auto:

- Clusters: Auto can cut the ring with one or two through-gaps of 9 to 12 m. On a large lot that gives two U-shapes facing each other across a lane, as in the reference. On a smaller lot it opens one side of the ring, preferring the north side, to make a U.
- Joined segments: each wing is divided into touching segments 15 to 25 m long. Each segment gets its own height, lower on north-facing wings and higher on south-facing ones, and corners can rise one or two storeys. Heights stay under the zone cap, and floor area stays within 5% of the plain ring.
- Auto scores clusters against the plain ring on winter sun and floor area, as it does today, and keeps whichever wins. The explanation line says what it chose, for example: "Two U-shaped courtyards with a 10 m lane; segments step from 4 storeys on the north to 8 on the south, corners 9."
- The search playback shows the ring opening up and the segments rising and dropping, with the sun glow.

## What it looks like

Screen this touches: the 3D view (proposed blocks) and the explanation line in the Blocks panel. There are no new controls.

## How we'll know it works

- [ ] On a lot of about 150 x 100 m with Perimeter block and Auto on, Auto can produce two U-shaped clusters with a gap between them, and says so.
- [ ] Each cluster shows several joined segments with at least two different heights.
- [ ] No segment goes above the zone cap, and floor area stays within 5% of the plain ring.
- [ ] Planning still feels instant, and the playback stays smooth.

## Out of scope

- Balconies, window and facade detail, and courtyard trees from the reference.
- Slab rows and podium towers keep how they work today.

## Estimated runs

- About 2 to 3.

## Status

Built on 26 Dec 2026 on PR 335. Auto tries a lane, a north opening, or both. On open test lots the north opening usually wins on sun.
