# Feature: Facade sun

## What it does

Colours each building face, floor by floor, by the hours of direct sun its windows would get on 21 June from 9 am to 3 pm. You can see which floors and faces suit living rooms, and the card gives one number per building, so you can compare Blocks layouts side by side.

What exists today: Solar Study's Sun hours already tints walls, but as a fine grid of cells measured on the wall surface, with no per-floor reading and no numbers. Blocks Auto already scores facade sun, but only at one height (4.5 m) and only as part of the hidden Auto score. Facade sun builds on the Sun hours study rather than adding a new analysis button.

## What it looks like

Screens this touches: the Solar Study card, the 3D model (Perspective and Isometric), and the Blocks panel.

- **Solar Study card:** with Sun hours on, a new **Facade sun** pill sits beside Whole day / 9am–3pm. Turning it on sets the window to 9am–3pm on 21 Jun (you can still change the date).
- **3D:** each wall is split into floor bands (3.1 m floor to floor, or the block's own storey height) and segments about 3 m wide. Each band is one flat colour from the existing Direct Sun Hours scale, 0 to 6 h, measured 1 m above that floor, a little off the wall. Roofs and ground keep their usual Sun hours colouring. Thin lines mark the floor bands.
- **Benchmark line:** the legend marks 2 h and 3 h. These come from the NSW Apartment Design Guide, 4A-1: living rooms of at least 70% of apartments get 2 h (Sydney, Newcastle, Wollongong) or 3 h (rest of NSW) of direct sun from 9 am to 3 pm at midwinter, and no more than 15% get none. Victoria's apartment standards have no sun-hours rule for living rooms, so in Victoria the card labels both marks "NSW ADG, for reference".
- **Numbers on the card:** for the picked building (click; Shift-click adds), or all proposed blocks when the Blocks panel is open: "Facade at 2 h or more: 64% · 3 h or more: 48% · no sun: 9%", plus a small row by direction (N / E / S / W share of facade at 2 h or more).
- **Blocks panel:** one line under the existing numbers, "Facade sun, 21 Jun: 64% at 2 h+", which updates when the layout changes, so two layouts can be compared by switching between them.

## How we'll know it works

Open a 0.5 km cut at Southbank, Solar Study on, Sun hours on, Facade sun on.

- [ ] Walls show flat floor-by-floor bands in the Sun hours colours, and lower floors facing a tall neighbour read bluer than the top floors.
- [ ] North faces in an open street are mostly 5 to 6 h; south faces are 0 h.
- [ ] Clicking a building shows the three percentages and the N / E / S / W row on the card; Shift-click adds a second building to the totals.
- [ ] In Blocks, switching a parcel between two layouts changes the "Facade sun" line, and the bands in 3D follow.
- [ ] Turning Facade sun off brings back the existing wall colouring; turning Sun hours off removes both.
- [ ] Fast and High both finish without the page freezing; the legend footnote states the floor band and segment size used.

## Out of scope

- Changing how Blocks Auto scores layouts (it keeps its current facade score).
- Real windows or apartment layouts; the bands assume a window on every floor of every face.
- Reflected light, daylight factor or sky view (sky angle and window gaps cover some of that).
- The Drawing site plan and exports (a later step if useful).
- Any new Victorian standard.

## Estimated runs

- About 3 runs (floor-band sampling in the existing sun-hours worker, 3D bands and legend marks, card and Blocks numbers with tests), then up to 2–3 polish rounds.

## Kelvin's call (30 Dec 2026): calm pass/fail

Kelvin picked the calm look over the full gradient. With Facade sun on, only the picked buildings (or else the proposed blocks, or else every building in the cut) are coloured, in three tones: 3 h or more, 2 to 3 h, and under 2 h. Their roofs stay plain, every other building keeps its white massing, and the ground is not coloured. The card's legend is the three tones with each one's share of facade.
