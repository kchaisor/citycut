# Feature: NSW State Heritage Register on the Sydney site plan

## What it does

Sydney cuts show items on the NSW State Heritage Register as a separate layer, on top of the local (LEP) heritage CityCut already shows. Clicking an item shows its name, address, listing number and listing date, with a link to its Heritage NSW record. This tells you at a glance which buildings and places on the site are state-listed rather than only locally listed.

## What it looks like

Screens this touches:

- **Drawing → Site plan (Sydney cuts):** state-listed curtilages drawn as an outline with a hatch that is clearly different from the LEP heritage hatch, plus a small "SHR" tag with the listing number, styled like the existing planning labels.
- **3D model (Sydney cuts):** buildings inside a state-listed curtilage get the same heritage marker LEP items get now, if there is one. There is no new 3D styling.
- **Building or ground card:** a "State heritage" block with the item name, address, listing number, listing date and a "Heritage NSW ↗" link, shown only when the clicked spot falls inside a listing.
- **Display panel, Scene layers (Drawing):** a "State heritage" row, on by default because it's a key constraint and is fetched with the existing heritage layer.
- **Model details sources list:** a "State Heritage Register" row with its status and count, credited to Heritage NSW.
- **Exports (PNG, `.ai`, `.3dm`):** included when the layer is on, on its own named layer in `.ai` and `.3dm`.

Melbourne cuts do not change.

Sketch or screenshot:

<!-- drop a sketch or screenshot here -->

### The data

Heritage NSW "Heritage" map service on mapprod3.environment.nsw.gov.au, layer 6 "State Heritage Register" (polygons). Checked 5 Dec 2026:

- No key, and the server allows browser requests from any site (`Access-Control-Allow-Origin: *`). Up to 10,000 records per request.
- Fields: item name, address, LGA, listing number, listing date, Heritage NSW item id and type (built, landscape and so on). Recently updated.
- Sydney CBD and The Rocks (about 2.3 × 2.8 km) return 343 listings, for example "Russell Hotel and shop, 143–143a George Street The Rocks, SHR 01575" and "Parliament House, Macquarie Street, SHR 01615".

### How it works

1. **Fetch.** Add the layer to the existing NSW planning layer list and fetch it with the cut's bounds, through the same request code and coordinate conversion as LEP heritage. One request per model load, alongside the existing heritage request.
2. **Draw.** Use new colour and line tokens in `src/colours.css` and `src/drawing-style.css`, listed in THEME.md. No new hex values go in the app.
3. **Card.** Clicking inside a listing adds the State heritage block. The link opens the item's Heritage NSW record, built from the item id. The link format is confirmed against a live record in the first run.
4. **Overlap with LEP heritage.** Many places are listed both locally and on the state register. Both outlines draw, and the card shows both blocks. The two are never merged or deduplicated.
5. **Failure.** If the request fails, the row says "not available" and nothing is drawn. LEP heritage and every other layer carry on. Nothing is invented.
6. **Attribution.** Credit "Heritage NSW" in the sources list and the card. The licence is confirmed before shipping (expected CC BY 4.0, like the other NSW planning data).

## How we'll know it works

Observable checks on the real desktop view (1440×900):

- [ ] On a The Rocks or CBD cut, state-listed items show with their SHR tags, and a few spot checks match the State Heritage Inventory.
- [ ] Clicking a state-listed building shows the State heritage block, and its Heritage NSW link opens the right item.
- [ ] A place listed both locally and on the state register shows both outlines and both card blocks.
- [ ] Turning the layer off removes it from the drawing and from exports.
- [ ] A Melbourne cut looks the same as before.

## Out of scope

- Aboriginal places and other restricted listings. They are sensitive and need a separate decision.
- Interim heritage orders, section 170 registers, World Heritage areas and the other layers on the same service.
- Heritage significance text, photos or statements of significance from the inventory.
- Victorian Heritage Register for Melbourne. That would be its own spec.

## Estimated runs

- About 3 runs in one PR:
  1. layer fetch, tokens, card block and tests
  2. drawing, Display row and exports
  3. one desktop visual check plus `verify:ui`
