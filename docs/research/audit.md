# CityCut technical audit

Audited at `a5effca` (30 Dec 2026), which was `origin/main` at the time. Research only; no code was changed.

**How to read the evidence**

- **Measured**: taken from `/workspace/citycut-perf-plan/`. The site is Pyrmont NSW (−33.8705, 151.1945), 1.5 km cut.
- **Code**: read directly in the cited file. Line numbers are for `a5effca`.
- **Derived**: arithmetic on the two above, with the working shown. Not measured.

**Limits of the measurements**

- `pyrmont-headless.json` was captured on 26 Nov 2026 against production, with the build commit recorded as "unknown". It predates #328 (17 Dec: 4x multisampling, 2x pixel ratio at rest, tighter ambient occlusion) and #316 (25 Dec: Overture release cached). It also predates every analysis added since 26 Dec.
- It ran in headless Chrome on SwiftShader, a software renderer. Its frame times say nothing about a real GPU. Request, byte, triangle and geometry counts are usable.
- It used `?qa=1`, which skips the intro animation. Section 5.2 explains why this understates draw calls for a normal visitor.
- No profile of current `main` exists. This worktree has no `node_modules` or `dist`, so the app was not built or run, and no finding below was reproduced in a browser.

**Product scope.** CityCut cuts a frame out of a city and gives an early-stage architectural context model, a site plan, site analyses, and Rhino and Illustrator exports. `README.md` calls it "a study tool" and "not a survey". Victoria and NSW have dedicated data; everywhere else uses global sources only (`src/lib/region.ts:67`).

---

## 1. Stack & Build Overview

### Versions

Resolved versions from `package-lock.json`; ranges are in `package.json`.

| Area | Package | Resolved |
|---|---|---|
| UI | react / react-dom | 19.3.0 |
| Build | vite / rollup / esbuild | 7.3.7 / 4.63.4 / 0.28.2 |
| Language and tests | typescript / vitest / playwright | 5.9.3 / 3.2.7 / 1.64.0 |
| 3D | three | 0.180.0 |
| 3D React layer | @react-three/fiber / drei / postprocessing | 9.8.1 / 10.7.9 / 3.2.2 |
| Post effects | postprocessing / n8ao (transitive) | 6.39.5 / 2.0.1 |
| Ray acceleration | three-mesh-bvh | 0.8.3 |
| 2D map | maplibre-gl | 5.24.0 |
| Tiles | pmtiles / @mapbox/vector-tile / pbf | 4.5.0 / 3.0.0 / 5.1.2 |
| Polygon maths | polygon-clipping / clipper-lib / rbush | 0.15.7 / 6.4.2 / 4.0.1 |
| Projection | proj4 | 2.22.0 |
| Sun position | suncalc | 2.0.2 |
| Rhino files | rhino3dm | 8.35.0 |
| PDF and `.ai` output | pdf-lib | 1.17.1 |
| Terrain image decode | @jsquash/webp | 1.5.0 |

Not used: Leaflet, Turf and deck.gl are not dependencies. `earcut` 3.2.3 is in the lockfile but is not a direct dependency; `buildCity.ts` and `groundRoads.ts` triangulate through three's `ShapeGeometry`, `ExtrudeGeometry` and `ShapeUtils`.

### Bundle and chunks

- `vite.config.ts:19` defines one manual chunk, `maplibre`. The model page is lazy-loaded (`src/App.tsx:114`, `:124`). Exporters load on demand (`src/lib/download.ts:78-214`).
- The Rhino WASM is fetched only when needed (`src/lib/rhinoLoader.ts:18`). Its size does not appear in the capture.
- `base` is `/citycut/` for GitHub Pages. Vercel builds with `--base=/` (`vercel.json`).

Measured transfer sizes from the 26 Nov production build:

| File | Bytes |
|---|---|
| `ModelPage-*.js` | 527,059 |
| `index-*.js` | 404,185 |
| `maplibre-*.js` | 290,672 |
| `webp_dec-*.wasm` | 48,738 |
| `index-*.css` | 35,824 |
| `maplibre-*.css` | 10,020 |

The three JavaScript files total 1,221,916 bytes. Current sizes are unknown.

### WebGL and WebGPU

WebGL only. `Scene3D.tsx:3500-3513` mounts a react-three-fiber `<Canvas>` with its default WebGL renderer. No WebGPU renderer is used on `main`. Lost-context recovery exists (`WebGlContextWatch.tsx`, `Scene3D.tsx:3457-3499`).

### Workers and WASM

| Worker (`src/lib/`) | Job |
|---|---|
| `comBuildingHeights.worker.ts` | Match City of Melbourne heights to footprints |
| `sunHoursGround.worker.ts` | Ground sun hours |
| `sunHoursDirectAssess.worker.ts` | Roof and wall sun hours |
| `sunStudyShadows.worker.ts` | Plan sun-study shadows |
| `viewshed.worker.ts` | Viewshed walk |
| `streetNetwork.worker.ts` | Through-movement |
| `cloudburst.worker.ts` | Rain flow |
| `massingParse.worker.ts` | Parse imported `.3dm` files |

WASM is used in two places: WebP decoding for terrain, and rhino3dm. **City geometry building, road polygon unions and contour-to-ground interpolation have no worker** (section 5.1).

### Documentation drift

`README.md` disagrees with the code in ways that matter to anyone relying on it:

| README says | Code does |
|---|---|
| Trees are instanced glTF archetypes | Merged icosahedron crowns and cylinder trunks (`treeMassing.ts:35-45`, `:114-210`). Nothing in `src/` imports `src/assets/trees/*.gltf` |
| 3D ground stays the Mapterhorn height grid | Vicmap or NSW contours replace it where available (`App.tsx:815-816`, `:859`) |
| Frame side 0.25–1.4 km, about 2 km² | Up to 2 km and 4 km² (`content/constants.ts:6-9`) |
| Heights: tag, levels × 3, else 9 m | Eight-tier cascade (`buildingHeightResolve.ts:12-32`) |
| Tree infill at 7 m, 3 m dedupe | 13 m infill, and at least 11 m dedupe for Vicmap trees (`treeTiers.ts:5-8`) |

---

## 2. Data Sources & Loading Pipeline

### Sources

**Global**

| Data | Endpoint | Code |
|---|---|---|
| Buildings (z14) | `tiles.overturemaps.org/{release}/buildings.pmtiles` | `overtureBuildings.ts`, `overtureRelease.ts:32` |
| Roads, rail (z14) | `…/transportation.pmtiles` | `overtureTransportation.ts` |
| Water, green, OSM trees (z13) | `…/base.pmtiles` | `overtureBase.ts:33` |
| Places | `…/places.pmtiles` | `needsSources.ts:44` |
| Overture release lookup | `stac.overturemaps.org/catalog.json` | `overtureRelease.ts:10` |
| Terrain (Terrarium WebP, 512 px) | `tiles.mapterhorn.com/{z}/{x}/{y}.webp` | `terrain.ts:36`, `fetchTerrain.ts` |
| Basemap | `tiles.openfreemap.org/styles/dark` | `content/constants.ts:21` |
| Satellite | Esri World Imagery | `content/constants.ts:29` |
| Place search | Nominatim | `nominatim.ts:40` |
| Landmarks | Baked JSON, then `query.wikidata.org/sparql` | `wikidataLandmarks.ts:24`, `shared/wikidataLandmarks.js:4` |
| NSW buses | `overpass-api.de` | `nswTransport.ts:17` |
| Wind fallback | `archive-api.open-meteo.com` | `windFetch.ts:4` |

**Victoria**

| Data | Endpoint | Code |
|---|---|---|
| Measured heights (2023 footprints) | City of Melbourne open data | `comBuildingHeightsApi.ts:5` |
| Completed-development floors | City of Melbourne Development Activity Monitor | `comDevelopmentFloors.ts:9-10` |
| Street trees | City of Melbourne urban forest | `comTrees.ts:17` |
| Urban trees | `Vicmap_Vegetation_Tree_Urban` | `vicmapTrees.ts:16` |
| Contours, metro 1–5 m and state 10–20 m | Vicmap Elevation | `vicmapContours.ts:19`, `:22` |
| Parcels | `Vicmap_Parcel` | `vicmapSiteParcel.ts:8` |
| Zones, overlays, heritage, address | `opendata.maps.vic.gov.au` WFS | `useCascade.ts:133`, `buildingPopupLookup.ts` |

**NSW** (all in `sources/nsw.ts`): Spatial Services lots, easements, road corridors, centrelines, railways, stations, water and 2 m contours; planning layers for zoning, height of building, floor space ratio, heritage and flood; City of Sydney 1 m contours. There is **no measured building-height source** (`sources/registry.ts:65`) and no NSW tree inventory.

**Pre-baked files.** GitHub Pages serves building-use enrichment, trees, public transport and landmarks. `public/wind/stations/` holds one JSON per weather station.

| File | Size | Basis |
|---|---|---|
| `trees.pmtiles` | 76,201,110 bytes | `curl-sources.json` |
| `wikidata-landmarks.json` | 1,010,067 bytes raw, 119,279 transferred | `curl-sources.json` |
| `building-enrichment.pmtiles` (committed fallback) | 3,885,131 bytes | `public/building-enrichment-manifest.json` |
| `pt-metro-lines.pmtiles` / `pt-metro-stops.pmtiles` | 1,789,287 / 403,192 bytes | `public/` |
| `wind/australia-tmyx.json` | 225,540 bytes | `public/wind/` |

PMTiles archives are read by byte range, so the archive size is not the download size.

**User imports.** Rhino `.3dm` only (`useImportedMassing.ts:131`): 500 MB a file, 20 models, 2 million triangles in total (`massingImport.ts:20-28`). Files are kept in IndexedDB (`massingStore.ts`). OBJ, GLB and glTF cannot be imported or exported; no such loader or exporter exists in `src/`.

### Measured payload

`pyrmont-headless.json` recorded 91 requests and 13,927,498 bytes.

| Group | Requests | Bytes | Share |
|---|---|---|---|
| Overture transportation | 6 | 3,577,612 | 25.7% |
| Overture base | 4 | 2,773,514 | 19.9% |
| NSW Spatial Services | 30 | 2,309,958 | 16.6% |
| App files | 15 | 1,827,735 | 13.1% |
| Basemap (OpenFreeMap) | 11 | 1,189,587 | 8.5% |
| Overture buildings | 6 | 952,392 | 6.8% |
| City of Sydney contours | 1 | 454,744 | 3.3% |
| Terrain | 4 | 324,480 | 2.3% |
| NSW planning | 4 | 307,388 | 2.2% |
| Wikidata | 3 | 122,474 | 0.9% |
| Fonts | 4 | 86,195 | 0.6% |

The capture files the NSW, basemap and font rows under "other"; they are split here by host from its request list. "App files" is the capture's own label: it includes 489,641 bytes for a `blob:` script and 18,834 bytes of enrichment data from Pages.

Overture alone is 7,303,518 bytes, or 52%. The two largest single reads are a 1,480,337-byte base range and a 1,416,965-byte transportation range.

### Load order

`createModel()` (`App.tsx:406`) runs in four stages:

1. **Name lookup.** If the cut has no label, it awaits reverse geocoding before any data request starts (`App.tsx:468`).
2. **Fourteen parallel tasks** behind one `Promise.all` (`App.tsx:693-723`).
3. **Main-thread assembly**: enrichment, zones, trees, contour ground, heights (`App.tsx:761-855`).
4. **Site parcel lookup**, for a searched address, awaited after everything else (`App.tsx:950`).

### Caching

- **Archive range reads bypass the HTTP cache.** `enrichmentPmtilesSource.ts:51` sends `cache: "no-store"`. This class reads the Overture buildings (`overtureBuildings.ts:293`), transportation (`overtureTransportation.ts:122`) and base (`overtureBase.ts:269`) archives, plus trees, bike and places. Only identical in-flight reads are shared (`:75-94`), so re-cutting the same site downloads its Overture tiles again: 7.3 MB at Pyrmont.
- **Building tiles can download twice.** `MapStage.tsx:365` fetches them for the searched-site preview, then `createModel()` fetches them again through a new `PMTiles` object (`overtureBuildings.ts:293`).
- **The Overture release** is cached for 24 hours in `localStorage` (`overtureRelease.ts:12`). Parallel first calls are not shared, because the cache holds a result rather than a promise (`:72-102`). The capture shows three catalogue requests.
- **There is no service worker or tile store.** IndexedDB holds imported models only.

### Failure handling

This is a strength. Failed sources fall back or are named to the user. ArcGIS reads distinguish `ok`, `partial` and `failed`, never retry a refusal, and have a 20-second budget per layer query (`arcgisQuery.ts:4-19`, `:74`).

---

## 3. 2D-to-3D Pipeline

### Footprints

`overtureBuildings.ts` handles these steps:

1. Decode z14 tiles and convert to local metres (`toLocal`, `geo.ts:26`).
2. Clip to the frame, and drop shapes under 4 m² (`:27`, `:74`).
3. Re-join pieces split across tiles, by building ID (`reassembleBuildingFragments`, `:168`). If the union has several polygons, **only the largest is kept** (`:191`).
4. Remove near-duplicates (`footprints.ts:94`) and cap at 4,000, keeping the largest (`:308`).

Only the `building` layer is read (`:93`). Overture's `building_part` layer and roof attributes are not used.

### Extrusion and roofs

`extrudePart()` (`buildCity.ts:356`) makes a straight prism with `ExtrudeGeometry` and no bevel. **Every roof is flat.** A building can have several parts with their own height and base. Parts come from City of Melbourne structures, from Overture `min_height`, or from carving nested buildings (`buildingHeightPipeline.ts:71`).

A trial with council roof shapes and a photo mesh exists on unmerged commit `181c692`. It is not part of `main`.

### Height resolution

Documented order (`buildingHeightResolve.ts:12-32`):

| Tier | Source | Notes |
|---|---|---|
| 1 | Manual edit | |
| 2 | City of Melbourne 2023 footprints | Measured; council area only |
| 3 | Licensed Vicmap LiDAR | **Never applies with the committed tiles**; the manifest says `"status": "no_data"` |
| 4 | Development Activity Monitor floors × 3 m | Completed records only |
| 5 | Overture `height` | |
| 6 | Overture `num_floors` × 3 m | |
| 7 | OSM `building:levels` × 3 m | **Never assigned**: no code in `src/` sets the `osm_levels` tier |
| 8 | Default | 3 m under 40 m², else 6–12 m by Victorian zone, else 9 m (`buildingFallbackHeight.ts`) |

Heights are clamped to 3–420 m (`height.ts:3-4`).

### Ground

- **DEM.** Tiles are requested at zoom 14 at most (`terrain.ts:159`), stepping down on a 404. They are resampled to at most 600 × 600 nodes (`:41`). Isolated spikes over 15 m are replaced by the neighbourhood median (`:96-135`).
- **Contour ground.** Where metro Vicmap or NSW contours exist, `contourTerrain()` pins grid nodes to the lines and solves a Laplace surface between them. The DEM is used far from any line (`contourTerrain.ts:93-132`).

### Building grounding

`footprintBase()` (`terrain.ts:318`) takes the **lowest sample at the footprint's corners** and seats the whole building there. There is no foundation, skirt or stepped base, so uphill walls are buried by the terrain.

### Roads, water, green and parcels

- Roads are centrelines buffered to a fixed width per class, such as 12 m for primary and 5.5 m for residential (`roadCatalog.ts:46`). NSW cuts use surveyed road corridors where they exist (`groundRoads.ts:106`).
- On terrain in a square frame, roads are cut out of the ground as a true partition, so they share edges with it (`groundRoadPartition`, `:61`). Other shapes drape roads a few centimetres above the ground.
- Draped layers are cut along every terrain cell and its diagonal so they match the ground mesh exactly (`terrainDrape.ts:57`).
- Site parcels draw as boundary lines (`buildCity.ts:796`).

### Trees

Four tiers (City of Melbourne, OSM, Vicmap, canopy infill) are de-duplicated and capped at 8,000 (`treeTiers.ts:9`). Each tree is an 80-face crown plus an 8-sided trunk.

### 2D-to-3D transition

Buildings and trees grow from the ground over 3.5 seconds (`Scene3D.tsx:206`) in 24 building rings and 16 tree rings while the map fades. It is skipped for reduced motion and QA mode (`:223`).

---

## 4. Rendering & Visual Stack

### Renderer and camera

| Setting | Value | Code |
|---|---|---|
| Canvas | antialias, alpha, high-performance | `Scene3D.tsx:3504-3509` |
| Pixel ratio | Up to 2 at rest, 1.5 moving | `renderQuality.ts:38-44` |
| Frame loop | On demand once the intro ends; continuous for wind | `Scene3D.tsx:791`, `:849` |
| Tone mapping | ACES Filmic, or none in Primary view | `Scene3D.tsx:1816` |
| Perspective camera | 32° field of view | `Scene3D.tsx:3011` |
| Projections | Perspective, isometric and plan, with separate controls | `Scene3D.tsx:3123-3163` |

### Lighting

One hemisphere light, one ambient light, a key and a fill directional light, and a sun light for solar work (`Scene3D.tsx:3528-3553`). There is no environment map or image-based lighting; `matteMaterial.ts:18` removes it explicitly.

### Shadows

- **Real-time shadows are off until a solar study casts them** (`Scene3D.tsx:3510`). The default view relies on ambient occlusion and a baked 512 px contact shadow under the plinth (`plinthContactShadow.ts:9`).
- One 2048 × 2048 `PCFSoftShadowMap` covers the whole site (`SolarHeliodon.tsx:653`, `Scene3D.tsx:1828`). There are **no cascaded shadow maps**.
- The frustum is centred on the site and does not follow the camera (`SolarHeliodon.tsx:616-637`).

Derived shadow texel size, from `2 × reach / 2048` with `reach = hypot(side/2, side/2)`:

| Cut side | Texel | Normal bias (1.2 × texel) |
|---|---|---|
| 0.5 km | 0.35 m | 0.41 m |
| 1.0 km | 0.69 m | 0.83 m |
| 1.5 km | 1.04 m | 1.24 m |
| 2.0 km | 1.38 m | 1.66 m |

- Only buildings and trees cast shadows. **Terrain does not cast**, and trees do not receive (`buildCity.ts:811-820`).

### Ambient occlusion and post-processing

N8AO runs in High quality only, at half resolution, with 14 or 16 samples and a radius tied to site size (`renderQuality.ts:59-79`). The effect chain is N8AO, tone mapping, and 4x or 2x multisampling (`StudioEffects.tsx:127-146`). There is no temporal anti-aliasing, bloom, depth of field or screen-space reflection.

The canvas also requests its own `antialias: true`. That buffer receives the composer's finished image, so the second multisample is probably wasted. This was not profiled.

### Materials and facades

Everything is `MeshStandardMaterial` with roughness 1 and metalness 0 (`matteMaterial.ts`). There are no facade textures, windows, floor lines or glazing. The only texture on city geometry is a hatch marking inferred building use (`buildCity.ts:288`). Legibility comes from black building edges (`buildingEdges.ts:98`).

### Labels and overlays

Landmark, explode and compass labels are HTML or SVG projected from the 3D camera (`LandmarkLabelProjector.tsx`, `Scene3D.tsx:646`). Analysis overlays on the site plan are SVG.

### Export and print

| Output | How |
|---|---|
| PNG | Off-screen render, no AO pass, plus canvas labels (`captureViewportPng.ts:278-397`, `capturePng.ts`) |
| Rhino `.3dm` | Capped extrusions with a mesh fallback, in MGA metres (`rhinoExport.ts:313`, `:917`) |
| Illustrator `.ai` | Layered PDF vectors (`aiPlan.ts`, `aiView.ts`, `aiDocument.ts`) |
| A3 sheets | `a3Sheet.ts`, `solarSheet.ts`, `windSheet.ts` |

Both PNG render targets are created without a `samples` value (`capturePng.ts:29`, `captureViewportPng.ts:283`). PNGs therefore have **no ambient occlusion and no multisampling**, so a presentation image can look flatter and rougher than the screen. Rendering at higher resolution partly hides the edges.

---

## 5. Performance Hot Spots

### 5.1 Main-thread geometry building

| Work | Evidence |
|---|---|
| City build | `Scene3D.tsx:1217` calls `buildCityGroup()` inside `useMemo`, so the page blocks until it finishes |
| **Theme colour read per ground vertex** | `groundGeometry()` calls `tint(z)` for every vertex (`groundRoads.ts:276`). That runs `terrainTint` → `shadeHeight` → `getColour`, which calls `getComputedStyle` (`terrain.ts:509-515`, `colours.ts:887`) |
| Contour ground | Up to 2,000 passes over the full grid (`contourTerrain.ts:112-132`), called from `App.tsx:816` |
| Road unions | `polygon-clipping` unions and differences (`groundRoads.ts:61-172`). On terrain in a square frame, `buildCityGroup` then **computes the same grade unions again** and discards them (`buildCity.ts:601-618`) |
| Nested buildings | All-pairs comparison (`buildingHeightPipeline.ts:81-98`). At the 4,000 cap that is about 8 million pairs. It is in the worker only when City of Melbourne footprints load |

Derived at Pyrmont: the grid is 380 × 380, or 144,400 nodes. The contour solve could reach 289 million node updates if it never met its tolerance. The square ground needs at least 379² × 2 = 287,282 triangles, or about 862,000 vertices shared between ground and roads. Each ground vertex triggers the colour read above.

**Rebuild scope.** The city depends on buildings, roads, trees, terrain and all display colour modes in one memo (`Scene3D.tsx:1261-1285`). Switching View Style between Use and Source, or editing one height, rebuilds terrain, roads and trees too. Master-plan blocks avoid this with a separate layer (`:1286`), which is a good pattern to extend.

Measured, with the software-rendering caveat: "Create model" was clicked at 5.6 s, the model page appeared at 26.3 s and the canvas at 37.6 s. `modelOpenMs` was 18,640 and `firstRenderMs` 6,018. The split between network, geometry and rendering was not recorded.

### 5.2 Draw calls

Measured: **18 draw calls**, 18 geometries, 9 shader programs (`pyrmont-scene.json`). Merging works well.

That is the QA path. In a normal first visit, meshes are split so they can grow in rings, and **they are not merged back afterwards**. `introSkip` is memoised on a ref object whose identity does not change (`Scene3D.tsx:3393-3396`), so finishing the intro does not trigger a rebuild. Derived upper bounds:

| Mode | Building draws, fill and edges | Tree draws |
|---|---|---|
| Merged (as measured) | 2 | 2 |
| Normal visit, one building colour | 24 × 2 = 48 | 16 × 2 = 32 |
| Normal visit, coloured by use (9 uses) | 9 × 24 × 2 = 432 | 32 |

There is no per-chunk culling in the merged case, so any visible part of the city draws all of it.

### 5.3 Triangles and memory

Measured: **2,279,855 triangles** and 167,177 lines per frame (`pyrmont-scene.json`), for 646 buildings, 958 trees and 1,672 roads. The page's own count was 2,113,851.

- Trees account for about 107,000 (derived: 958 × 112). The 646 buildings are simple prisms. Most of the rest must therefore be draped ground, roads, green and water, all cut to the 4 m terrain grid. No per-layer count was captured.
- Draped meshes have no index, so vertices are not shared (`groundRoads.ts:268-291`, `buildCity.ts:271-283`). Derived: 2.11 million triangles × 3 vertices × 24 bytes is about 152 MB for positions and normals alone, if all of it were unindexed.
- Trees are merged copies, not instances. At the 8,000 cap that is 896,000 triangles (derived).

**Disposal.** City meshes are disposed when replaced (`Scene3D.tsx:1728`). Two gaps:

- Contour lines are removed from the scene but never disposed (`Scene3D.tsx:1708-1727`; `contourLines3d.ts` has no dispose call).
- `buildingShadowCache` is a module-level map with no size limit (`buildingShadows.ts:176`), cleared from one place (`useModelPage.tsx:1038`).

### 5.4 Network waterfall

- One `Promise.all` waits for the slowest of 14 sources (`App.tsx:693`). Nothing appears until all finish or time out. NSW layers can take up to 20 seconds each.
- NSW lots are split into 3 × 3 tiles at 100 records a page (`sources/nsw.ts:51`, `:92`). Lots and road corridors made 23 of the 30 Spatial Services requests.
- City of Melbourne heights are paged at 100 records (`comBuildingHeightsApi.ts:9`), after a first page that gives the total.
- NSW cuts still request the building-enrichment data (`App.tsx:555`), which only targets Greater Melbourne. The cost is small: four manifest requests and one 16,384-byte read at Pyrmont.
- One live Wikidata query took 7,760 ms (measured). It loads after the model.
- Google Fonts CSS is a blocking third-party request (`index.html:35`).

### 5.5 Analysis compute

| Analysis | Where | Cost |
|---|---|---|
| Roof and wall sun hours | Worker, BVH rays | Caps of 24,000 roof and 52,000 wall samples in High, with 5-minute steps (`sunHoursQuality.ts`) |
| Ground sun hours | Worker, 2D canvas | Up to 250,000 cells per time step |
| **Colouring ground sun hours** | **Main thread** | `sunHoursGroundRgba()` rebuilds a 7-colour palette per cell (`sunHoursGround.ts:27`, `:54`), up to 1.75 million `getComputedStyle` calls (derived) |
| **Open space** | **Main thread**, in `useMemo` | Up to about 24,000 points × 72 rays = 1.7 million rays (`openSpace.ts:9-10`, `useOpenSpace.ts:21`) |
| **Sky angle, all walls** | **Main thread**, in `useMemo` | `useSkyAngle.ts:50` |
| **Window gaps** | **Main thread**, in `useMemo` | `useWindowGaps.ts:34` |
| **Live plan shadows** | **Main thread** | One polygon union per building (`DrawingPlan.tsx:344`, `buildingShadows.ts:279-289`) |
| Wind plan | Main thread, 8 ms slices | `useWindPlan.ts:36`. Setup steps are not sliced (`groundWindField.ts:509-520`) |
| Viewshed | Worker | 2 m cells along a sampled walk (`viewshed.ts:10-11`) |

In the wall study, `samples.find()` scans the sample list once per building part (`sunHoursDirectAssess.ts:150`). It runs in a worker, but the cost grows with buildings times samples.

---

## 6. Accuracy Weaknesses

### 6.1 Building heights

1. **No measured heights outside the City of Melbourne.** At Pyrmont the app showed "0% CoM LiDAR" and all 646 buildings under "Zone est." (`pyrmont-loaded.png`). Every shadow, sun, sky and wind result there rests on tags, floors × 3 m, or a default.
2. **Three metres per storey for every use** (`buildingHeightResolve.ts:10`). Commercial floors are usually taller, so floor-derived office towers read low. Roof plant and parapets are not added. Other tools assume 3.1 m (`facadeSun.ts:10`).
3. **Zone defaults are Victorian codes.** Elsewhere an untagged building of 40 m² or more becomes 9 m (`buildingFallbackHeight.ts:5`, `:44`).
4. **Height source can be mislabelled.** When Overture has both `height` and `num_floors`, the height comes from `height` but the building is tagged `overture_floors` (`overtureBuildings.ts:236-240` against `overtureHeight.ts:38-42`).
5. **Fallback matching favours taller values.** When council footprints cannot be clipped, a council height applies only if it is higher than the current one (`comBuildingHeightsMatch.ts:437-442`). A wrong tall value survives.
6. **Development floors can land on the wrong building.** With no footprint containing the record, the largest eligible building within 70 m wins (`comDevelopmentFloors.ts:12`, `:189-215`).

### 6.2 Podium-and-tower buildings in the analyses

`building.height` is set to the **tallest part** (`buildingHeightResolve.ts:81-91`). Some analyses then apply that height to the **whole footprint**, turning a podium with a slim tower into one full-width tower.

| Analysis | Uses parts? | Code |
|---|---|---|
| 3D model, roof and wall sun hours, Rhino export | Yes | `buildCity.ts:377`, `facadeOcclusionMesh.ts:16`, `rhinoExport.ts:252` |
| Ground sun hours | **No** | `sunHoursGroundPlan.ts:128-137` |
| Plan shadows, including `.ai` and `.3dm` plan exports | **No** | `buildingShadows.ts:281-286` |
| Viewshed | **No** | `viewshed.ts:73` |
| Wind | **No** | `groundWindField.ts:197` |
| Sky angle | **No** | `skyAngle.ts:68`, `:94` |

The effect is largest where the height data is best, because City of Melbourne matches are what create parts. Shadows are too big there, and ground sun too low. The 3D view and plan can also disagree for the same building and hour.

### 6.3 Solar and overshadowing

1. **All sun times use Melbourne's clock**, wherever the site is (`solar.ts:3`, `:140`). No other time zone exists in `src/`. This is right for Victoria and NSW. Brisbane is an hour out during daylight saving, and Perth two hours out in June. In London the "9am–3pm" window falls overnight.
2. **Ground sun hours assume flat ground.** They use a single offset per building (`sunHoursGroundPlan.ts:128`), while plan shadows follow terrain (`buildingShadows.ts:276-286`).
3. **Courtyards read as fully shaded.** The ground raster fills each outer ring and ignores holes (`sunHoursGroundPlan.ts:130-131`), but the mask leaves courtyards visible (`extrudedBuildingFootprint.ts:88`). Those cells score zero hours. Found by reading the code; worth confirming with one courtyard building.
4. **Nothing outside the cut casts a shadow.** The studies use only `model.buildings`, which is clipped to the frame. Sun is overstated near edges, most of all for low winter sun. I found no warning about this in the solar interface.
5. **Terrain and trees do not block sun in the studies** (`facadeOcclusionMesh.ts:28-37`). Trees do cast in the live 3D view, so the two differ.
6. **Direct sun only.** Facade sun takes one point per bay, 1 m above each floor (`facadeSun.ts:155-168`), and assumes a window everywhere. The spec says so.
7. **No compliance test.** `SHADOW_STANDARDS` lists dates and hours (`solar.ts:11`), but nothing measures existing against proposed overshadowing of private open space.

### 6.4 Terrain and grounding

1. **Buildings sit at their lowest corner.** On a slope the uphill side is buried, and the roof is measured from the low point. If a source measured height from average or high ground, the roof is too low by that difference.
2. **Edges and interiors are not sampled.** A long building over a dip can float between corners.
3. **Contour ground flattens hilltops.** A Laplace surface cannot rise above its surrounding contours, so summits stop at the highest line and hollows at the lowest. The error can approach one interval: 1 m for most metro Melbourne and City of Sydney cuts (5 m in places), 2 m with NSW contours.
4. **Global elevations are clamped to Victoria's range**, −50 to 2,000 m (`terrain.ts:65-66`, `:89`). Mexico City, at about 2,240 m, would become a flat plate at 2,000 m.
5. **Finer terrain is not requested.** Zoom is capped at 14, though the file's own notes say regional data runs to 17 (`terrain.ts:26-29`, `:159`).
6. **Possible half-pixel shift.** `sampleTiles()` treats pixel values as sitting on pixel corners (`terrain.ts:223-236`). If Mapterhorn values are pixel centres, terrain is about 2 m out at z14. Not checked against Mapterhorn's documentation.

### 6.5 Coordinates

1. **Local metres use fixed degree lengths**: 111,132 m per degree of latitude and 111,320 × cos(latitude) for longitude (`geo.ts:3-7`). These are not ellipsoidal values for the site.

   Derived with the standard series for metres per degree on the ellipsoid:

   | City | North–south | East–west | Across a 2 km cut |
   |---|---|---|---|
   | Melbourne | +0.125% | −0.125% | +2.5 m / −2.5 m |
   | Sydney | +0.191% | −0.104% | +3.8 m / −2.1 m |

   The two errors have opposite signs, so shapes stretch slightly as well as scale. This is harmless for massing. It matters for boundary dimensions, areas and separations read from the screen or plan.
2. **Rhino export corrects this.** It converts back to longitude and latitude, then projects with proj4 (`crs.ts:34`). The same wall can therefore measure slightly differently in CityCut and in Rhino.
3. **WGS84 is treated as GDA2020**, "about a metre off" (`crsZone.ts:3`). NSW layers are converted properly (`gda.ts`, `sources/nsw.ts:29-35`), so NSW cadastre and Overture buildings can be offset by about that much.
4. **Outside Australia** the export uses "GDA2020 MGA parameters" with the southern false northing in every zone (`crs.ts:11`, `crsZone.ts:23-31`). Northern-hemisphere files will not match local UTM coordinates.

### 6.6 Planning controls

- **Blocks applies the default clause numbers** for Victorian Clauses 55, 57 and 58 (`masterPlanStandards.ts:5`). Its spec excludes zone schedules, overlays, overshadowing, overlooking and all NSW rules.
- **Side setback is one distance set by total height** (`masterPlanStandards.ts:72-79`, `:122`), rather than a stepped envelope by storey.
- **The zone is inferred from nearby buildings' zone codes**, not from the parcel's own zone polygon (`parcelZone` `:38`, `nearbyZone` `:53`).
- **NSW height limits appear only as plan labels** (`nswPlan.ts:84`). There is no 3D envelope, and nothing flags a proposal above the limit.

### 6.7 Wind

The field is rule-based and labelled "Indicative only, not a CFD study". Its main limits:

- Wake, corner and channel effects are fixed multipliers (`groundWindField.ts:10-29`). The wind specs name no wind-tunnel or CFD comparison of the resulting field.
- Downwash from towers is not modelled, although it often governs street-level comfort beside tall buildings.
- Cells are 2–4 m (`:7-8`), so narrow lanes are only a few cells wide.
- Map-building courtyards are treated as solid, because holes are not passed (`:197`).
- Results are mean speeds. Gusts and comfort classes are out of scope (`docs/specs/wind-accuracy.md`).

### 6.8 Conflation gaps

- Overture's building parts are ignored, and all but the largest piece of a multi-part building is dropped (section 3).
- The 4,000-building cap drops the smallest first. The 8,000-tree cap thins canopy, then Vicmap trees.
- Road widths come from class, not from lanes or kerbs, except inside NSW corridors. Those are the legal road reserve, so they include footpaths and verges.
- NSW trees come only from OSM points and canopy infill. Pyrmont showed 958.
- Overture release, 2023 council footprints and planning data have different dates. A recent demolition or tower can be right in one source and wrong in another.

---

## 7. Summary Table of Top Gaps

Severity reflects likely effect on an architect's result or wait, not effort to fix. "Confirm" marks items to reproduce or profile before acting.

| # | Gap | Type | Where | Severity |
|---|---|---|---|---|
| 1 | Podium-and-tower buildings treated as full-width towers in plan shadows, ground sun, viewshed, wind and sky angle | Accuracy | `buildingShadows.ts:281`, `sunHoursGroundPlan.ts:128`, `viewshed.ts:73`, `groundWindField.ts:197`, `skyAngle.ts:68` | High |
| 2 | No measured heights outside the City of Melbourne; 3 m storeys and 9 m default | Accuracy | `buildingHeightResolve.ts`, `buildingFallbackHeight.ts` | High |
| 3 | City geometry, road unions and contour solve block the page | Speed | `Scene3D.tsx:1217`, `buildCity.ts:460`, `groundRoads.ts:61`, `contourTerrain.ts:112` | High |
| 4 | About 2.3 million triangles at Pyrmont, mostly draped ground layers | Speed | `terrainDrape.ts:57`, `groundRoads.ts:234-291` | High |
| 5 | Sun times use Melbourne's clock worldwide | Accuracy | `solar.ts:3`, `:140` | High outside VIC and NSW |
| 6 | Buildings outside the cut cast no shadow in the sun studies | Accuracy | `sunHoursGroundPlan.ts:126`, `facadeOcclusionMesh.ts:30` | High near edges |
| 7 | Theme colour read from the page per ground vertex and per sun-hours cell | Speed | `terrain.ts:509-515`, `sunHoursGround.ts:27`, `colours.ts:887` | High; confirm |
| 8 | All Overture archives and prebaked trees re-downloaded on each cut (`no-store`); searched sites fetch buildings twice | Speed | `enrichmentPmtilesSource.ts:51`, `MapStage.tsx:365` | Medium–High |
| 9 | Nothing shows until the slowest of 14 sources finishes | Speed | `App.tsx:693-723` | Medium–High |
| 10 | Ground sun hours assume flat ground; courtyards score zero | Accuracy | `sunHoursGroundPlan.ts:126-137` | Medium–High; confirm courtyards |
| 11 | Meshes stay split after the intro: up to 432 building draws against 2 | Speed | `Scene3D.tsx:1219`, `:3393`; `buildCity.ts:712` | Medium; confirm |
| 12 | Colour-mode change or one height edit rebuilds the whole city | Speed | `Scene3D.tsx:1261-1285` | Medium |
| 13 | One 2048 px shadow map for the whole site: 0.7–1.4 m texels at 1–2 km | Graphics | `SolarHeliodon.tsx:616-653` | Medium |
| 14 | Flat roofs and blank walls; no building parts or facade detail | Graphics, Accuracy | `buildCity.ts:346`, `overtureBuildings.ts:93`, `matteMaterial.ts` | Medium |
| 15 | PNG exports have no ambient occlusion or multisampling | Graphics | `capturePng.ts:29`, `captureViewportPng.ts:283` | Medium |
| 16 | No shadows or environment light in the default view | Graphics | `Scene3D.tsx:3510`, `:3528-3535` | Medium |
| 17 | Buildings seated at the lowest corner, with no foundation or skirt | Accuracy, Graphics | `terrain.ts:318` | Medium; high on slopes |
| 18 | Open space, sky angle, window gaps and live plan shadows run on the main thread | Speed | `useOpenSpace.ts:21`, `useSkyAngle.ts:50`, `useWindowGaps.ts:34`, `DrawingPlan.tsx:344` | Medium |
| 19 | No 3D planning envelope, NSW height check or overshadowing test | Accuracy | `masterPlanStandards.ts`, `nswPlan.ts:84` | Medium |
| 20 | Wind is rule-based, with no downwash or validation | Accuracy | `groundWindField.ts` | Medium; disclosed in the app |
| 21 | Local metres off by 0.1–0.2%, with opposite signs north–south and east–west | Accuracy | `geo.ts:3-7` | Low–Medium |
| 22 | Terrain clamped to −50 to 2,000 m; zoom capped at 14 | Accuracy | `terrain.ts:65-66`, `:159` | Low in Australia; high for high-altitude cities |
| 23 | Height source mislabelled when height and floors both exist; `osm_levels` tier never set | Accuracy | `overtureBuildings.ts:236-240` | Low–Medium |
| 24 | Contour lines not disposed; shadow cache unbounded | Speed | `Scene3D.tsx:1708-1727`, `buildingShadows.ts:176` | Low–Medium |
| 25 | README describes an older pipeline | Documentation | `README.md` | Low |

### Measure next

1. Profile current `main` on a real GPU without `?qa=1`, splitting time into network, geometry and first frame.
2. Count triangles per layer, to confirm how much is draped ground (item 4).
3. Time the per-vertex colour read (item 7). If it is slow, reading the colour once per build is a small change.
4. Test one courtyard building and one podium-and-tower building against the 3D shadow view (items 1 and 10).
