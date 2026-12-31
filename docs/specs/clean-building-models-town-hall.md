# Feature: Clean building models from council data (Town Hall block test)

## What it does

A test on one CBD block, the Town Hall block (Swanston, Collins, Russell and Little Collins streets), to build one clean model per building from free council data in Blender, with no Google mesh.

- **Shape:** each building is built from the council's 2023 footprints: podium, tower and plant room parts with their own heights, and the council's roof type. Walls are straight and roofs are flat or pitched, so there are no melted edges.
- **Colour and detail:** the council's 2020 photo model is projected onto those clean walls and roofs in Blender, so each building keeps its real facade colour and windows on simple geometry.
- **Newer buildings:** where the 2023 footprints or the council's development records show a building finished after the 2020 photos, it gets the clean shape with plain walls, not a wrong old photo.

Each building is a separate, named object, so it can be picked, hidden or exported on its own.

## What it looks like

Screens this touches: the 3D model view (building look only), as a new trial look next to Simple, Detailed and Photo mesh. No new panels or buttons.

Sketch or screenshot: one screenshot of the block from the same camera as the Photo mesh look, side by side.

## How we'll know it works

- [ ] Each building on the block is its own clean model with straight walls and the council's roof shape.
- [ ] Facades show the 2020 photo colour and windows, with no melted edges or gaps.
- [ ] Buildings newer than 2020 show plain walls, not old photos of the site.
- [ ] The block lines up with the streets within about a metre.
- [ ] The note shows download size and triangle count for the block.

## Out of scope

- Any block other than the Town Hall block.
- Google 3D tiles (their terms don't allow copying them into models).
- Hand modelling, interiors, balconies or awnings.
- Exporting the new models to Rhino; that can come after the test.
- Phone layout.

## Estimated runs

- 1 run: pull the block's footprints, development records and photo-model tiles, and check they line up.
- 2 runs: build the clean models and project the photo colour in Blender.
- 1 run: show the block in the 3D view and take the comparison screenshot.
- About 4 runs in all.

## Sources

- City of Melbourne, 2023 Building Footprints, CC BY 4.0 (already used for heights).
- City of Melbourne, 3D Textured Mesh (Photomesh) 2020, CC BY 4.0.
- City of Melbourne, Development Activity Monitor, CC BY 4.0.
