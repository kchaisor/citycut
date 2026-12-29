# Feature: Cloudburst (rain flow and pooling)

## What it does

Shows where heavy rain would run across the ground and where it would pool, using the cut's terrain and buildings. You pick a storm size, and the plan draws the flow paths from thin to thick, plus the pools that fill up, shaded by depth. It is an indicative, worst-case map: there are no drains and no soaking in. This is the first pass of a cloudburst plan, like Copenhagen's.

Kelvin's ask (29 Dec 2026): "Cloudburst", one of the 13 site analysis methods in the post he sent. He picked it next.

## What it looks like

Screens this touches:

- **Analysis bar and right-hand column:** a new **Rain** button opens a Rain card, in the same style and accordion as the other cards. No other card fits it. The bar already holds nine analyses, so the label is kept short, and I will check that the bar does not wrap at 1280 px.
- **Drawing site plan:** flow lines and pools while the card is open.
- **3D model:** not touched in this version.

Card, top to bottom:

1. **Storm.** Pills: **25 mm** (heavy shower), **50 mm** and **100 mm** (cloudburst, default). This is rain over one hour, and it sets how full the pools get.
2. **Result.** A large line: "12 pools, deepest 0.6 m". Under it, the five largest pools, each with its area, its deepest point and the street or building it is nearest to.
3. **Your site.** Pick a building. One line then says, for example, "A flow path runs past the north side. Nearest pool 18 m away, 0.3 m deep." If none, it says "No flow path or pool within 10 m".
4. **Legend.** A flow scale, from "small" to "large" catchment, and a pool depth scale in three steps, under 0.1 m, 0.1 to 0.3 m and over 0.3 m.
5. **Note.** "Indicative only. No drains, pipes or soaking in, so it shows the worst case. Ground: <terrain source>."

How it's found:

- **Ground.** The cut's terrain grid, about 1.7 m apart on a 1 km cut. Buildings are walls: water cannot cross their footprints. Rain on a roof drops to the ground at the footprint's lowest edge.
- **Flow.** Each ground cell drains to its steepest downhill neighbour. Each cell's catchment is the area that drains through it. Lines are drawn where the catchment is over 500 m², thicker as it grows.
- **Pools.** Hollows are found by filling the ground to its spill level. Each hollow then fills with the storm's rain over its own catchment, as volume. If a hollow overflows, the extra water spills on downhill to the next hollow. Pools under 2 cm deep or under 10 m² are not shown.
- **Edges.** Water that reaches the cut edge leaves the map. The note says so.
- **No invented data.** If the cut has no terrain, the card says "No ground heights for this cut" and draws nothing.

Sketch or screenshot:

Reference: the "Cloudburst" sheet in the post Kelvin sent (13 site analysis methods, 17 Dec 2026). Method background: Copenhagen Cloudburst Management Plan (2012), which used 100 mm-type storms on terrain models.

## How we'll know it works

Observable checks (tick these on the real desktop view, not implementation details):

- [ ] On the Melbourne CBD at 1 km, the main flow line runs down Elizabeth Street toward Flinders Street, which follows the old Williams Creek.
- [ ] Going from 25 mm to 100 mm makes pools larger or deeper and never smaller.
- [ ] A picked building on a flow path says so on the card.
- [ ] A cut with no terrain shows the "No ground heights" note and nothing on the plan.
- [ ] A 1.4 km cut finishes in under 5 seconds, and the page stays responsive.
- [ ] Unit tests: a tilted plane gives one straight flow line and no pools. A bowl fills to the right depth for a given rain volume. A building blocks the flow.

## Out of scope

- Drains, pipes, kerbs, soil soaking, rain timing (a hydrograph), and river or sea flooding.
- Any flood overlay from councils or Melbourne Water.
- 3D water, Rhino or Illustrator export, and A3 sheets.

## Estimated runs

- 3 runs: one for the flow and pool maths with tests, one for the card and plan overlay with a screenshot, and one polish round. This is a bit more than the last two, because the pool filling needs care.
