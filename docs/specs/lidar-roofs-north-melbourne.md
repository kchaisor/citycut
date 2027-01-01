# Feature: Real roofs from scans (North Melbourne test)

## What it does

A test of the Netherlands (3DBAG) method on one 1 km square of North Melbourne, centred near Errol Street. Every building gets its real roof shape fitted from the council's open 3D point cloud by roofer, the free tool that modelled all 10 million Dutch buildings. Walls stay straight; roofs show gables, hips, skillions, sawtooth sheds and height steps.

Three cheap extra sources go in:

- **Roof colour** from the colour stored in each scan point, averaged per roof plane.
- **Storeys, build year and use** from the council's land use census, to place floor lines.
- **The council's 2023 roof types**, as a check on roofer's labels.

Walls get rule-based detail drawn in the shader: floor lines, window rows by use (punched windows on houses, glazed bands on shops and offices, a high strip on warehouses) and a parapet on flat roofs. The model notes that window detail is illustrative.

The square is built once, offline, into one compressed tile; the app loads it like any other layer.

## What it looks like

Screens this touches: the 3D model view (building look only), as one more trial look next to Simple, Detailed and Photo mesh, chosen the same way (a web address switch, no new buttons). No new panels.

Sketch or screenshot: one screenshot of the square from a 45° view, beside today's Simple look from the same camera.

## How we'll know it works

- [ ] At least 90% of buildings in the square get a fitted roof; the rest fall back to today's block, and the note shows the count.
- [ ] Roof labels agree with the council's 2023 roof types for at least 80% of the buildings that have one.
- [ ] Terrace rows show their separate pitched roofs, and warehouses show sawtooth or skillion roofs where the scan has them.
- [ ] Roof colours match an aerial photo by eye (red tile, grey steel, white membrane).
- [ ] Buildings line up with the streets within about a metre.
- [ ] The note shows tile download size, triangle count and how long the build took.

## Out of scope

- Anywhere outside this square, and statewide LiDAR (licensed; needs the state's agreement first).
- Real windows from photos (Mapillary, oblique aerial or the council photo mesh).
- Heritage-era facade styles.
- Rhino export of the new roofs; it can follow the test.
- Phone layout.

## Estimated runs

- 1 run: fetch the square's point cloud tiles, footprints and census rows; install roofer; check they line up.
- 1 run: fit the roofs, roof colours and roof labels; compare with the council's roof types.
- 1 run: pack the tile and add the trial look with shader facades.
- 1 run: screenshot and notes.
- About 4 runs in all.

## Sources

- City of Melbourne, 3D Point Cloud 2018 (May 2018, 7.5 cm photo-derived, colour), CC BY.
- City of Melbourne, 2023 Building Footprints, CC BY 4.0 (already used).
- City of Melbourne, Buildings with name, age, size, accessibility and bicycle facilities (land use census), CC BY.
- roofer, 3DBAG / 3DGI, GPLv3 (run offline; the tool is not shipped in the app).

Risk: this point cloud comes from photos, not laser, so walls and dark roofs are noisier than in the Dutch LiDAR. If roofer struggles, that is itself the answer on whether to ask the state for its laser scans.

## Change, 1 Jan 2027

Kelvin found the roofer roofs and outlines too jagged after two polish rounds, and chose to rebuild from the aerial photos. Outlines now come from the council footprints, squared and snapped to the City of Melbourne 2018 aerial photos (10 cm, CC BY). Roofs are standard flat, gable, hip or shed shapes from the council's roof type, with heights and ridge direction from the 2018 scan. roofer is no longer used. Outside the City of Melbourne there is no free aerial photo, so a statewide version would square the Overture outlines and pick the roof type from the scan.
