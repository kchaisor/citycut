# Feature: Missing bike links

## What it does

A **Bike links** card shows the bike network in the cut by type, and marks where it is missing. It finds short breaks between bike routes and main roads with no bike lane. The Drawing site plan shows the network and the gaps.

Kelvin's ask (25 Dec 2026): add the reel's missing bike links sheet. Victoria no longer publishes its planned bike network, so "missing" means gaps in what is already built, not against a plan.

## What it looks like

Screens this touches:

- **Analysis bar and right-hand column:** a **Bike links** button opens a card in the same style as the Walkability card.
- **Drawing site plan:** a bike overlay, shown only while the card is open.
- **3D model:** not touched.

Card, top to bottom:

1. **Network.** Kilometres of bike network in the cut, split by type: off-road path, protected lane, painted lane, shared or quiet street. Shown as a single stacked bar with a legend.
2. **Main roads with a lane.** A percentage, for example "38% of main road length has a bike lane", where main roads are primary, secondary, tertiary and trunk roads.
3. **Breaks.** A count, for example "7 breaks under 150 m". A break is where two bike routes end within 150 m walking distance of each other with no bike link between them.
4. **Sources.** One line per source used, with its credit.

Drawing overlay:

- The bike network, one line style per type, from the design tokens.
- Main roads with no bike facility, as a muted dashed line.
- Each break as a short line in the warning colour between the two ends, with its length, for example "60 m".
- Clicking a break or a road shows its street name and length.

Where the data comes from:

| Area | Source | What it adds |
| --- | --- | --- |
| Everywhere | Overture transport (already loaded) | Off-road bike paths and shared paths |
| Melbourne, Geelong, Ballarat, Bendigo | DTP Bicycle Infrastructure Network | On-road lanes, protected and painted |
| City of Melbourne | City of Melbourne bicycle routes | Lane detail by lane type (2021) |
| NSW | Transport for NSW Infrastructure Cycleway Data | On-road lanes and paths |

Data rules:

- Where only Overture covers the cut, the card says "Off-road paths only. On-road lanes aren't published here" and doesn't show the main roads percentage.
- If a source doesn't answer, the card says which one, and shows only what the other sources give. Nothing is guessed.

Still to check in the first run (needs two hosts allowed in this workspace, Vic and NSW transport open data):

- Whether both state files can be read from the browser, and their size. If a file is too big or blocks browser reads, a cut-down copy would be hosted with the app and refreshed monthly. That would need your OK before it is set up.

## How we'll know it works

Observable checks (tick these on the real desktop view, not implementation details):

- [ ] On the default Melbourne CBD cut, the card shows all four network types, the main roads percentage and the breaks, and the plan matches.
- [ ] On a Parramatta cut, on-road lanes come from Transport for NSW, and the sources line says so.
- [ ] Hand-check one break: the two ends really are within 150 m with no bike link between them.
- [ ] On a cut outside the state networks, the card shows the "Off-road paths only" note and no percentage.
- [ ] Closing the card removes the overlay.

## Out of scope

- Planned or proposed routes (no current Victorian source).
- Bike travel times, slopes, traffic volumes or bike counts.
- Bike parking and share-bike docks.
- The 3D view, A3 sheets and Rhino or Illustrator export of the overlay.

## Overlap

It uses the same Analysis bar, right-hand column and plan overlay as the open Walkability draft (#334) and the window gaps, sky angle and vistas specs (#336). It doesn't depend on their code.

## Estimated runs

- 4 to 5 runs: one to check and load the two state sources with tests, one for the network types and the gap finding, one for the card and the plan overlay with the screenshot, and one or two polish rounds.
