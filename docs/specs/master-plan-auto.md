# Feature: Auto layout for master plan blocks

## What it does

Each block type in the Blocks panel gets an **Auto** switch. With Auto on, CityCut tries several layouts for the parcel and keeps the one that suits the site best. It looks at streets, sun and neighbours, and uses depths and heights that suit the building type. You can still change any setting by hand afterwards, which turns Auto off for that parcel.

Kelvin's ask (25 Dec 2026): the forms should follow site conditions like in the reference reel, and solar access should shape a multi-res block differently from a tower.

## What it looks like

Screens this touches:

- **Blocks panel:** an Auto switch under Block type (on by default for a new parcel), and one line under the numbers that says why this layout won, for example "Bars run east–west for north light; courtyard gets 3.1 h of sun on 21 June."
- **3D, plan, sun, wind and exports:** unchanged. They draw whatever layout was picked.

How each option is scored (the same Melbourne sun model the Solar Study uses, on 21 June, 9 am to 3 pm):

1. **Streets:** edges that face a road get buildings built up to the setback line. Edges that face neighbours keep the gap.
2. **Sun to open space:** hours of direct sun on courtyards and gardens. Aim for at least 2 hours on half the area.
3. **Sun to neighbours:** how much new shadow lands on neighbouring buildings and public open space, compared with the site left empty.
4. **Fit:** floor area reached against the storeys you set, so Auto doesn't win by building less.

What each type tries:

- **Townhouses and slab rows (multi-res):** bars turned so the long faces look north (east–west bars), then rotated to the street grid when that scores better; depth 12–18 m; rows spaced so the row behind still gets winter sun.
- **Perimeter block:** courtyard open or lower on the north side. The north wing steps down (for example 4 storeys north, 8 south), with gaps that let sun into the courtyard.
- **Podium and tower:** slender towers (floorplate about 25–35 m, longer side east–west) placed towards the south of the parcel so their shadow falls on their own podium or the street, not on open space. Towers are spaced so they don't shade each other's podium roofs.
- **Neighbours:** next to buildings under 4 storeys, the nearest wing or tower steps down.

## How we'll know it works

- [ ] On a square parcel with slab rows on Auto, the bars run east–west and the line under the numbers says why.
- [ ] A perimeter block on Auto has a lower north wing, and its courtyard gets more sun on 21 June than the same block with Auto off.
- [ ] A podium tower on Auto sits towards the south of the parcel.
- [ ] Changing storeys by hand turns Auto off, and the layout stays as it was.
- [ ] A parcel of about 120 × 90 m picks its layout in under 2 seconds.

## Out of scope

- Planning controls (heights, overshadowing rules, ResCode), which would be guesses without the data.
- Wind comfort as a scoring rule.
- Showing every option side by side.
- Dragging single buildings.

## Estimated runs

- About 6 runs (layout options, sun scoring, the street and neighbour rules, panel, tests), then up to 2–3 polish rounds.
