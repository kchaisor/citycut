# Feature: NSW bus stops and routes from Transport for NSW

## What it does

For Sydney sites, the exploded axo's transport layer shows bus stops and bus routes from Transport for NSW's official data instead of OpenStreetMap. The data is fetched and baked into the site at build time, so the app never calls Transport for NSW or Overpass while you use it, and the API key never appears in the site.

## What it looks like

Screens this touches:

- **Exploded axo, Roads & transport layer (Sydney sites only):** bus stops as today, plus bus route lines drawn the same way Melbourne's routes already are.
- **Exploded axo transport note and Model details sources:** the bus source reads "Transport for NSW (CC BY 4.0)" instead of "OpenStreetMap via Overpass". The "needs an API key, so bus routes are not drawn" note goes away.

Melbourne sites do not change.

Sketch or screenshot:

<!-- drop a sketch or screenshot here -->

### How it works

1. **Key.** Kelvin registers a free Transport for NSW Open Data Hub account (Bronze plan: 60,000 requests a day, 5 a second) and adds the key as the GitHub Actions secret `TFNSW_API_KEY`. The key is used only by the build job and is never written to a file, log or the site.
2. **Bake.** A new build script, `npm run build:nsw-bus`, run by the Pages workflow before `vite build` and following the Melbourne `build:pt` pattern:
   - downloads Transport for NSW's static bus timetable data (GTFS) once per build
   - keeps bus stops (`stops.txt`) and route shapes (`shapes.txt` joined through `trips.txt` to `routes.txt`) inside the Greater Sydney bounds
   - writes two small PMTiles files to `public/` (stops and routes) plus a manifest recording the download date, feature counts, source and licence
3. **Runtime.** The exploded axo reads the baked files and clips them to the cut, exactly as Melbourne does. Overpass is no longer called anywhere in the app.
4. **Failure.** If the download fails in CI, the build keeps the last published files if they exist. If none exist, it ships without them and the app shows "Bus stops: not available". It never invents stops or routes.
5. **Attribution.** Transport for NSW open data is CC BY 4.0. Credit "Transport for NSW" in the transport note and the sources list.

## How we'll know it works

Observable checks on the real desktop view (1440×900):

- [ ] A Sydney CBD cut's exploded axo shows bus stops and bus route lines, and a few spot-checked stops match the Transport for NSW trip planner.
- [ ] The transport note and sources list credit Transport for NSW, and no OpenStreetMap or Overpass bus note remains.
- [ ] With the data files removed, the exploded axo shows "Bus stops: not available" and draws no bus stops.
- [ ] A Melbourne cut's exploded axo looks the same as before.
- [ ] The key does not appear anywhere in the built site or the CI logs.
- [ ] The browser makes no requests to overpass-api.de or the Transport for NSW API while a Sydney model loads.

## Out of scope

- Real-time positions, timetables, frequencies, or a route number on each line.
- Ferries and coaches. Trains and light rail stay on NSW Spatial Services as today.
- Sites outside Greater Sydney.
- Any change to Melbourne transport.

## Open question for Kelvin

- Draw bus routes as well as stops (recommended, since Melbourne does), or stops only?

## Estimated runs

- Before work starts: Kelvin adds `TFNSW_API_KEY` to the repo's GitHub Actions secrets.
- About 4 runs in one PR: build script and workflow wiring, app switch-over and Overpass removal, tests, then one desktop visual check plus `verify:ui`.
