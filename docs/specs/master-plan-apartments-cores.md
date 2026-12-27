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

### Checked against the rules (27 Dec 2026, OK'd by Kelvin)

- Front door to stair (NCC 2025 D2D5, Specification 18): 12 m from 4 storeys up to 25 m effective height, where sprinklers are required (E1D6). 6 m in lower and taller buildings. The last door is taken as 1 m inside the near edge of the narrowest home.
- Stairs on every floor (D2D3): at least two once the top floor is more than 25 m above the ground floor. In stepped blocks each run of floors is checked at its own height.
- Between stairs (D2D6): at most 60 m where the 12 m distance applies, otherwise 45 m, and at least 9 m where the length allows.
- Window wall (VPP Clause 58.07 Standard D26): living room 3.3 m, or 3.6 m with two or more bedrooms, plus 3 m a bedroom and 0.2 m a wall (*guess*), with party walls shared between neighbours. That gives 3.5, 6.7, 10.2 and 13.4 m.
- Homes per lift: 40 from 10 storeys (NSW Apartment Design Guide 4F-1), 80 below (*guess*). No Victorian figure was found.
- Still estimates: home sizes, home depth, corridor, wing depths, lift core 8 × 6 m, stair core 6 × 3.5 m, 4 lifts at most, and the 2.7 m rise.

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
- Confirming core sizes, which no rule sets.

## Estimated runs

- About 3 to 4, after the edit-blocks work.
