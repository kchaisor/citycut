# Graphics literature review

Written 30 Dec 2026 against `docs/research/audit.md` (code at `a5effca`). Research only; no code was changed.

Fourteen papers across six areas. The audit's graphics gaps come down to five problems, and the papers do not help equally with all of them:

| Audit gap | What the papers offer | Section |
|---|---|---|
| #13 One 2048 px shadow map for the whole site | Fit the map to what is on screen | (b) |
| #15 PNG exports have no ambient occlusion or multisampling; #16 flat default view | A better-founded occlusion formula, but the export fix itself is engineering, not research | (c) |
| #4 About 2.3 million triangles, mostly draped ground | Error-bounded terrain simplification. View-dependent terrain schemes do not suit a 2 km site | (d) |
| #14 Flat roofs and blank walls; #17 lowest-corner seating | Proven roof methods, all of which need LiDAR or high-resolution aerial photos | (e) |
| No WebGPU, no streamed context | Real gains on new hardware, losses on old hardware | (a), (f) |

**How to read the entries**

- **Paper** statements come from the source named in "Read status". **For CityCut** statements are my inference from the paper plus the audit or code. None has been prototyped or profiled.
- Timings are the authors' own, on their hardware. Do not read them as CityCut frame times.
- Pages were fetched with WebFetch. Where it returned a PDF as raw binary, the saved copy was opened and read page by page. "Read status" says which parts were not read.

---

## (a) Real-time city rendering in the browser and WebGPU

### 1. WebGPU: A New Graphic API for 3D WebGIS Applications

- **Citation:** Z. Usta. *International Archives of the Photogrammetry, Remote Sensing and Spatial Information Sciences*, XLVIII-4/W9-2024, 377–382, 2024.
- **Link:** <https://isprs-archives.copernicus.org/articles/XLVIII-4-W9-2024/377/2024/isprs-archives-XLVIII-4-W9-2024-377-2024.pdf>
- **Read status:** Read: full text via publisher PDF (open access).
- **Paper:** Draws the same city models in plain WebGL and plain WebGPU and reports WebGPU 2.5 to 3 times faster. The largest test is only 3,000 objects and 43,280 vertices. The author avoided Three.js because its WebGPU renderer was unstable between releases: the same data took 3.2 ms in r154 and 6.7 ms in r156.
- **For CityCut:** Weak evidence for moving. The scenes are far smaller than Pyrmont's 2.28 million triangles, and I found no test hardware named. The result also skips the library CityCut depends on (`three` 0.180, through react-three-fiber).

### 2. Visualization of Urban Digital Twins on the web with attribute-driven adaptive tiling

- **Citation:** Z. Usta, A. T. Akın, K. Arroyo Ohori, J. Stoter. *Environmental Modelling and Software* 197, 106863, 2026.
- **Link:** <https://repository.tudelft.nl/record/uuid:ce43f8de-2013-4c8c-92e2-ca4bb6f79f41> (TU Delft repository did not complete a connection from the research machine on 30 Dec 2026; DOI below resolved). DOI: <https://doi.org/10.1016/j.envsoft.2026.106863>
- **Read status:** Read: abstract, method and results via the open-access PDF linked from that record.
- **Paper:** Converts CityJSON to 3D Tiles 1.1 and compares WebGL with WebGPU in one viewer (Tables 5–7). Its New York model has 1.93 million triangles, close to CityCut's Pyrmont count:

  | Device | WebGL | WebGPU |
  |---|---|---|
  | Apple M3 Max | 85 fps | 120 fps |
  | GTX 1050 laptop | 25 fps | 3.2 fps |
  | Snapdragon 732G phone | 7 fps | 60 fps, but every model crashed after a few seconds |

- **For CityCut:** The best available guide to a WebGPU switch: a gain on new machines and a severe loss on an older laptop. Treat the figures as indicative, because the paper's render times in milliseconds do not match its frame rates.
- **Also useful:** Feature IDs stored per vertex let one merged mesh be recoloured or picked per building. That points at audit #12, where a colour change rebuilds the whole city (`Scene3D.tsx:1261-1285`). It does not need WebGPU or 3D Tiles.

---

## (b) Shadows and lighting

### 3. Sample Distribution Shadow Maps

- **Citation:** A. Lauritzen, M. Salvi, A. Lefohn. *ACM SIGGRAPH Symposium on Interactive 3D Graphics and Games (I3D)*, 97–102, 2011. DOI 10.1145/1944745.1944761.
- **Link:** <https://www.intel.com/content/dam/develop/external/us/en/documents/sampledistributionshadowmaps-siggraph2010-notes-181237.pdf> (authors' SIGGRAPH 2010 course slides with notes); abstract at <https://hgpu.org/?p=6085>
- **Read status:** Read: I3D abstract, plus method and results from the course slides and notes. The I3D paper itself was not read.
- **Paper:** Cascaded shadow maps split the view by depth and give each slice its own map. This method reads the depth buffer, then fits the slices and their bounds tightly to what is visible. Analysis costs about 1 ms at 1080p on 2010 GPUs. Full frames were faster than fixed cascades (13.0 against 14.9 ms on an ATI 5870), because tighter bounds draw less geometry. The simple version can run in pixel shaders, so it does not need compute.
- **For CityCut:** Targets audit #13. `SolarLight` (`SolarHeliodon.tsx:597-657`) always covers the whole site, so zooming in never sharpens a shadow.
- **What to borrow:** The tight fit matters more here than the cascades. CityCut mostly looks at a compact model from outside, and its isometric and plan cameras have no near-to-far resolution problem for depth slices to solve. One map fitted to the visible ground, extended towards the sun so off-screen towers still cast, should get most of the benefit. The bounds can be worked out from the camera and the site box, without reading the depth buffer.
- **Watch for:** Shimmer as the fit changes, which the authors discuss. CityCut can refit only when the camera rests.

### 4. Moment Shadow Mapping

- **Citation:** C. Peters, R. Klein. *19th ACM SIGGRAPH Symposium on Interactive 3D Graphics and Games (I3D)*, 2015. DOI 10.1145/2699276.2699277.
- **Link:** <https://momentsingraphics.de/I3D2015.html> (author page)
- **Read status:** Read: full text via a mirrored copy of the author's version (<https://pierremezieres.github.io/site-co-master/references/MomentShadowMapping.pdf>).
- **Paper:** Stores four powers of depth per texel so shadows can be blurred, mipmapped and multisampled like an ordinary image. Average error against heavy filtering was 2.19%, about half that of variance shadow maps. Its timing test uses one directional light and one map over the whole scene, which is CityCut's arrangement. Shadows over very short distances can leak light.
- **For CityCut:** Not a priority. It gives smoother edges, not finer ones: a 1 m texel stays 1 m. Leaks at short range would show where walls meet the ground, which is where a sun study is read. Fix coverage first and keep the current `PCFSoftShadowMap`.

---

## (c) Ambient occlusion

### 5. Practical Realtime Strategies for Accurate Indirect Occlusion (GTAO)

- **Citation:** J. Jimenez, X.-C. Wu, A. Pesce, A. Jarabo. Activision Technical Memo ATVI-TR-16-01, 2016 (also in the SIGGRAPH 2016 *Physically Based Shading* course).
- **Link:** <https://www.iryoku.com/downloads/Practical-Realtime-Strategies-for-Accurate-Indirect-Occlusion.pdf>
- **Read status:** Read: full text via author PDF.
- **Paper:** Solves most of the occlusion integral exactly, given the depth buffer, and matches ray-traced references closely. It runs in 0.5 ms at 1080p on a PlayStation 4, at half resolution, by spreading 96 sample directions over neighbouring pixels and six frames. A small formula then restores light bounced between nearby surfaces, based on surface colour, so pale corners do not go too dark.
- **For CityCut:** The bounce formula suits a pale clay model. At a reflectance of 0.8, a raw occlusion value of 0.5 becomes about 0.81. It could replace some of the hand-tuned `intensity: 2.4` in `renderQuality.ts:71-78`.
- **For export:** Audit #15 is a missing pass, not a missing algorithm. `renderLinearViewport()` (`captureViewportPng.ts:278-315`) draws the scene straight to a target, while the screen goes through `StudioEffects.tsx:127-146`. A still export has no frame budget, so it can use full resolution and more samples.

### 6. Screen Space Indirect Lighting with Visibility Bitmask

- **Citation:** O. Therrien, Y. Levesque, G. Gilet. arXiv:2301.11376, 2023; journal version DOI 10.1007/s00371-022-02703-y.
- **Link:** <https://ar5iv.labs.arxiv.org/html/2301.11376>
- **Read status:** Read: full text via the ar5iv HTML version of the arXiv paper.
- **Paper:** Replaces GTAO's two horizon angles with 32 on/off sectors, so light can pass behind thin objects. Cost is nearly the same as GTAO (0.97 against 0.95 ms at 1080p, 16 samples, RTX 2080). Object thickness must be guessed as a constant, and anything off screen is still missing.
- **For CityCut:** Little gain for now. Buildings are thick solids that GTAO already handles; only tree crowns would improve. Revisit it if thin elements such as balconies or awnings are added.
- **Shared limit of 5 and 6:** Both only know what the camera sees, so occlusion changes with the view. Occlusion that matches in every view must be computed from the geometry. `buildFacadeOcclusionMesh()` already builds a ray-ready mesh for sun hours, but it leaves out terrain. CityCut's prisms also have too few vertices to store occlusion per vertex, so it would need a texture.

---

## (d) Terrain rendering

### 7. Right Triangular Irregular Networks (RTIN)

- **Citation:** W. Evans, D. Kirkpatrick, G. Townsend. University of Arizona Technical Report TR97-09, 1997; journal version *Algorithmica* 30, 264–286, 2001.
- **Link:** <https://cs.arizona.edu/sites/default/files/TR97-09.pdf>
- **Read status:** Read: method, results and the single-surface comparison via the technical report PDF. The journal version was not read.
- **Paper:** Builds terrain from right triangles that split only where the ground needs detail. Each split carries into the neighbouring triangle, so there are no cracks. Error is the largest vertical distance from the true height, so a tolerance in metres can be set. For the same number of points, its worst error was far below that of an evenly thinned grid.
- **For CityCut:** The best match for audit #4. `clipTrianglesToTerrainGrid()` (`terrainDrape.ts:57`) cuts every road, park and water polygon along every 4 m cell and its diagonal. Cutting along larger triangles on flat ground would thin all those layers together.
- **Cost of the change:** RTIN needs a grid of 2^k + 1 nodes, so Pyrmont's 380 would be resampled to 513 or padded. It also alternates its diagonals, while CityCut uses one direction. `terrainMeshHeight()` would have to change with the mesh, or draped layers and building bases will no longer sit on the ground.
- **Measure first:** The bare grid explains only about 287,000 of the 2.11 million triangles (audit section 5.1). Count triangles per layer before choosing a fix.

### 8. Geometry Clipmaps: Terrain Rendering Using Nested Regular Grids

- **Citation:** F. Losasso, H. Hoppe. *ACM Transactions on Graphics (SIGGRAPH)* 23(3), 2004.
- **Link:** <https://hhoppe.com/proj/geomclipmap/> (PDF: <https://www.hhoppe.com/geomclipmap.pdf>)
- **Read status:** Read: abstract, stated limitations and method (sections 1 to 6.2) via author PDF. The compression and results sections were not read.
- **Paper:** Keeps nested square grids centred on the viewer, each half the detail of the one inside it, and blends between them. It was built for a 40 GB height map of the United States at 60 frames a second. The authors say it does not adapt to local terrain, and that the grids must grow as the field of view narrows.
- **For CityCut:** Do not adopt. A CityCut site is one grid of at most 600 × 600 nodes seen as a whole, with a narrow 32° lens. That is the reverse of the case this solves. A mesh that changes with the camera would also break the exact fit between ground and draped roads, and the match between screen and Rhino export. The same reasoning applies to CDLOD, a related view-dependent scheme.

---

## (e) Building facades and roofs

### 9. Automated 3D reconstruction of LoD2 and LoD1 models for all 10 million buildings of the Netherlands (3DBAG)

- **Citation:** R. Peters, B. Dukai, S. Vitalis, J. van Liempt, J. Stoter. arXiv:2201.01191, 2021 (submitted to *Photogrammetric Engineering & Remote Sensing*).
- **Link:** <https://arxiv.org/abs/2201.01191>
- **Read status:** Read: full text via arXiv PDF.
- **Paper:** Finds roof planes in LiDAR points, uses them to divide each footprint, then extrudes the parts. One run gives a plain block, a stepped block (parts split at height jumps over 3 m) and a full roof shape. Roof models are within 31 cm RMSE for 95% of buildings. All 10 million took about 40 hours on one server. It needs roughly 8 points per square metre.
- **For CityCut:** The stepped block is the more valuable output. It would feed the `extrusionParts` that `buildCity.ts` already draws, and give measured heights for audit #2. It helps the analyses only once they read parts (audit #1).
- **Small borrowable rule:** Ground level is the 5th percentile of ground points within 4 m of the building. CityCut takes the single lowest corner (`footprintBase()`, `terrain.ts:318`), so one bad sample sinks a building. This steadies the base but does not fix audit #17: uphill walls would still be buried.
- **Blocker:** Data. The Vicmap LiDAR tier is empty and NSW has no measured height source in the app. This would be an offline bake, like `building-enrichment.pmtiles`, not browser work.

### 10. Joint Instance Segmentation and Geometric Attribute Regression for Roof Structures in Aerial Imagery

- **Citation:** L. Versteeg, R. G. J. Wijnhoven, M. R. Oswald. arXiv:2605.26370, 2026 (preprint).
- **Link:** <https://arxiv.org/html/2605.26370>
- **Read status:** Read: abstract, method and main results via arXiv HTML. The discussion section was seen only as an extracted summary.
- **Paper:** Predicts roof segments, slope, direction and height from one overhead photo, trained on 3DBAG. At its higher resolution, average errors are about 4° for slope, 7° for direction and 1 m for height. It detects segments imperfectly (AP50 of 0.566). Photos are 8 cm per pixel and all Dutch.
- **For CityCut:** A possible route where there is no LiDAR, but not yet a safe one. It is untested outside the Netherlands, and Australian roofs and towers differ. Any result would have to be labelled as estimated, as CityCut already does for inferred heights.

### 11. FaçAID: A Transformer Model for Neuro-Symbolic Facade Reconstruction

- **Citation:** A. Plocharski, J. Swidzinski, J. Porter-Sobieraj, P. Musialski. *SIGGRAPH Asia 2024 Conference Papers*. DOI 10.1145/3680528.3687657.
- **Link:** <https://arxiv.org/html/2406.01829v2>
- **Read status:** Read: abstract, method and quantitative results (sections 1 to 7) via arXiv HTML and PDF. The limitations section was not read.
- **Paper:** Turns a facade already marked up into boxes such as windows and balconies into editable splitting rules: facade into floors, floors into bays, bays into wall and window. It was trained and measured on synthetic facades. Most needed no more than 5 edits to match the true rules. The real examples were marked up by hand, at about 5 minutes each.
- **For CityCut:** The rules are the useful idea, not the model. CityCut has no facade images to feed it, and inventing windows would break the house rule against invented data. Floor lines spaced by known storey counts are a safe first step for audit #14, drawn only where `num_floors` or a development record exists.

---

## (f) 3D Tiles and Gaussian splatting for urban context

Gaussian splatting rebuilds a real place from photographs as millions of soft coloured blobs ("splats") instead of a surface mesh.

### 12. 3D Gaussian Splatting for Real-Time Radiance Field Rendering

- **Citation:** B. Kerbl, G. Kopanas, T. Leimkühler, G. Drettakis. *ACM Transactions on Graphics* 42(4), 2023. DOI 10.1145/3592433.
- **Link:** <https://arxiv.org/abs/2308.04079> (HTML: <https://arxiv.org/html/2308.04079v1>)
- **Read status:** Read: abstract and method (sections 1 to 5) via arXiv HTML. Results and limitations were seen only as text extracted by the fetch tool, with the same figures on two separate fetches.
- **Paper:** The foundation of the field. It starts from photos with known camera positions and fits 1 to 5 million splats per scene. It reports 134 fps on an NVIDIA A6000 for one benchmark, with models averaging 734 MB. Areas the photos cover poorly show artefacts.
- **For CityCut:** Not a way to draw the maquette. It needs a photo survey of every site, and CityCut works anywhere from map data. The colours come from the photos, lighting included, so a sun study would not relight them. There are no clean surfaces to measure or send to Rhino.

### 13. CityGaussian: Real-time High-quality Large-Scale Scene Rendering with Gaussians

- **Citation:** Y. Liu, H. Guan, C. Luo, L. Fan, N. Wang, J. Peng, Z. Zhang. *ECCV*, 2024.
- **Link:** <https://arxiv.org/html/2404.01133v3> (proceedings PDF: <https://www.ecva.net/papers/eccv_2024/papers_ECCV/papers/02472.pdf>)
- **Read status:** Read: abstract and method via arXiv HTML; level-of-detail method, results and conclusions via the proceedings PDF. The appendix was not read.
- **Paper:** Trains a city in blocks, then picks one of three detail levels per block by distance. A 2.7 km² synthetic city, close to a CityCut frame in area, took 5,620 training images and 23.7 million splats. Detail levels raised speed from 21.6 to 53.7 fps. Mixing aerial and street photos made results worse.
- **For CityCut:** Shows the true cost of a splat city at CityCut's scale: thousands of images and offline GPU training for each place. The transferable idea is choosing detail per block rather than per object. At 18 draw calls and one 2 km site, CityCut does not need it yet.

### 14. WebSplatter: Enabling Cross-Device Efficient Gaussian Splatting in Web Browsers via WebGPU

- **Citation:** Y. Han, C. Xu, X. Ye, W. Bi, Z. Dong, Y. Ma. arXiv:2602.03207, 2026 (preprint).
- **Link:** <https://arxiv.org/html/2602.03207>
- **Read status:** Read: abstract to section 4.2 via arXiv HTML; the rest of the results and conclusion via arXiv PDF.
- **Paper:** Sorts and draws splats entirely on the GPU. A 5.8 million splat scene took 9.5 ms a frame on an RTX 3070, against 62.4 ms for the faster of two WebGL viewers. The same scene took 164 ms on a laptop MX350, and used about 1.2 GB of graphics memory on the RTX 3070.
- **For CityCut:** The clearest case where WebGPU earns its place, because splats need sorting that WebGL has to push to the CPU. CityCut draws solid meshes, which need no such sort. If a splat backdrop is ever wanted, this is the evidence for making it an optional layer for strong machines.

### 3D Tiles: standard, not paper

- 3D Tiles is a format for streaming large 3D scenes in pieces, choosing detail by on-screen error in pixels. glTF is its main tile format. Source: the [specification](https://github.com/CesiumGS/3d-tiles/tree/main/specification) (partly read).
- **Splats are not part of 3D Tiles 1.1.** Cesium says they will arrive with a *proposed* 3D Tiles 2.0, using glTF extensions ([Cesium, April 2026](https://cesium.com/blog/2026/04/27/3d-gaussian-splats-lod/)). A mixed mesh and splat scene is therefore not yet a settled standard.
- **For CityCut:** Worth adding only to read someone else's tileset, such as a council's city model. CityCut builds one bounded site in the browser, so tiling its own output would solve a problem it does not have.

---

## Graphics synthesis

### Highest-leverage upgrades, in order

1. **Make PNG exports match the screen (audit #15).** Run the ambient occlusion pass and multisampling in `renderLinearViewport()`. This is the smallest job here and improves the image architects actually present. Keep N8AO so screen and export agree. Consider GTAO's bounce formula later, for both (paper 5).
2. **Fit the shadow map to the view (audit #13).** On a 1.5 km cut, one 2048 px map gives 1.04 m texels. Framing a 400 m area would give about 0.28 m by the audit's own formula, at the same memory cost. Refit when the camera rests (paper 3). This sharpens the 3D view only; sun-hours results come from separate ray and raster code.
3. **Thin the draped ground (audit #4).** Count triangles per layer first. Then simplify within a height tolerance, such as 0.1 m, using one shared surface for ground, roads, water and building bases (paper 7). Sharing vertices would save memory sooner, but it also changes the ground from flat to smooth shading, so it needs a visual check.
4. **Step the massing before adding facades (audit #14, #2).** Podiums, towers and setbacks change both the picture and the analyses. Start with Overture's `building_part` layer and roof attributes, which the app ignores today; check their coverage in Melbourne and Sydney first. A LiDAR bake (paper 9) is the larger follow-on.

Items 1 and 2 are contained rendering changes. Items 3 and 4 touch geometry that the analyses and exports share, so they need a blast-radius check.

### Is WebGPU or a new rendering stack warranted for graphics alone?

**No.** Stay on Three.js and WebGL.

- None of the four upgrades needs WebGPU.
- On a model of similar size, WebGPU rose from 85 to 120 fps on a new Mac and fell from 25 to 3.2 fps on an older laptop (paper 2). CityCut's users will have both.
- CityCut's measured waits come before the first frame. The model page took 18.6 s to open, on a software renderer, and that time covers network and main-thread geometry work, which a new renderer does not remove.
- The effect chain (`postprocessing`, `n8ao`) would need checking or replacing. I did not test it.

**Reconsider if** a real-GPU profile of current `main` shows drawing is the bottleneck, if analyses move to GPU compute, or if a splat layer becomes a product goal.

### Looked for but not used

- **CDLOD** (Strugar) and **Procedural Modeling of Buildings** (Müller et al., 2006): the full text could not be opened, so neither is listed as a paper. Geometry clipmaps and FaçAID cover the same ground.
- **FusionRender** (WebGPU, 2024): the site blocked automated reading.
- **Virtual shadow maps:** the papers found target many lights or very large scenes. CityCut has one sun and one site.
