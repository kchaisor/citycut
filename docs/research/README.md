# CityCut research: what we found and what to do next

Written 30 Dec 2026 for Kelvin. Research only; no app code was changed.

## 1. Summary

This folder holds one check of CityCut as it stands today ([audit.md](audit.md)) and three reviews of published research: [graphics.md](graphics.md), [speed.md](speed.md) and [accuracy.md](accuracy.md). This page pulls them together.

**Conclusion.** CityCut does not need a rebuild. Its biggest problems are specific and fixable in the app you have. Some sun, shadow and wind studies treat a tower on a podium as one full-width tower. Buildings just outside the cut cast no shadow. Most heights outside the City of Melbourne are estimates, not measurements. The page also freezes while the city is built. Fix the first two, then the freeze, then find better height data.

**One decision for you:** is CityCut, now or later, a commercial product? Two of the datasets reviewed are for non-commercial use only (see step 5).

## 2. Where CityCut is today

CityCut is an early-stage study tool, not a survey. The main measurements are from one 1.5 km cut at Pyrmont, taken on 26 Nov 2026. The app has changed since then.

- **It handles failed data sources well.** It falls back, or tells the user what is missing (`arcgisQuery.ts`).
- **Podiums and towers are wrong in five studies.** Plan shadows, ground sun, viewshed (what can be seen from a path), wind and sky angle use the tallest height across the whole footprint. The 3D model does it correctly (`buildingShadows.ts`, `sunHoursGroundPlan.ts`, `viewshed.ts`, `groundWindField.ts`, `skyAngle.ts`).
- **Heights are weak outside the City of Melbourne.** With no better data, the app assumes 3 m a storey, or 9 m for a whole building (`buildingHeightResolve.ts`, `buildingFallbackHeight.ts`).
- **Sun studies have two blind spots.** Buildings outside the cut are ignored (`facadeOcclusionMesh.ts`). Every site uses Melbourne's clock, which is right for Victoria and NSW but wrong in places such as Perth or London (`solar.ts`).
- **The page freezes while it builds the city.** The work runs in the same place that handles clicks and scrolling (`Scene3D.tsx`, `buildCity.ts`, `contourTerrain.ts`).
- **The model is heavy.** Pyrmont used about 2.3 million triangles, the small flat pieces that make up a 3D surface. Most appear to be ground, roads and parks, not buildings (`terrainDrape.ts`, `groundRoads.ts`).
- **It downloads the same data again.** Re-cutting Pyrmont fetches about 7.3 MB again (`enrichmentPmtilesSource.ts`). Nothing shows until the slowest of 14 sources finishes (`App.tsx`).
- **Exported images are rougher than the screen.** PNGs miss the soft corner shading and edge smoothing (`capturePng.ts`, `captureViewportPng.ts`).

## 3. Ranked way forward

Biggest wins first. The order is my judgement from the audit and reviews. "Runs" are Claude Code sessions. Hours are Claude's working time, including checks but not your review time. **All effort figures are estimates.**

| Rank | Step | Type | Runs | Hours | Risk |
|---|---|---|---|---|---|
| 0 | Measure first | Check | 1 | 0.5 | None |
| 1 | Use the real stepped building shape in every study | Quick fix | 2–3 | 1–2 | Medium |
| 2 | Correct the sun studies: neighbours and clock | Quick fix | 2–3 | 1–2 | Medium |
| 3 | Remove repeated work when building the city | Quick fix | 1–2 | 0.5–1 | Low |
| 4 | Build the city in the background | Bigger | 3–5 | 2–4 | Medium–high |
| 5 | Better building heights | Bigger, data | 3–5 | 2–4 | Medium–high |
| 6 | Keep downloads and show layers as they arrive | Bigger | 2–4 | 1–3 | Medium |
| 7 | Better exported images and sharper 3D shadows | Quick fix | 2–3 | 1–2 | Low–medium |
| 8 | Simplify the ground | Bigger, rendering | 3–5 | 2–4 | High |

**Step 0, measure first.** Time today's app on a computer with a real graphics card. Split the wait into downloading, building and drawing, and count triangles by layer. No such test exists yet, and the result could reorder steps 3, 4, 6 and 8.

### Quick code fixes

**1. Use the real stepped shape in every study**
- **Do:** give the five studies the same podium and tower blocks the 3D model uses. Fix courtyards too; the code suggests they wrongly score zero sun.
- **Gain:** plan shadows shrink to the right size, and studies agree with the 3D view. It helps most in the City of Melbourne, where the height data is best.
- **Risk:** results people have already seen will change. Test one podium tower and one courtyard building.
- **Papers:** [3DBAG](https://arxiv.org/abs/2201.01191) (stepped building models), [URock](https://gmd.copernicus.org/articles/16/5703/2023/) (wind around stacked blocks), [VoxCity](https://arxiv.org/html/2504.13934) (one shared model for every study).

**2. Correct the sun studies**
- **Do:** load a ring of nearby buildings that cast shadows but are not drawn, counted or exported. Use the site's own time zone. Until the ring exists, warn that sun is overstated near the edges.
- **Gain:** more reliable sun results near the edges. In midwinter, a 100 m tower can throw a shadow of about 300–360 m on flat ground. The clock fix only changes results outside Victoria and NSW.
- **Risk:** more data to download, and the neighbours' heights may also be guesses.
- **Papers:** [solar envelope review](https://www.mdpi.com/1996-1073/13/13/3302) (surrounding heights and time window are core inputs), [city solar study](https://isprs-archives.copernicus.org/articles/XLVIII-4-W11-2024/167/2024/) (5.6 times the surfaces took only twice the time).

**3. Remove repeated work**
- **Do:** read each theme colour once, not once per ground point. Delete a road calculation that runs twice. Rejoin the model pieces that stay split after the opening animation.
- **Gain:** a shorter freeze and possibly smoother movement. The size of the gain is unknown until step 0.
- **Papers:** none needed. These are housekeeping fixes found by the audit.

**7. Better exported images and sharper 3D shadows**
- **Do:** give PNG exports the same corner shading and edge smoothing as the screen. Then fit the shadow detail to the area in view, not the whole site.
- **Gain:** better presentation images. On a 1.5 km cut, shadow detail could go from about 1 m to about 0.3 m when framing a 400 m area. This changes the 3D picture only, not sun-hours results.
- **Risk:** shadow edges may shimmer as the view changes. Updating only when the camera rests should limit this.
- **Papers:** [Sample Distribution Shadow Maps](https://www.intel.com/content/dam/develop/external/us/en/documents/sampledistributionshadowmaps-siggraph2010-notes-181237.pdf). [GTAO](https://www.iryoku.com/downloads/Practical-Realtime-Strategies-for-Accurate-Indirect-Occlusion.pdf) offers better corner shading later; the export fix does not need it.

### Bigger data or rendering work

**4. Build the city in the background**
- **Do:** move the heavy building work into a "worker", a helper that runs behind the page.
- **Gain:** the page should stay usable while the model builds. The total wait may not shrink much.
- **Risk:** it touches the core of the 3D model. Theme colours must be passed across, or your colours will be lost.
- **Papers:** [ParaWeb](https://arxiv.org/html/2608.19935) (what suits workers), [WebAssembly against native code](https://www.usenix.org/conference/atc19/presentation/jangda) (a faster language alone is a smaller gain).

**5. Better building heights**
- **Do, in order:** set storey height by building use. Read the building parts CityCut ignores in Overture, its main map source. Then trial 3D-GloBFP as a labelled "modelled" height, and keep it only if it beats today's default when tested in the City of Melbourne.
- **Gain:** better low-rise streets outside the City of Melbourne. 3D-GloBFP reports a typical error of 2.23 m for Australia. It is weaker for towers.
- **Risk:** a modelled height can look like a measured one, so it must be labelled.
- **Licence limits:**
  - GlobalBuildingAtlas heights are **non-commercial only**.
  - FABDEM, a ground-level dataset, is also **non-commercial only**.
  - 3D-GloBFP version 4 is CC BY 4.0, an open licence that needs credit. Check that it also covers the Oceania files.
- **Later, not costed here:** make stepped blocks from LiDAR (laser-scanned heights), starting with Sydney. It is the only route reviewed to measured towers outside the City of Melbourne. NSW coverage, quality and licence were not checked.
- **Papers:** [3D-GloBFP](https://essd.copernicus.org/articles/16/5357/2024/), [GlobalBuildingAtlas](https://essd.copernicus.org/articles/17/6647/2025/), [OpenStreetMap tag quality](https://ual.sg/publication/2023-bae-osm-qa/), [EUBUCCO](https://pmc.ncbi.nlm.nih.gov/articles/PMC10027854/), [VoxCity](https://arxiv.org/html/2504.13934), [3DBAG](https://arxiv.org/abs/2201.01191), [FABDEM](https://iopscience.iop.org/article/10.1088/1748-9326/ac4d4f).

**6. Keep downloads and show layers as they arrive**
- **Do:** save map data between cuts. Show ground and buildings first, then parcels, trees and planning layers.
- **Gain:** a repeat cut at Pyrmont would avoid about 7.3 MB of downloads. First-time users would see something sooner.
- **Risk:** saved data can go stale. The current code turns saving off on purpose, and the reason is not recorded, so find out first.
- **Papers:** [FlatCityBuf](https://isprs-archives.copernicus.org/articles/XLVIII-4-W15-2025/17/2025/) (fetching and showing city data in pieces), [city models on the web](https://doi.org/10.1016/j.envsoft.2026.106863) (keeping recent pieces).

**8. Simplify the ground**
- **Do:** use large triangles where the ground is flat and small ones where it is not. Keep the full detail for studies and exports.
- **Gain:** a lighter model that should move more smoothly, if step 0 confirms the ground is the heavy part.
- **Risk:** ground, roads, water and building bases must all change together, or gaps will show. That is why it sits last here, although the speed review places it second.
- **Papers:** [RTIN](https://cs.arizona.edu/sites/default/files/TR97-09.pdf) (the best fit), [quadric simplification](https://www.cs.princeton.edu/courses/archive/fall06/cos526/papers/garland97.pdf) (an alternative).

Steps 1, 2, 4, 5 and 8 need a blast-radius check (what else could break) before coding. New features need a short spec and your OK.

## 4. Would a bigger change beat small fixes?

**No.** Keep the current engine and fix it step by step.

- **WebGPU renderer (a newer way for browsers to use the graphics card): no.** On a model close to Pyrmont's size, a new Mac went from 85 to 120 frames a second. An older laptop fell from 25 to 3.2, and a phone crashed ([study](https://doi.org/10.1016/j.envsoft.2026.106863)). It would not fix the build freeze or the downloads.
- **3D Tiles pipeline (streaming a city in pieces): no, at today's 2 km limit.** It suits roaming a whole city prepared in advance. CityCut builds one small site from live data and user edits.
- **A different engine: no.** The reviews compared drawing methods, not every engine on the market. But the main problems are in the data, the studies and the build step, so a new engine would leave them in place.
- **Photo-based 3D scenes (Gaussian splatting): no.** One 2.7 km² test city needed 5,620 images ([CityGaussian](https://arxiv.org/html/2404.01133v3)). The result has no clean surfaces to measure or send to Rhino.

**Think again if** cuts grow well past 2 km, step 0 shows drawing is the real bottleneck, or sun studies stay slow. In that last case, WebGPU could speed up the calculations alone ([Shadow Accrual Maps](https://ar5iv.labs.arxiv.org/html/1907.04435)).

## 5. Total time and Claude usage (estimate)

| Group | Runs | Claude's hours |
|---|---|---|
| Step 0 and quick fixes (1, 2, 3, 7) | 8–12 | 4–7.5 |
| Bigger work (4, 5, 6, 8) | 11–19 | 7–15 |
| **Total** | **19–31** | **11–22.5** |

These are rough planning figures, not quotes. They assume about 30–45 minutes a run and 2–3 polish rounds at most. They leave out your review time, the LiDAR work and any licence questions. I suggest approving step 0 and step 1 first, then deciding on the rest.

## 6. Paper counts

| Area | Papers |
|---|---|
| Graphics | 14 |
| Speed | 12 |
| Accuracy | 12 |
| **Total entries** | **38** |

Three papers appear in two reviews each (RTIN, 3DBAG and the city-models-on-the-web study), so there are **35 different papers**. The graphics review lists the **3D Tiles standard separately**; it is not counted. Items the reviews marked as not used are not counted either.

## 7. How far to trust this

- **No gain has been measured in CityCut.** The reviews reason from papers and code. Nothing was built or tested.
- **The audit has gaps.** The app was not run for it. The Pyrmont measurements are older than several recent changes and used no real graphics card. Item and download counts are usable; drawing speeds are not.
- **Most papers were read in part.** A few were read in full. For most, the main sections were read, and some results tables could not be opened. Each entry has a "Read status" line saying what was read.
- **No counted paper was abstract-only, but one is close.** For Sample Distribution Shadow Maps, only the abstract and the authors' slides were read, not the paper itself. Two abstract-only papers in the accuracy review are listed as "not used".
- **Some papers are recent preprints,** meaning they may not have been checked by other experts yet. ParaWeb is the one used in the steps above.
- **Paper figures come from other places and machines.** Many datasets are European. Treat the numbers as a guide, not a promise.
- **This page was written from the four documents only.** The papers and links were not reopened or rechecked.
