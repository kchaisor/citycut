# Feature: Google 3D reference look

## What it does

Adds a fourth look to the CBD buildings trial (draft PR 363): Google's Photorealistic 3D Tiles streamed live into the 3D view, so Kelvin can check a site against more recent capture than the council's 2020 photo mesh. It is a reference to look at only.

## What it looks like

Screens this touches: the 3D model view (building look only), the same one as the trial.

- Opened with `?detail=google` like the other trial looks.
- The first time, a small field asks for a Google Maps API key. The key is kept in this browser only, never in the code or the repo.
- The Google tiles are clipped to the cut square and replace the generated city, like the Photo mesh look. The plinth stays.
- The Google logo and the data credits Google sends stay visible in the corner of the 3D view, as Google's terms require.

Sketch or screenshot: one screenshot from the same camera as the other three looks.

## How we'll know it works

- [ ] With a valid key, the 1 km CBD square shows Google's 3D city lined up with the streets.
- [ ] The Google logo and credits show the whole time it is on screen.
- [ ] Without a key, or if Google refuses the key, the view says so and falls back to the Simple look. Nothing is made up.
- [ ] Each model open counts as one Google request (one root tileset request per session), shown in the console.
- [ ] Rhino and PNG exports, sun, wind and views ignore the Google tiles.

## Out of scope

- Saving, caching, exporting or editing Google's mesh: Google's terms forbid it.
- Any use outside the live 3D view: Rhino, Illustrator, analysis, Blender.
- Showing the capture date per area: Google doesn't publish it.
- Phones.

## Cost

Photorealistic 3D Tiles: 1,000 free root requests a month, then US$6 per 1,000 (Google pricing list, Dec 2026). One model open is about one request, so trial use should stay free. A Google Cloud billing account is still needed to make the key.

## Estimated runs

- 1 run: add the tiles renderer, key field and credits.
- 1 run: line up, clip and screenshot.
- About 2 runs in all.
