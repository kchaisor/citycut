# Speed & performance: literature review

Written 30 Dec 2026 against [`audit.md`](audit.md) (`a5effca`). Research only; no code was changed.

**Short answer.** CityCut's wait comes mostly from how it builds and fetches a model, not from the limits of WebGL. The papers support moving the build into a worker, giving the ground fewer triangles, and keeping downloaded tiles and ray trees for reuse. They do not support a WebGPU or 3D Tiles rewrite at today's 2 km maximum cut.

## How the papers map to the audit

| Audit bottleneck | Papers | What they suggest |
|---|---|---|
| City build freezes the page (5.1; gaps 3, 7, 12) | 9, 10 | Move it to a worker first. WebAssembly is a smaller, later gain |
| About 2.3 million triangles, mostly draped ground (5.3; gap 4) | 1, 2 | Simplify the ground to a height tolerance, then drape onto that |
| 13.9 MB, 52% of it Overture, fetched again on each cut (2, 5.4; gaps 8, 9) | 3, 4, 5 | Cache ranges, batch requests, show layers as they arrive |
| Up to 432 building draws after the intro (5.2; gap 11) | 3 | Fix the merge. A new renderer is not needed for this |
| Sun, open space and sky angle cost (5.5; gap 18) | 6, 7, 8, 11, 12 | Keep the ray tree between runs, split rays across workers, then consider the GPU |

**How to read the entries**

- Links were opened with WebFetch. Where a PDF gave no text, its saved pages were read directly, and those pages are listed.
- "Applies" lines are my reasoning about CityCut, not claims made by the paper. **None of the gains have been measured in CityCut.**
- "Derived" means arithmetic on figures in the paper or the audit.

---

## (a) Geometry simplification and level of detail

CityCut's buildings are already simple prisms, so the useful papers here are about terrain.

### 1. Quadric error simplification

- **Citation:** Michael Garland and Paul S. Heckbert. "Surface Simplification Using Quadric Error Metrics." SIGGRAPH 97, 1997.
- **Link:** [PDF, Princeton copy](https://www.cs.princeton.edu/courses/archive/fall06/cos526/papers/garland97.pdf) · [authors' project page](https://www.cs.cmu.edu/~garland/quadrics/quadrics.html)
- **Read status:** Read: project page, plus PDF pages 1 and 4–7 (abstract, error metric, boundary handling, results, limitations).
- **What it does:** Repeatedly merges vertex pairs, choosing the merge that moves the surface least. It took a 199,114-face terrain to 999 faces in 46 seconds on a 195 MHz machine. Without its boundary constraint, the authors say the terrain's edge "would have been significantly eroded".
- **Applies:** A route to fewer triangles for the ground and road partition (`groundRoads.ts:61`, `:234-291`). Road, water and frame edges must be marked as protected edges, or neighbouring layers will separate. It needs shared vertices, and CityCut's draped meshes have no index (audit 5.3).

### 2. Right-triangulated terrain (RTIN)

- **Citation:** William Evans, David Kirkpatrick and Gregg Townsend. "Right Triangular Irregular Networks." Technical Report TR97-09, University of Arizona, 1997. A journal version, "Right-Triangulated Irregular Networks", appeared in *Algorithmica* 30, 264–286, 2001.
- **Link:** [Technical report PDF](https://cs.arizona.edu/sites/default/files/TR97-09.pdf)
- **Read status:** Read: technical report pages 1 and 3–16 (abstract, method, results, error comparison). The journal version was **not** read; its Springer page redirected to a login.
- **What it does:** Splits right-angled triangles only where the height error is too large, and passes each split to the neighbour so no gaps appear. On Crater Lake with 10,000 points, the plotted maximum error is roughly 15 m, against about 100 m for an evenly thinned grid and 5 m for a free-form mesh (read off Figure 8).
- **Applies:** The best fit for `terrain.ts` and `contourTerrain.ts`, because it starts from a regular height grid. The grid must be 2ᵏ+1 wide, so Pyrmont's 380 × 380 would need padding or resampling to 513.
- **Main catch:** The plain ground surface is only about 287,000 of 2.28 million triangles (derived, 13%). The saving comes only if `clipTrianglesToTerrainGrid()` (`terrainDrape.ts:57`) also cuts roads, water and green against the coarser triangles instead of every 4 m cell. `terrainMeshHeight()` must use the same surface.

---

## (b) Tiling and streaming

### 3. 3D Tiles 1.1 and a WebGPU viewer

- **Citation:** Ziya Usta, Alper Tunga Akın, Ken Arroyo Ohori and Jantien Stoter. "Visualization of Urban Digital Twins on the web with attribute-driven adaptive tiling." *Environmental Modelling and Software* 197, 106863, 2026.
- **Link:** [TU Delft record](https://repository.tudelft.nl/record/uuid:ce43f8de-2013-4c8c-92e2-ca4bb6f79f41) (TU Delft repository did not complete a connection from the research machine on 30 Dec 2026; DOI below resolved). [DOI](https://doi.org/10.1016/j.envsoft.2026.106863) · [open-access PDF](https://repository.tudelft.nl/file/File_d76d000b-e570-4834-b3f3-fe0384b8d39a?preview=1)
- **Read status:** Read: record page, plus PDF pages 1–2 and 5–12 (abstract, tiling method, streaming, results, limitations).
- **What it does:** A server cuts CityJSON models into a density-based quadtree of 3D Tiles. The browser loads finer tiles as the camera nears and keeps recent ones in a cache.
- **Result to note:** The "up to 7x" WebGPU gain is one case on an Apple M3 Max: 12 to 90 frames a second. With the 1.93-million-triangle New York model, close to Pyrmont's count, the M3 Max went from 85 to 120. An older GTX 1050 laptop **fell from 25 to 3.2**. WebGPU also crashed on their phone.
- **Applies:** Evidence against swapping the renderer in `Scene3D.tsx:3500` for speed. CityCut has no tiling server, and its model is assembled from live sources and user edits. The authors say implicit tiling "should not be selected" if an app will not benefit enough. The recent-tile cache is worth copying.

### 4. MapLibre Tile

- **Citation:** Markus Tremmel and Roland Zink. "MapLibre Tile: A Next Generation Vector Tile Format." ACM SIGSPATIAL conference (33rd International Conference on Advances in Geographic Information Systems), 2025. arXiv:2508.10791.
- **Link:** [arXiv HTML](https://arxiv.org/html/2508.10791v1) · [abstract](https://arxiv.org/abs/2508.10791)
- **Read status:** Read: arXiv HTML (abstract, method, results, conclusion).
- **What it does:** Stores map tiles by column instead of by record. On an Overture Maps sample over London, JavaScript decoding took 1,248 ms against 3,665 ms for today's format. After gzip the size gain shrinks to about 1.3× (78.9 MB against 103.6 MB).
- **Applies:** A future option for the decode step in `overtureBuildings.ts`, `overtureTransportation.ts` and `overtureBase.ts`. CityCut does not control Overture's tile format, and the paper names no production source serving MLT. Do not build on it yet. Caching the 7.3 MB (`enrichmentPmtilesSource.ts:51`) saves far more on a repeat cut.

### 5. FlatCityBuf

- **Citation:** Hidemichi Baba, Hugo Ledoux and Ravi Peters. "FlatCityBuf: A new cloud-optimised CityJSON format." *Int. Arch. Photogramm. Remote Sens. Spatial Inf. Sci.* XLVIII-4/W15-2025, 17–24, 2025.
- **Link:** [article page](https://isprs-archives.copernicus.org/articles/XLVIII-4-W15-2025/17/2025/) · [PDF](https://isprs-archives.copernicus.org/articles/XLVIII-4-W15-2025/17/2025/isprs-archives-XLVIII-4-W15-2025-17-2025.pdf)- **Read status:** Read: article page, plus PDF pages 1 and 3–7 (abstract, index design, range requests, results, limitations).
- **What it does:** Puts 3D buildings in one static file with a packed Hilbert R-tree, an index the browser can walk with small range requests. A 2 × 2 km query over all of the Netherlands took 493 ms, against 7,420 ms from the 3DBAG web service. The authors note that the two architectures differ.
- **Applies:** 2 × 2 km is CityCut's largest cut. This suits slow, paged sources that CityCut could pre-bake as it does trees: City of Melbourne heights (`comBuildingHeightsApi.ts:9`, 100 records a page) and possibly NSW lots (`sources/nsw.ts:51`), subject to licence. The file must be rewritten whenever data changes.
- **Also useful:** It batches nearby requests, caches ranges, and processes features as they arrive. CityCut instead waits for every source in a single `Promise.all` (`App.tsx:693`).

---

## (c) GPU compute

### 6. Shadow Accrual Maps

- **Citation:** Fabio Miranda, Harish Doraiswamy, Marcos Lage, Luc Wilson, Mondrian Hsieh and Cláudio T. Silva. "Shadow Accrual Maps: Efficient Accumulation of City-Scale Shadows Over Time." *IEEE Transactions on Visualization and Computer Graphics* 25(3), 2019.
- **Link:** [full text (ar5iv)](https://ar5iv.labs.arxiv.org/html/1907.04435) · [arXiv abstract](https://arxiv.org/abs/1907.04435)
- **Read status:** Read: ar5iv HTML, abstract to results. The final section was cut off partway through its limitations.
- **What it does:** Over one hour a shadow point moves in almost a straight line, so the method draws that line instead of testing every minute. For Manhattan (43,000 buildings, 1.5 million triangles) on a GTX 1080 it was over 10× faster than minute-by-minute shadow maps. The ray-traced variant was about 5.3× faster than its ray-tracing baseline.
- **Applies:** The strongest match for ground sun hours (`sunHoursGround.worker.ts`, up to 250,000 cells per time step) and plan sun-study shadows. The straight-line idea could be tried on the CPU first, checked against today's 5-minute results.
- **Limits:** The map version inherits jagged edges, which the authors say makes "accurate quantification of shadows difficult". The ray-traced version handles flat surfaces only. The GPU version writes to shared textures, which WebGL2 cannot do, so it would need WebGPU.

### 7. Autark

- **Citation:** Lucas Alexandre, João Rulff, Talisson Souza, Gustavo Moreira, Daniel de Oliveira, Claudio Silva, Fabio Miranda and Marcos Lage. "Autark: A Serverless Toolkit for Prototyping Urban Visual Analytics Systems." arXiv:2604.20759, 2026 (preprint; no venue printed).
- **Link:** [arXiv HTML](https://arxiv.org/html/2604.20759)
- **Read status:** Read: arXiv HTML (abstract, architecture, performance tests, limitations).
- **What it does:** A browser-only urban analysis toolkit, close to CityCut's shape. It pairs a WebAssembly database with WebGPU compute. One view-based test rendered 11,224 small images for about 11,000 road segments in 4.2 seconds, using 185 MB of GPU memory on an M1 Mac Studio.
- **Applies:** Shows that per-point visibility on the GPU works without a server, which is relevant to sky angle (`useSkyAngle.ts:50`) and window gaps (`useWindowGaps.ts:34`). It also warns against an in-browser database: of 6.0 seconds to load 20,000 features, 4.9 went on database loading.

### 8. Large data in the browser

- **Citation:** Will Usher and Valerio Pascucci. "Interactive Visualization of Terascale Data in the Browser: Fact or Fiction?" arXiv:2009.03254, 2020 (the pages read print no other venue).
- **Link:** [full text (ar5iv)](https://ar5iv.labs.arxiv.org/html/2009.03254) · [arXiv abstract](https://arxiv.org/abs/2009.03254)
- **Read status:** Read: ar5iv HTML (abstract, method, results, limitations).
- **What it does:** Compares JavaScript, WebAssembly, WebGPU and native code on the same surface-extraction task. On an RTX 2070, WebGPU matched native Vulkan on large grids (49 ms each at 256³) but not small ones (18 ms against 2 ms at 64³). It was 7× faster than WebAssembly in Firefox at 256³.
- **Applies:** GPU compute pays only for big, regular jobs. The contour solve is the best candidate in the build: up to 289 million node updates at Pyrmont (`contourTerrain.ts:112-132`, derived in the audit). Its 144,400-node grid is small, though, so a worker with a better solver should come first. The browser tests date from 2020 preview builds.

---

## (d) Workers and WebAssembly

### 9. WebAssembly against native code

- **Citation:** Abhinav Jangda, Bobby Powers, Emery D. Berger and Arjun Guha. "Not So Fast: Analyzing the Performance of WebAssembly vs. Native Code." USENIX Annual Technical Conference, 107–120, 2019.
- **Link:** [USENIX page](https://www.usenix.org/conference/atc19/presentation/jangda) · [full text (ar5iv)](https://ar5iv.labs.arxiv.org/html/1901.09056)
- **Read status:** Read: ar5iv HTML (abstract, method, main results). The later root-cause sections were seen only in summary and are not quoted here.
- **What it does:** Runs full-size benchmarks in real browsers. WebAssembly averaged 1.55× slower than native in Chrome and 1.45× in Firefox. Against asm.js, a fast subset of JavaScript, it was 1.54× and 1.39× faster.
- **Applies:** Rewriting road unions (`groundRoads.ts:61-172`, on `polygon-clipping`) in WebAssembly may bring a modest gain from the language alone. Moving them off the main thread removes the freeze. Deleting the duplicate union (`buildCity.ts:601-618`) saves that work outright. These are 2019 browsers, so benchmark before relying on the ratios.

### 10. ParaWeb

- **Citation:** Suejb Memeti. "ParaWeb: Parallel Programming Patterns for Web Development." arXiv:2608.19935, 2026 (preprint; no venue printed).
- **Link:** [arXiv HTML](https://arxiv.org/html/2608.19935)
- **Read status:** Read: arXiv HTML (abstract, method, results, limitations).
- **What it does:** Compares workers that copy data with workers that share memory. In Chromium with 16 threads on an M3 Max, a heavy per-item job ran 7.8× faster with copying and 10.0× with sharing. Simple sums ran **slower** than one thread, and divide-and-conquer with copying reached only 2.1×.
- **Applies:** Sun rays (`sunHoursDirectAssess.ts:236-243`) and open-space points (`openSpace.ts:190-198`) are heavy and independent, so splitting them across 4–8 workers fits. The city build is a poor fit for many workers; one is enough to stop the freeze.
- **Practical points:** Copying already gets most of the gain. Sharing memory needs special page headers that `vercel.json` does not set, and those can block third-party tiles. The paper does not test handing buffers over without copying, which `viewshed.worker.ts:27` already does and a build worker should too.

---

## (e) Spatial indexing

### 11. Building ray trees in parallel

- **Citation:** Tero Karras. "Maximizing Parallelism in the Construction of BVHs, Octrees, and k-d Trees." High Performance Graphics, 2012.
- **Link:** [NVIDIA Research page](https://research.nvidia.com/publication/2012-06_maximizing-parallelism-construction-bvhs-octrees-and-k-d-trees) · [PDF](https://research.nvidia.com/sites/default/files/pubs/2012-06_Maximizing-Parallelism-in/karras2012hpg_paper.pdf)
- **Read status:** Read: NVIDIA page, plus PDF pages 1 and 3–5 (abstract, method, results).
- **What it does:** Builds a whole BVH (a tree of boxes that lets a ray skip most geometry) in one parallel GPU step. A 283,000-triangle scene took about 1.5 ms in total on a GTX 480 (derived from Table 1).
- **Applies:** Needed only if ray tracing itself moves to WebGPU. The paper notes that tree quality usually matters more than build speed when a tree serves millions of rays, which is CityCut's case. So keep `three-mesh-bvh` and reuse its tree: `directSunHoursAtSamples()` builds one per run and then discards it (`sunHoursDirectAssess.ts:229`, `:244`).

### 12. City solar studies with a BVH

- **Citation:** Longxiang Xu, Camilo León-Sánchez, Giorgio Agugiaro and Jantien Stoter. "High resolution solar potential computation in large scale urban areas by means of semantic 3D city models." *Int. Arch. Photogramm. Remote Sens. Spatial Inf. Sci.* XLVIII-4/W11-2024, 167–174, 2024.
- **Link:** [article page](https://isprs-archives.copernicus.org/articles/XLVIII-4-W11-2024/167/2024/) · [PDF](https://isprs-archives.copernicus.org/articles/XLVIII-4-W11-2024/167/2024/isprs-archives-XLVIII-4-W11-2024-167-2024.pdf)- **Read status:** Read: article page, plus PDF pages 2–7 (method, results, discussion, limitations).
- **What it does:** Tests sun rays from roof and wall points against a BVH, skipping surfaces that face away from the sun. A full year of hourly shadows cost 6–20 ms per point across 20 CPU threads.
- **Applies:** This is CityCut's own method (`facadeOcclusionMesh.ts`), so the design is sound. Adding the eight neighbouring tiles gave 5.6× the surfaces for only 2.0× the time (derived from Tables 1 and 2). That makes the audit's accuracy gap 6, no shadows from outside the cut, look affordable to fix. The extra building data would still have to be downloaded.

---

## Speed synthesis

### Highest-leverage upgrades, in order

1. **Stop repeating work, then move the city build to a worker** (gaps 3, 7, 12; papers 9, 10).
   - Start with small fixes: read each theme colour once per build (`terrain.ts:509-515`) and remove the duplicate road union (`buildCity.ts:601-618`).
   - Then run contours, unions and mesh building in one worker, and hand back finished buffers.
   - Pass the colours in. `getColour()` silently uses its built-in defaults when there is no page (`colours.ts:885-892`), so a worker would otherwise ignore the user's theme.
2. **Give the ground fewer triangles** (gap 4; papers 1, 2).
   - Build an RTIN ground to a height tolerance, and drape every layer onto the same mesh.
   - Share vertices as well. On the plain ground grid that is 144,400 vertices instead of about 862,000 (derived in the audit).
   - Keep the full grid for analysis and export, so results do not change.
3. **Cache tiles and show layers as they arrive** (gaps 8, 9; papers 3, 5).
   - Keep Overture ranges between cuts. At Pyrmont a repeat cut would avoid about 7.3 MB. First find out why `no-store` was chosen; the code comment explains the other request settings but not that one.
   - Draw ground and buildings first, then add parcels, trees and planning layers.
4. **Reuse the ray tree and split the rays** (gap 18; papers 10, 11, 12).
   - Keep the sun worker and its BVH alive until buildings change, and share rays across a small pool.
   - Move Open space to a worker as it is. It already uses a 10 m grid index (`openSpace.ts:60-143`), so it needs no BVH.

Gap 11, the meshes left split after the intro, is a small separate fix. It should be done before anyone judges WebGL's frame rate.

### Does a bigger architectural change win?

**Not now.** Incremental worker, BVH and terrain fixes are the better choice.

| Option | Verdict | Why |
|---|---|---|
| **WebGPU renderer** | No | It does nothing for the build freeze or downloads. Paper 3 shows large gains on new hardware and large losses on old |
| **3D Tiles streaming** | No, at up to 2 km | It suits roaming a whole pre-built city. CityCut would need a server or pre-baking, and edits and live sources would not fit easily |
| **WebGPU compute for analysis only** | Later, as an optional extra | Papers 6–8 show real gains for sun and visibility. It can sit beside the WebGL view, with the worker version as fallback |

Reconsider 3D Tiles if cuts grow well past 2 km or CityCut adds city-wide browsing. Reconsider WebGPU compute if a sun study is still too slow after upgrade 4.

### Measure first

The audit has no real-GPU profile of current `main`. Before starting, time network, contour solve, road unions, mesh building and first frame separately, and count triangles per layer. If road unions dominate the build, upgrade 1 should start there. If draped layers are not most of the triangles, upgrade 2 drops down the list.

### Coverage limits

- **No paper was read on:** building-mesh simplification, hierarchical level of detail, meshlets and indirect drawing, 3D boolean operations (CSG), H3/S2 grids, or PMTiles itself. Two relevant papers could not be opened as text: Li and Nan's building simplification paper (over the download limit) and a JCGT meshlet comparison (unreadable as fetched). Neither is relied on here.
- **Read but left out:** a [GPU viewshed method](https://ar5iv.labs.arxiv.org/html/2003.02200) by Sanchez-Fernandez and others. It computes the view from every point of a terrain, while CityCut's viewshed samples a single walk.
- Papers 7 and 10 are recent preprints with no venue printed, so treat their figures with more caution.
- Timings come from very different machines and years. Compare ratios, not milliseconds.
