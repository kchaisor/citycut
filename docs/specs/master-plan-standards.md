# Feature: Victorian housing standards in Auto layout

## What it does

When Auto layout is on in the Blocks panel, CityCut reads the parcel's planning zone and the chosen storeys, picks the Victorian standard that applies (Clause 55 up to 3 storeys, Clause 57 for 4 to 6 storeys in Mixed Use, Residential Growth and Housing Choice and Transport zones, Clause 58 for 7+ storeys or apartments in commercial and city zones), and shapes the blocks to that clause's numbers.

- Setbacks: Clause 55 front 4 m (6 m beside a neighbour) and side or rear 1 m + 0.3 m per metre from 3.6 m to 6.9 m + 1 m per metre above; Clause 57 front 4.5 m, side street 3 m, side and rear 4.5 m, south boundary 6 m then 12 m above 13.5 m.
- Site coverage cap: 60% Neighbourhood Residential and Township, 65% General Residential, 70% Residential Growth, Mixed Use, Housing Choice and Transport, and Clause 57. Clause 58 has none.
- Height: storeys capped to the zone default (Neighbourhood 2, General 3, HCTZ 3 or 4, Residential Growth 4), with the large-site step up at 1,000 m² and 20 m frontage.
- Separation: 9 m between buildings under Clause 57. Clause 58 keeps our own tower spacing.
- Depth: about 18 m for slabs (Parti's inference, not a rule).
- The why line names the clause and zone, e.g. "Clause 57 in Residential Growth: 4.5 m setbacks, 70% coverage."

## What it looks like

Screens this touches: Blocks panel (why line only, no new controls).

## How we'll know it works

- [ ] A General Residential lot gets 3 storeys or fewer, 65% coverage or less, and stepped side setbacks.
- [ ] A Residential Growth lot at 5 storeys shows Clause 57, 4.5 m setbacks and 9 m between buildings.
- [ ] A Capital City lot keeps tower spacing and says Clause 58 sets no number.
- [ ] Turning Auto off or a parcel with no zone keeps today's typical sizes and says so.

## Out of scope

- Zone schedules and overlays that change these defaults.
- Overshadowing, overlooking and daylight to neighbours' windows.
- NSW rules.

## Estimated runs

- About 2.

Source: Victoria Planning Provisions clauses 55, 57 and 58 (as updated by VC330), read by Kelvin's Parti project on 25 Dec 2026.
