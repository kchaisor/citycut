# Feature: High-quality CBD buildings (1 km trial)

## What it does

A trial on one 1 km square of the Melbourne CBD to show two ways of getting better-looking buildings, side by side with today's model, so Kelvin can pick one before anything is rolled out.

- **A. Detailed massing (generated):** use the council's 2023 building footprints, which already split each building into parts (podium, tower, plant room) with their own heights, plus a roof type (flat, gable, hip, pyramid, shed). Build stepped forms with real roof shapes, then add floor lines and window bands drawn on the walls by use and height. Today CityCut gives each council building a single extrusion and a flat roof.
- **B. Council photo mesh:** the City of Melbourne 2020 photo-textured mesh (2 cm photos, OBJ tiles, CC BY 4.0). Download the tiles for the square, clean, clip and shrink them in Blender on Kelvin's computer, and show the result as a "Photo mesh" look in the 3D view.

The simple shapes stay underneath in both, so sun, wind and views keep working at today's speed.

## What it looks like

Screens this touches: the 3D model view (building look only). For the trial, a temporary "Building detail" choice in the Buildings panel: Simple (today), Detailed, Photo mesh.

Sketch or screenshot: three screenshots of the same CBD square from the same camera, one per option.

## How we'll know it works

- [ ] The same 1 km CBD square opens in all three looks, from the same camera.
- [ ] Detailed shows stepped podiums and towers and pitched roofs where the council says gable, hip or pyramid.
- [ ] Photo mesh lines up with the streets and map within about a metre.
- [ ] For each look, the note shows load time, download size and triangle count.
- [ ] Sun, wind and views give the same numbers as today in every look.

## Out of scope

- Anywhere outside the City of Melbourne, and any statewide rollout.
- Hand modelling of buildings.
- Vicmap 3D buildings (needs an access request).
- Exporting the photo mesh to Rhino or Illustrator.
- Phone layout.

## Estimated runs

- 1 run: check the photo mesh tiles download and are usable.
- 3 runs: detailed massing (stepped parts, roofs, wall lines).
- 2 runs: photo mesh clean-up in Blender and loading it in the 3D view.
- 1 run: comparison screenshots and numbers.
- About 7 runs in all.

## Sources

- City of Melbourne, 2023 Building Footprints, CC BY 4.0 (already used for heights).
- City of Melbourne, 3D Textured Mesh (Photomesh) 2020, CC BY 4.0.
