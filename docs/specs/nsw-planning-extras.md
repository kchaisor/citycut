# Feature: More NSW planning layers on the Sydney site plan

## What it does

Sydney cuts gain five more planning layers from the NSW planning maps CityCut already reads zoning, height of building, floor space ratio and heritage from: minimum lot size, land reserved for acquisition, flood planning, acid sulfate soils and active street frontages. Each can be switched on in the Drawing site plan and is included in exports, so the main site constraints show on one sheet.

## What it looks like

Screens this touches:

- **Drawing → Site plan (Sydney cuts):** the new layers draw with the existing zoning, height and FSR layers.
  - **Minimum lot size:** a label per area, for example "MLS 450 m²", styled like the FSR labels.
  - **Land reserved for acquisition:** a hatched outline with its type, for example "Local road".
  - **Flood planning:** a tinted area.
  - **Acid sulfate soils:** an outline labelled by class, 1 to 5.
  - **Active street frontages:** a thick line along the affected street edges.
- **Display panel, Scene layers (Drawing):** one row per new layer, using the same switches as the existing NSW layers. All new layers start off, so current drawings don't change.
- **Hover:** each area shows its planning instrument and value, the same way zoning does now.
- **Model details sources list:** one row per layer with its status and count, credited to NSW Department of Planning.
- **Exports (PNG, `.ai`, `.3dm`):** the layers that are on are included, on their own named layers in `.ai` and `.3dm`.

Melbourne cuts do not change.

Sketch or screenshot:

<!-- drop a sketch or screenshot here -->

### The data

All from the NSW Department of Planning map services on mapprod3.environment.nsw.gov.au (checked 5 Dec 2026). No key is needed, and the server allows browser requests from any site (`Access-Control-Allow-Origin: *`).

| Layer | Service and layer | Key fields |
|---|---|---|
| Minimum lot size | EPI_Primary_Planning_Layers / 4 | `LOT_SIZE`, `UNITS`, `EPI_NAME` |
| Land reserved for acquisition | EPI_Primary_Planning_Layers / 3 | `LRA_TYPE`, `AUTHORITY`, `EPI_NAME` |
| Flood planning | Hazard / 1 | `LAY_CLASS`, `EPI_NAME` |
| Acid sulfate soils | Protection / 1 | `LAY_CLASS` (class 1–5), `EPI_NAME` |
| Active street frontages | Development_Control / 4 | `LAY_CLASS`, `EPI_NAME` |

### How it works

1. **Fetch.** Each layer is added to the existing NSW planning layer list and fetched with the cut's bounds, through the same request code, conversion to the map's coordinates and paging as zoning and height of building.
2. **Fewer requests.** These layers only load the first time you switch one on, not on every model load. That keeps model loading at today's request count and adds no new 429 risk.
3. **Draw.** The new layers use new colour and line tokens in `src/colours.css` and `src/drawing-style.css`, listed in THEME.md. No new hex values go in the app.
4. **Failure.** If a layer fails or times out, its row says "not available" and nothing is drawn for it. Other layers carry on. Nothing is invented.
5. **Missing coverage.** Some councils don't map flood planning or active frontages. An empty result shows "None in this cut", not an error.
6. **Attribution.** CC BY 4.0, NSW Department of Planning, Housing and Infrastructure, the same as the existing planning layers.

## How we'll know it works

Observable checks on the real desktop view (1440×900):

- [ ] On a Pyrmont or Ultimo cut, switching on each new layer draws it in the right place, and a few spot checks match the NSW Planning Portal spatial viewer.
- [ ] Hovering an area shows its value and planning instrument.
- [ ] With every new layer off, the site plan looks exactly as it does today, and model load makes no extra requests.
- [ ] A cut with no flood planning mapped shows "None in this cut" for that layer.
- [ ] A PNG and an `.ai` export include the layers that are on, and the `.ai` has them on separate named layers.
- [ ] A Melbourne cut looks the same as before.

## Out of scope

- Bushfire prone land. It comes from the Rural Fire Service, not these planning maps, so it would be its own spec.
- Showing these layers in the 3D model view or on the exploded axo.
- The other planning layers on the same services (landslide risk, airport noise, obstacle limitation surface, riparian lands, scenic protection, biodiversity, wetlands, key sites, urban release areas and so on). They're easy to add later once this pattern is in place.
- State environmental planning policy (SEPP) maps.
- Interpreting what a constraint means for a design. CityCut shows the mapped data only.

## Before work starts

- Confirm the Hazard, Protection and Development_Control services carry the same CC BY 4.0 licence as the primary planning layers CityCut already uses.

## Estimated runs

- About 4 runs in one PR:
  1. layer fetch, tokens and tests
  2. drawing, hover and Display panel rows
  3. exports
  4. one desktop visual check plus `verify:ui`
