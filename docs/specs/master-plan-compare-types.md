# Feature: Auto compares block types at one floor area

## What it does

**Best type** sits first in the block type row. With it on, CityCut tries all four block types on the lot, not only the one you picked. Each type is grown to the same floor area, scored the same way, and the best one is built. The next best types sit beside it as options you can tap.

Kelvin's ask (28 Dec 2026): "there should be more than one type of optimized block dependent on massing volume etc". Asked what should set the block size, he chose "A floor area I set".

## What it looks like

Screens this touches: the Blocks panel on desktop and iPhone, the 3D view (whichever option is picked), and the search playback.

- **Floor area:** two linked fields, Floor space ratio and Floor area (m²). Setting either one updates the other and compares the types again. The ratio starts at about four fifths of what the zone's height limit allows, or 3:1 where the zone sets no height (*estimate*).
- **Options:** up to three rows, best first: type, form, floor space ratio, storeys, homes, and sunny walls (share of outside wall with 2 hours of winter sun). The best one is selected. Tapping another swaps the massing at once, because it is already worked out.
- **Smaller types:** a type that can't reach the floor area still shows, marked with what it reaches, for example "0.9:1 at most". A type too big for the floor area reads "at least". Neither wins, but both can be tapped. When no type reaches the floor area, the closest one is built and the note says so. A type that doesn't fit shows no row.
- **More than one of a type:** each type is compared by form (plain ring, low north wing, open courtyard, two courtyards, split, slim towers). When fewer than three types fit, a different form of the best type fills the spare row, if it has other homes or floor area.
- **Block type buttons:** pressing one still holds Auto to that type, as today.
- **New and saved parcels:** new parcels start on Best type. Saved parcels stay as they were until you press it.
- **Editing:** changing any other value, or moving a block, turns Auto off and keeps the type and storeys on screen.
- **Playback:** shows tries from every type, then settles on the winner.

## How the options are compared

1. Each layout Auto already tries gets the storeys it needs to reach the floor area, inside its type's usual height range (*estimates*, one table in the code): townhouses 2 to 3, perimeter 3 to 10, slabs 3 to 15, podium and tower 10 to 60. The zone's height limit comes first.
2. The housing clause is read again at that height, because setbacks change with storeys.
3. The score, out of 100:
   - Sun to homes, 27: share of outside wall with 2 hours of sun on 21 June, sampled at three heights. For towers this starts above the podium.
   - Homes per floor area, 27: apartment space over floor area. Townhouses count as 90% (*estimate*).
   - Sunlit open space, 17: full marks when a quarter of the lot has 2 hours of sun.
   - Low rise, 15: full marks when the block is no taller than it needs to be at half the lot covered.
   - Sun to neighbours, 14.
4. Floor area is not scored. It is the same for all, within 10% under or 15% over.

Checks that rule a type out: a courtyard under 12 m wide, a zone height limit too low for a tower, or stepped blocks more than 2 storeys over the type's range.

## What the trial showed

Tried on 16 real Melbourne sites, 380 to 17,800 m², at six floor areas from 1:1 to 7:1. Site outlines, buildings and roads came from Overture and OpenStreetMap, and zones from CityCut's own zone tiles. They are not Vicmap title lots.

- Comparing types with today's scoring makes podium and tower win on 8 of the 10 sites where it fits, even as a 3-storey podium over 91% of a General Residential lot, because floor area is scored.
- With the scoring above, the best type changed with floor area on 8 of the 14 sites that got an answer at those sizes.
- 34 of 61 answers had two or more types at the same floor area. In 11 of those 34, the top two were within 3 points.
- Changing the weights kept the same winner in 55 to 59 of about 61 cases. The lift and core changes in PR 346 kept it in 60 of 61.
- Barkly Square, from its map outline (47,800 m², 1.3 to 2 s): slabs at 1:1, a perimeter block at 2:1, podium and tower from 4.5:1.

Known weak answers:

- Sites as big as Barkly Square are treated as one block, so they get a single courtyard or slabs hundreds of metres long. Streets through the site are a separate feature.
- Townhouses never win. The score doesn't see private gardens or front doors.
- Tiny lots can get a tall thin slab: 14 storeys on 545 m² at 7:1.
- 4 to 6 storeys can be harder to fit than 7, because Clause 57 setbacks stop at 7 storeys.
- A 13 x 30 m lot in a Neighbourhood Residential zone got nothing at all.

## Zone on an empty lot

Auto reads the zone from buildings standing on the lot, so 9 of the 16 sites (mostly car parks and cleared sites) had no zone and no height limit. This changes the winner, so this feature also reads the zone from the nearest zoned buildings when the lot is empty, and says so in the explanation line.

## Speed

- All four types took 0.3 s on a typical test site and about 2 s on the slowest, on a cloud computer. Not measured on a phone.
- Leaving out neighbours too far away to shade the lot made today's Auto 2.3 times faster in the trial, with the same layout in all 64 runs. This ships with the feature.
- The comparison runs in slices of about 12 ms so the screen stays responsive. The last plan stays up, with "Comparing block types" showing, until all types are done. Barkly Square had a few longer slices, up to 0.1 s, and about 0.4 s to finish.

## How we'll know it works

- [ ] On a lot of about 50 x 60 m at 4.5:1 with no height limit, the panel shows three types with floor areas within 10% under or 15% over.
- [ ] Raising the floor area on the Brunswick test block from 1.5:1 to 4.5:1 changes the best type from perimeter block to podium and tower.
- [ ] A 3-storey zone never offers podium and tower, including on an empty lot.
- [ ] Tapping an option swaps the massing, numbers and exports at once.
- [ ] Holding Auto to one type gives the same layout as before this feature.
- [ ] On an iPhone the panel stays responsive while Auto runs, and three options fit without sideways scrolling.

## Out of scope

- Mixing types on one large lot, or cutting streets through it.
- New block types.
- Cost, parking and planning overlays.
- Wind as a score.

## Order of work

After PR 346 (lots, lifts and cores), which changes the same code. PR 336 (window gaps) reads the finished blocks and is not changed.

## Estimated runs

- About 4, then up to 2 polish rounds.
