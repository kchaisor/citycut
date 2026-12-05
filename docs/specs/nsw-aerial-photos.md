# Feature: NSW aerial photos for Sydney

## What it does

For Sydney sites, CityCut's satellite views use NSW Spatial Services' own aerial photos instead of Esri World Imagery. NSW imagery is newer and sharper over Sydney (around 10 cm per pixel in urban areas, compared with Esri's mixed sources), it comes from an official government source, and its licence is clear. Melbourne stays on Esri.

## What it looks like

Screens this touches:

- **Landing map, Satellite toggle (sites in NSW):** the photo layer behind the cut frame is NSW imagery.
- **Exploded axo, satellite ground (Sydney cuts):** the ground photo comes from NSW imagery.
- **Map attribution:** reads "© Spatial Services NSW" where NSW imagery is showing, instead of the Esri credit.
- **Model details sources list:** names NSW Spatial Services imagery for Sydney cuts.

Nothing else changes: same toggles, same layout, same zoom levels.

Sketch or screenshot:

<!-- drop a sketch or screenshot here -->

### The data

NSW Spatial Services "NSW_Imagery" map service on maps.six.nsw.gov.au. It is a free public, pre-tiled photo service in standard web map tiles, and needs no key. This container's network can't reach that host, so the details below are confirmed in the first run, before any work goes in:

- the tile address and that it uses the same tile scheme the app already uses for Esri
- that a browser on `kchaisor.github.io` is allowed to load the tiles (needed for the exploded axo, which reads the photo's pixels)
- the deepest zoom level available over Sydney
- the licence, expected to be CC BY 4.0 like the other Spatial Services layers CityCut already uses

### How it works

1. **Pick the source by region.** Sites inside NSW use NSW imagery and all other sites keep Esri, using the region check CityCut already makes for NSW mode.
2. **Landing map.** The satellite layer switches its tile source when the map is over NSW. The attribution changes with it.
3. **Exploded axo.** The satellite ground for Sydney cuts reads NSW tiles at the same zoom levels as now (15 down to 12).
4. **Failure.** If NSW tiles fail to load, fall back to Esri for that view and say so in the attribution and sources list ("NSW imagery unavailable, showing Esri"). It never shows a blank or made-up ground.
5. **Attribution.** Credit "© Spatial Services NSW" wherever NSW imagery is shown.

## How we'll know it works

Observable checks on the real desktop view (1440×900):

- [ ] On the landing map over Sydney with Satellite on, the photo is visibly NSW imagery: sharper, and matching the NSW SIX Maps viewer.
- [ ] Panning the landing map to Melbourne switches back to Esri, and the attribution changes with it.
- [ ] A Sydney cut's exploded axo shows NSW imagery on the ground, lined up with the roads and buildings.
- [ ] With NSW tiles blocked, Sydney falls back to Esri with the fallback note, and no blank ground appears.
- [ ] A Melbourne cut looks the same as before.

## Out of scope

- Victorian aerial photos for Melbourne. This could be a follow-up with the state's own imagery.
- Historical imagery, or choosing an imagery date.
- Using aerial photos as a texture on the 3D model ground.
- Exporting imagery inside `.3dm` or `.ai` files.

## Estimated runs

- About 3 runs in one PR:
  1. confirm the service details and switch the source by region, with tests
  2. fallback and attribution
  3. one desktop visual check plus `verify:ui`
- If the service doesn't allow browser loading (step 1), stop and come back to Kelvin. The landing map could still use it, but the exploded axo could not.
