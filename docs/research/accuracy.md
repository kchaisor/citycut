# Accuracy: literature review

Written 30 Dec 2026 against [`audit.md`](audit.md) (`a5effca`). Research only; no code was changed.

**Short answer.** CityCut's biggest accuracy errors are not about roof detail. They come from treating a tower on a podium as one full-width tower, ignoring buildings just outside the cut, and guessing heights outside the City of Melbourne. The first two are code fixes that need no new data. The third needs a new height source, and the most accurate-looking global one is licensed for non-commercial use only.

## How the papers map to the audit

| Audit gap | Papers | What they suggest |
|---|---|---|
| Podium-and-tower buildings drawn as full-width towers in five analyses (6.2; gap 1) | 3, 6 | Give every analysis the same stepped blocks the 3D model already uses |
| No measured heights outside the City of Melbourne (6.1; gap 2) | 1, 2, 10, 11, 12 | Add a labelled "modelled height" tier above the 9 m default |
| Nothing outside the cut casts a shadow (6.3; gap 6) | 5 | Surrounding buildings are a core input. Load a ring of them for the sun studies |
| Melbourne's clock used everywhere (6.3; gap 5) | 5 | A code fix. The paper only shows how much the time window matters |
| Flat roofs (gap 14) | 3, 4 | Lower priority for shadows than correct heights and steps |
| Local metres off by 0.1–0.2% (6.5; gap 21) | 7 | Use a map projection centred on the site |
| Buildings seated at the lowest corner (6.4; gap 17) | 3, 8 | Separate where the walls start from where the height is measured |
| Global terrain fallback (6.4) | 9 | The fallback model still contains traces of buildings |
| Rule-based wind with no validation (6.7; gap 20) | 6 | Test against published wind-tunnel cases |
| Mixed sources and lost building parts (6.8) | 10, 11, 12 | Record source and height definition per building; never average parts |

**How to read the entries**

- Web pages were opened with WebFetch, through a reading agent that returned quoted text. Where only a PDF existed, I read its saved pages directly.
- "For CityCut" lines are my reasoning, not claims made by the paper. **No gain has been measured in CityCut.**
- "Derived" means arithmetic on figures in the paper, the audit or the code.
- Papers were chosen for relevance. I did not check citation counts.

---

## (a) Footprint and height extraction

### 1. GlobalBuildingAtlas

- **Citation:** Xiao Xiang Zhu, Sining Chen, Fahong Zhang, Yilei Shi, Yuanyuan Wang. "GlobalBuildingAtlas: an open global and complete dataset of building polygons, heights and LoD1 3D models." *Earth System Science Data* 17, 6647–6668, 2025.
- **Link:** [ESSD article](https://essd.copernicus.org/articles/17/6647/2025/) · [data repository](https://github.com/zhu-xlab/GlobalBuildingAtlas)
- **Read status:** Read: HTML abstract, data, method, height results and limitations. Its results tables are images and were not read.
- **What it does:** Estimates heights from 3 m satellite images, mostly from 2019, using a model trained on aerial LiDAR. Typical height error (RMSE) is 5.5 m worldwide and **1.5 m in Oceania**, the best of any region. The authors warn of "underestimation of the heights in high-rise building areas".
- **For CityCut:** A candidate for a new tier just above the default in `buildingHeightResolve.ts:12-32`, where Pyrmont's 646 buildings now sit. It cannot fix towers: each footprint gets one height, the **maximum** inside it, which repeats the podium error.
- **Blocker:** The repository licenses the heights and block models **CC BY-NC 4.0 (non-commercial)**. Settle that before any trial.

### 2. 3D-GloBFP

- **Citation:** Yangzi Che, Xuecao Li, Xiaoping Liu, Yuhao Wang, Weilin Liao, Xianwei Zheng, Xucai Zhang, Xiaocong Xu, Qian Shi, Jiajun Zhu, Honghui Zhang, Hua Yuan, Yongjiu Dai. "3D-GloBFP: the first global three-dimensional building footprint dataset." *Earth System Science Data* 16, 5357–5374, 2024.
- **Link:** [ESSD article](https://essd.copernicus.org/articles/16/5357/2024/) · [dataset, version 4](https://zenodo.org/records/15487006)
- **Read status:** Read: HTML abstract, data, method and main results.
- **What it does:** Predicts a 2020 height for each footprint from radar, satellite and terrain data, with a separate model for each of 33 regions. RMSE for **Australia is 2.23 m**. Buildings of 20 m or more have "more significant uncertainties", and high-rises tend to read low.
- **For CityCut:** The more usable first trial, because the version 4 record is **CC BY 4.0**. That record describes additions on other continents, so check the licence on the Oceania files too. Its footprints differ from Overture's, so heights must be matched by overlap.
- **Limit for both 1 and 2:** Good for filling in low-rise streets, weak for the towers that dominate shadows. Label them "modelled", never "measured", and test first against City of Melbourne heights.

### 3. Stepped and roofed models for a whole country (3DBAG)

- **Citation:** Ravi Peters, Balázs Dukai, Stelios Vitalis, Jordi van Liempt, Jantien Stoter. "Automated 3D Reconstruction of LoD2 and LoD1 Models for All 10 Million Buildings of the Netherlands." *Photogrammetric Engineering & Remote Sensing* 88(3), 165–170, 2022.
- **Link:** [arXiv](https://arxiv.org/abs/2201.01191) · [TU Delft record](https://repository.tudelft.nl/record/uuid:2f82cab7-8626-4ae0-a4b7-44c5503ed70f)
- **Read status:** Read: arXiv PDF pages 2–12 (method, results, conclusions).
- **What it does:** Splits each footprint along roof lines found in LiDAR, then merges neighbours less than **3 m** apart in height. The result is a stepped block model ("LoD1.3"). Each part takes the 70th percentile of its roof points. Full roof models are within 31 cm RMSE for 95% of buildings. The LiDAR had about 8 points per square metre.
- **For CityCut:** Stepped blocks are exactly what `extrusionParts` stores. The authors call them more accurate than single blocks for simulations that use block-shaped buildings. The 3 m rule is a sound test for when a podium needs its own part.
- **Also useful:** Ground level is the 5th percentile of ground points within 4 m of the building. That is steadier than the single lowest corner in `footprintBase()` (`terrain.ts:318`).
- **Blocker:** It needs classified LiDAR and an offline bake. [`graphics.md`](graphics.md) covers the same paper from the visual side.

---

## (b) Planning envelope, shadows and wind

### 4. Do finer models give better shadows?

- **Citation:** Filip Biljecki, Hugo Ledoux, Jantien Stoter. "Does a Finer Level of Detail of a 3D City Model Bring an Improvement for Estimating Shadows?" Book chapter, Springer, 31–47, 2017.
- **Link:** [TU Delft record](https://repository.tudelft.nl/record/uuid:3e3904ee-8581-457c-9d18-6d37b582a5d8) · [author PDF](https://repository.tudelft.nl/file/File_c10708ac-db09-4273-9c5d-8183dafb08fc)
- **Read status:** Read: abstract, plus the author PDF from section 2.2 to the conclusions (method, results, discussion).
- **What it does:** Compares ground shadows from 400 computer-generated buildings at eight levels of detail and 81 sun positions. Going from plain blocks to simple roofs cut the shadow area error from 16.2% to 13.1%. The authors call the gain "almost negligible" for the shadow as a whole.
- **For CityCut:** Pitched roofs (gap 14) should not come first for the sun studies. They matter more for roof sun and for appearance.
- **Do not over-read it:** Giving each part its own height also barely helped here (30.1% to 29.9% mismatch). These were generated buildings, house-like in the figures, not slim towers on wide podiums. It is **not** evidence against fixing gap 1.

### 5. Solar envelope methods

- **Citation:** Miktha Farid Alkadri, Francesco De Luca, Michela Turrin, Sevil Sariyildiz. "Understanding Computational Methods for Solar Envelopes Based on Design Parameters, Tools, and Case Studies: A Review." *Energies* 13(13), 3302, 2020.
- **Link:** [MDPI article](https://www.mdpi.com/1996-1073/13/13/3302)
- **Read status:** Read: HTML abstract and sections 1–6. The data in Tables 1 and 2 was not visible.
- **What it does:** A solar envelope is the largest volume a site can hold without taking protected sun from its neighbours. The review compares three ways to build one: sun-angle geometry, fixed obstruction angles per side, and carving a block with sun directions. Common inputs include site orientation, **surrounding building height**, start and end times, and hours of sun required. A longer protected window leaves a smaller envelope.
- **For CityCut:** The carving method suits gap 19. Cut the parcel's allowed volume with sun directions for the dates and hours in `SHADOW_STANDARDS` (`solar.ts:11`), then show it beside the Blocks massing (`masterPlanStandards.ts`).
- **Prerequisites:** The window and the neighbours must be right first. That means fixing the Melbourne clock (`solar.ts:3`) and loading buildings outside the cut (`sunHoursGroundPlan.ts:126`, `facadeOcclusionMesh.ts:30`). The review does not discuss time zones; that link is mine.

### 6. URock: a fast wind model, tested in a wind tunnel

- **Citation:** Jérémy Bernard, Fredrik Lindberg, Sandro Oswald. "URock 2023a: an open-source GIS-based wind model for complex urban settings." *Geoscientific Model Development* 16, 5703–5727, 2023.
- **Link:** [GMD article](https://gmd.copernicus.org/articles/16/5703/2023/)
- **Read status:** Read: HTML abstract, method, evaluation and discussion. Its tables are images, so run times and correlation values were not read.
- **What it does:** Sets wind speeds in zones around each building using wind-tunnel rules, then adjusts the whole field so air is neither created nor lost. Touching buildings of different heights become **stacked blocks**, each with its own zones. It was compared with wind-tunnel data for four building layouts and one tree.
- **For CityCut:** The closest published relative of `groundWindField.ts`. Two ideas transfer: read stacked parts instead of one height (`:197`), and test the field against the same wind-tunnel layouts. CityCut's wind specs name no such comparison (audit 6.7).
- **Limits:** It handles flat ground only and reads low in compact areas. One set of its rules is valid only to about 20 m and may err more among skyscrapers. I found no zone for downwash, so it would not close that part of gap 20. Keep the "Indicative only" label.

---

## (c) Coordinates and terrain

**Web Mercator is not the problem here.** CityCut turns tile coordinates into longitude and latitude, then into local metres (`geo.ts:26`), so it does not draw geometry in stretched Web Mercator units. The real issue is the fixed degree lengths in `geo.ts:3-7`.

### 7. Low-distortion projections for CAD and BIM

- **Citation:** Christian Clemen, Enrico Romanschek. "6326 Shades of Georeferencing BIM - Low distortion projections (LDP) for the German Railway." *ISPRS Archives* XLVIII-4/W15-2025, 47–53, 2025.
- **Link:** [ISPRS article](https://isprs-archives.copernicus.org/articles/XLVIII-4-W15-2025/47/2025/)
- **Read status:** Read: full PDF (all 7 pages).
- **What it does:** Regional map grids stretch or shrink distances, by up to 15 cm per kilometre in the German railway's grid. The fix is a standard map projection **centred on the site**, with a scale set by the site's height. That brings the error under 5 parts per million (5 mm per kilometre). Heights stay as ordinary surveyed heights.
- **For CityCut:** Use the same idea for the on-screen model. `proj4` is already installed, and a site-centred projection in `toLocal()` and `fromLocal()` would remove the audit's 0.1–0.2% error, or 2–4 m across a 2 km cut.
- **Rhino export:** MGA is right for lining up with survey files, but it is not exactly true to scale. Derived from the MGA scale formula, a real kilometre draws about 6 cm short in Sydney, almost exact in Melbourne and 40 cm short in Brisbane. A line in the export notes would do. Outside Australia the grid itself is wrong (`crs.ts:11`); that needs proper UTM settings.

### 8. Joining buildings to terrain

- **Citation:** J. Yan, S. Zlatanova, M. Aleksandrov, A. A. Diakite, C. Pettit. "Integration of 3D objects and terrain for 3D modelling supporting the digital twin." *ISPRS Annals* IV-4/W8, 147–154, 2019.
- **Link:** [ISPRS article](https://isprs-annals.copernicus.org/articles/IV-4-W8/147/2019/)
- **Read status:** Read: abstract, plus PDF pages 149–153 (method, discussion, experiment, conclusions).
- **What it does:** Projects each footprint onto the ground to find the line where building meets terrain. Walls run from that line up to a flat roof, and the ground is rebuilt to share the same line. Projecting only corners is lighter; projecting whole edges follows the slope better. It was shown on 98 buildings at UNSW in Sydney, using Rhino and Grasshopper. No accuracy figures are given.
- **For CityCut:** Sampling whole edges fixes long walls floating over a dip, which `footprintBase()` (`terrain.ts:318`) misses because it checks corners only.
- **Design point:** One number now does two jobs. Split it: walls start just below the lowest edge point, while roof height is measured from a steadier ground level, such as paper 3's. The 3D model, plan shadows, viewshed, sky angle and sun hours all call `footprintBase()`, so they must change together. The Rhino export does not call it directly; check it separately.

### 9. FABDEM: terrain with buildings and forests removed

- **Citation:** Laurence Hawker, Peter Uhe, Luntadila Paulo, Jeison Sosa, James Savage, Christopher Sampson, Jeffrey Neal. "A 30 m global map of elevation with forests and buildings removed." *Environmental Research Letters* 17(2), 024016, 2022.
- **Link:** [IOP article](https://iopscience.iop.org/article/10.1088/1748-9326/ac4d4f)
- **Read status:** Read: HTML abstract, main method sections, results and conclusions.
- **What it does:** The Copernicus 30 m elevation model includes building and tree heights. This corrects it with machine learning trained on LiDAR from 12 countries. Average error in built-up areas falls from 1.61 to 1.12 m. In the densest areas the median error falls from 1.90 to 0.19 m. Some building traces remain, and steep ground is less reliable.
- **For CityCut:** The app falls back to that same Copernicus model where no finer terrain exists (`terrain.ts:30`). There the ground can bulge under dense blocks, lifting everything on it. Melbourne uses LiDAR terrain, and contour ground is used where available, so this mainly affects cities outside Australia.
- **Blocker:** The paper offers the data for **non-commercial use**. The immediate step is free: tell the user when the ground comes from the 30 m global model.

---

## (d) Combining building sources

### 10. EUBUCCO

- **Citation:** Nikola Milojevic-Dupont, Felix Wagner, Florian Nachtigall, Jiawei Hu, Geza Boi Brüser, Marius Zumwald, Filip Biljecki, Niko Heeren, Lynn H. Kaack, Peter-Paul Pichler, Felix Creutzig. "EUBUCCO v0.1: European building stock characteristics in a common and open database for 200+ million individual buildings." *Scientific Data* 10, 147, 2023 (corrected April 2023).
- **Link:** [PubMed Central article](https://pmc.ncbi.nlm.nih.gov/articles/PMC10027854/)
- **Read status:** Read: HTML abstract, main method sections and parts of the technical validation. The correction notice was not read.
- **What it does:** Merges 50 government datasets with OpenStreetMap. Government footprints come first and OpenStreetMap fills gaps. Heights mean different things in different sources, such as eaves or highest point, so the definition is documented for each dataset.
- **For CityCut:** It supports the "council data first" order in `buildingHeightResolve.ts`. Two additions are worth copying: store what each height refers to, and keep the source's own ID. That would also expose the mislabelling at `overtureBuildings.ts:236-240`.
- **What not to copy:** In the Flanders data, where parts of one building had different heights, it merged them and took the **mean**. That erases podiums and towers.
- **Storey height:** The authors say a storey is typically 2.5 to 4 m. CityCut's fixed 3 m puts a 20-storey building at 60 m; at 4 m a storey it would be 80 m (derived).

### 11. How good are OpenStreetMap's building tags?

- **Citation:** Filip Biljecki, Yoong Shin Chow, Kay Lee. "Quality of crowdsourced geospatial building information: A global assessment of OpenStreetMap attributes." *Building and Environment* 237, 110295, 2023.
- **Link:** [authors' page](https://ual.sg/publication/2023-bae-osm-qa/) · [author PDF](https://ual.sg/publication/2023-bae-osm-qa/2023-bae-osm-qa.pdf)
- **Read status:** Read: abstract, plus PDF pages 5–12 (method, results, discussion).
- **What it does:** Checks every OpenStreetMap building worldwide. Only 4.6% have a storey count, 2.9% a height, and 7% at least one of the two. In a street-photo check, 72.2% of storey counts were exact and 93.3% were within one storey.
- **For CityCut:** Tags are rare but fairly trustworthy, so the default does most of the work in most places. Where a count exists, the bigger risk for tall offices is the 3 m assumption, not the count. A storey height by building use is a better first fix than distrusting the tags.
- **Small bug it touches:** The `osm_levels` tier is documented but never set (audit 6.1).

### 12. VoxCity

- **Citation:** Kunihiko Fujiwara, Ryuta Tsurumi, Tomoki Kiyono, Zicheng Fan, Xiucheng Liang, Binyu Lei, Winston Yap, Koichi Ito, Filip Biljecki. "VoxCity: A Seamless Framework for Open Geospatial Data Integration, Grid-Based Semantic 3D City Model Generation, and Urban Environment Simulation." *Computers, Environment and Urban Systems* 123, 102366, 2026.
- **Link:** [arXiv HTML](https://arxiv.org/html/2504.13934)
- **Read status:** Read: HTML abstract, data, method and discussion. The appendices were not fully read.
- **What it does:** Builds a city model from open data, then runs sun, sky-view and landmark-view studies on it. Missing heights in OpenStreetMap or Overture are filled from a second dataset. If several of its footprints overlap one building, the height is their average, **weighted by overlap area**.
- **For CityCut:** The closest published match to CityCut's own pipeline, and a ready rule for bringing in paper 1 or 2. It also runs every study on **one shared model**, which is the principle CityCut breaks in gap 1.
- **Limits:** Area-weighted averaging is fine for low-rise gaps but would blur a tower into its podium. Never apply it to buildings that already have parts. I found no test of its sun results against measurements, and no handling of buildings beyond the edge.

---

## Accuracy synthesis

### Quick fixes in the code, no new data

1. **Use the same massing in every analysis (gap 1).** `partsForBuilding()` in `facadeOcclusionMesh.ts:16` already returns the stepped blocks. Share it with plan shadows, ground sun, viewshed, wind and sky angle, and pass courtyard holes at the same time (gap 10). This helps most where the data is best, in the City of Melbourne. Check one podium tower and one courtyard building against the 3D shadows. *(Papers 3, 6, 12)*
2. **Get the sun window right (gaps 5 and 6).**
   - **Clock:** use the site's own time zone instead of `MELBOURNE_TZ`. Results in Victoria and NSW should not change.
   - **Neighbours:** load a ring of buildings that cast shadows but are not drawn, exported or counted. At the winter solstice, three hours either side of solar noon, a shadow is about 3.0 times a building's height in Sydney and 3.6 times in Melbourne (derived, flat ground). A 100 m tower therefore reaches about 300 to 360 m.
   - In the southern hemisphere the ring matters mostly to the north. Until it exists, warn that sun is overstated near the edges. *(Paper 5)*

### Upgrades that need data

3. **Fill missing heights, and say so (gap 2).** Before adding any dataset, vary storey height by building use and read Overture's `building_part` layer. Then trial 3D-GloBFP as a "modelled" tier above the default, matched by overlap area. Score it in the City of Melbourne, with buildings under and over 20 m reported separately, and adopt it only if it beats the current default. *(Papers 1, 2, 10, 11, 12)*
4. **Bake stepped blocks from LiDAR, starting with Sydney (gaps 2 and 14).** This is the only route here to measured towers and podiums outside the City of Melbourne. Take stepped blocks first and pitched roofs later, since roofs change ground shadows little. Coverage, point density and licence of NSW LiDAR were not checked. *(Papers 3, 4)*

### Smaller, worth doing alongside

- Centre the local coordinates on the site with `proj4` (gap 21, paper 7).
- Sample whole footprint edges, and separate wall base from height datum (gap 17, papers 3 and 8).
- Compare the wind field with published wind-tunnel layouts before refining it (gap 20, paper 6).

Items 1, 3 and 4 change geometry or heights that several analyses and exports share, so they need the blast-radius check first.

### Decision for Kelvin

Is CityCut, now or later, a commercial product? GlobalBuildingAtlas heights and FABDEM terrain are both limited to non-commercial use. If the answer is yes or maybe, rule them out and trial 3D-GloBFP only.

### Looked for but not used

- **Web Mercator** (Battersby et al., *Cartographica*, 2014): Read: abstract only, on the [USGS page](https://www.usgs.gov/publications/implications-web-mercator-and-its-use-online-mapping). The full PDF refused automated reading.
- **AUSGeoid2020** (Brown et al., *Journal of Geodesy*, 2018): not opened; the publisher asked for a login. [Geoscience Australia's page](https://www.ga.gov.au/scientific-topics/positioning-navigation/positioning-australia/geodesy/ahdgm/ausgeoid2020) says Australia's height datum differs from a level sea surface by about −0.5 to +0.5 m across the country. So check for a small step where `contourTerrain.ts` blends contours with the global terrain.
- **Heights without elevation data** (Biljecki, Ledoux and Stoter, 2017): Read: abstract only, on the [TU Delft record](https://repository.tudelft.nl/record/uuid:b4095b0b-b267-410a-add7-fd87d5d6ca8f). It reports a 0.8 m average error when predicting heights from building attributes. The full paper is worth getting before choosing storey heights.
- **Machine-learned pedestrian wind models:** found in search but not read, so none is listed. They learn from wind simulations, and CityCut has none to train or check against.
