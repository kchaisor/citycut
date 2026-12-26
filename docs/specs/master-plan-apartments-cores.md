# Feature: Apartment fit, lift and stair cores in Blocks

## What it does

Each proposed block shows how many homes fit inside it, and where its lift and stair cores go. Auto weighs apartment efficiency together with sun when it picks segment sizes. The rules are taken from what the Parti app does.

## Where the numbers come from

These figures come from Parti's reports, as relayed on 26 Dec 2026. I couldn't read Parti's code (kchaisor/parti), because this project only has access to the CityCut repo. Anything marked *guess* is Parti's own placeholder, which Kelvin hasn't confirmed.

- Smallest home sizes: studio 37 m², 1-bed 50 m², 2-bed 70 m², 3-bed 90 m² (*guess*). The mix and the minimums can be changed in the panel.
- Wing depth and corridor: double loaded (homes on both sides of a corridor) from 12.5 m deep, single loaded from 7 m. The corridor is 1.5 m wide.
- Windows: a home only counts where its living room and every bedroom can sit on an outside wall.
- Cores: each block has a lift core with fire stairs running straight down through it. More stairs are added until every front door is close enough to one. Lift and stair sizes, the number of lifts, the stair-distance limit and the 2.7 m core rise above the roof are all *guesses*. The stair distances came from search snippets of the National Construction Code, without the sprinkler allowances, so they need checking against the code itself.
- Until Kelvin confirms them, all of these live in one table in the code, labelled as guesses, and the panel shows a small "sizes are estimates" note.

## What it looks like

Screens this touches: the 3D view (proposed blocks), and the Blocks panel on desktop and iPhone.

- Cores: drawn as darker boxes rising 2.7 m above the roof, so they read clearly in 3D and in the drawing.
- Selected block card (from the edit spec): homes by type (for example "6 studios, 18 one-bed, 12 two-bed"), apartment space as a share of floor area, and the number of lifts and stairs.
- Parcel totals: homes and apartment space are added to footprint, floor area and FSR.
- Auto's explanation line, for example: "…segments sized for 94% apartment space, 2 cores per U".

## How Auto trades sun against apartments

- Apartment efficiency (net apartment space ÷ floor area) becomes a fifth score next to fit, sun, facade and neighbours.
- It gets the same weight as the facade sun score (0.3), and the other weights shrink to make room, so sun still decides between layouts that fit homes about equally well.
- Segment and split lengths are rounded so homes and cores fit whole: no home crosses a cut, and a small segment that one stair can serve stays whole. This follows Parti's auto-split, where splitting cost up to 3% of apartment space.

## When you edit a block by hand

- Moving a block: its homes and cores move with it.
- Changing height: homes are counted again per floor, and cores grow or shrink with the block.
- Resizing: homes and cores are re-fitted straight away. If the block gets too thin for single-loaded homes (under 7 m), the card says "Too thin for homes" and counts 0.
- Deleting a block removes its homes and cores.

## How we'll know it works

- [ ] Every proposed block shows its cores in 3D, and the drawing shows them too.
- [ ] The selected block card and the parcel totals show homes by type and apartment space %.
- [ ] Changing the home sizes in the panel changes the counts.
- [ ] Auto's explanation line mentions apartment space, and a layout that wastes space loses to a similar one that doesn't.
- [ ] Hand edits re-fit homes and cores at once.
- [ ] Every guessed figure is marked in the code and shown as an estimate in the panel.

## Out of scope

- Drawing individual apartment floor plans or room layouts.
- Accessible-home quotas, car parking and services risers.
- Confirming NCC distances and core sizes. That needs the code itself, or Kelvin's numbers.

## Estimated runs

- About 3 to 4, after the edit-blocks work.
