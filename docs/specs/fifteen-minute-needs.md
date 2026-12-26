# Feature: 15-minute needs

## What it does

A **15-min needs** card shows how many walking minutes it takes to reach everyday needs from the site: food, health, schools, childcare, parks, public transport and everyday shops. It uses real places and real footpaths, not straight-line circles. The Drawing site plan shows walking-time bands and the places found.

Kelvin's ask (25 Dec 2026): add the reel's 15-minute needs sheets, after the data check in [Data for the missing urban analyses](https://claude.ai/artifact/NWbtk9HgyVg9L5WcxPtPbM).

## What it looks like

Screens this touches:

- **Analysis bar and right-hand column:** a **15-min needs** button after Walkability opens a card in the same style as the Walkability card.
- **Drawing site plan:** a needs overlay, shown only while the card is open.
- **3D model:** not touched.

Card, top to bottom:

1. **Site.** The cut centre by default. **Pick a building** and **Reset** work the same way as in Walkability.
2. **Summary.** A big number, for example "6 of 7 needs within 15 min", and one line: "Walking at 80 m a minute (4.8 km/h), along footpaths and streets."
3. **One row per need:** an icon, the name, the nearest place's name, its walking minutes, and a count within 15 minutes. For example: "Food · Woolworths Metro · 4 min · 3 within 15". A need with nothing within 15 minutes shows its nearest minutes in the warning colour, or "None within 20 min".
4. **Sources.** One line per source used, with its credit.

The seven needs and where each comes from:

| Need | Places counted | Source |
| --- | --- | --- |
| Food | Supermarkets, grocers, markets | Overture places |
| Health | GPs, medical centres, pharmacies, hospitals | Overture places. Hospitals from Vicmap or NSW Spatial Services |
| Schools | Primary and secondary schools | Vicmap or NSW Spatial Services |
| Childcare | Childcare and kindergartens | Vicmap (Vic) or Overture places (NSW) |
| Parks and play | Parks and playgrounds over 0.1 ha | Overture base land use |
| Public transport | Train and light rail stations, tram and bus stops | Overture base, plus state station layers |
| Everyday shops | Cafes, post offices, banks, libraries | Overture places |

Drawing overlay:

- Walking-time bands at 5, 10 and 15 minutes, as soft tints along the streets reached, clipped to the cut.
- Places as small icons, one tone per need, from the design tokens. Clicking one shows its name and walking minutes.
- Places beyond the cut are not drawn. Their rows on the card say "beyond the cut".

How the walk works: the walk uses the same street and path network as Walkability, loaded out to 1.2 km (15 minutes) around the site even when the cut is smaller. Motorways and rail are not walked. Each place joins the network at its nearest street point.

Data rules:

- Overture places with a confidence under 0.6, or marked closed, are left out.
- If a source doesn't answer, its needs say "Source didn't answer" and show no number. Schools fall back to Overture places, with the note "from Overture, may be incomplete".
- Outside Victoria and NSW, only Overture is used, and the card says so.

## How we'll know it works

Observable checks (tick these on the real desktop view, not implementation details):

- [ ] On the default Melbourne CBD cut, all seven needs show a nearest place and minutes, and the plan shows the bands and the icons.
- [ ] On a Parramatta cut, schools and stations come from NSW Spatial Services, and the sources line says so.
- [ ] Hand-check one row: the minutes on the card match the walk drawn on the plan, to within 1 minute.
- [ ] Picking a building moves the site, and the card and the overlay update.
- [ ] With the Vicmap layer blocked, schools fall back to Overture with the note, and nothing else changes.
- [ ] Closing the card removes the overlay.

## Out of scope

- Cycling or public transport travel times.
- How often services run (needs timetables, a later step).
- Opening hours, prices or the quality of a place.
- The 3D view, A3 sheets and Rhino or Illustrator export of the overlay.
- Ranking a site against other sites or cities.

## Overlap

This builds on the walk network from the open Walkability draft (#334). It uses the same Analysis bar, right-hand column and plan overlay as that draft and the window gaps, sky angle and vistas specs (#336). It should start after #334 is merged.

## Estimated runs

- 5 to 6 runs: one for the three place loaders with tests, one for the 1.2 km walk and the minutes, one for the card, one for the plan overlay and the screenshot, and one or two polish rounds.
