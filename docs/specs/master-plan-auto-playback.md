# Feature: Watch Auto layout work out the best block

## What it does

When Auto layout runs on a parcel (new parcel, new block type, Auto switched on), the 3D view plays back the layouts Auto really compared, then settles on the winner. Nothing is invented: every frame is a layout Auto actually scored.

Inspired by the reference reel, where massing on each parcel swaps quickly between typologies (houses, slabs, perimeter blocks) while a small status pill at the bottom of the view says what just happened ("Massing updated", "2 parcel(s) with warnings"). Our own take:

- The parcel's massing shifts continuously through about 8 to 12 of the tried layouts in about 2 seconds, never cutting from one to the next. Between two tries, each building glides to its nearest match in the next layout: it slides, turns, stretches or shrinks its footprint and eases its height up or down. Buildings with no match grow up from the ground or sink into it. Everything stays solid white massing like the rest of the model, and the best try so far gets a thin outline.
- The shifting is a visual blend between real tries. The in-between frames are motion, not layouts that were scored.
- A small status pill at the bottom of the 3D view reads out each step: "Testing 7 of 24 · bars turned 30° · sun 64%", and at the end "Massing updated · Clause 55 · 3 storeys".
- Lift and stair cores stay hidden while the blocks shift, and appear with the winner once it settles or the search is skipped (28 Dec 2026, asked for by Kelvin).
- At the end the winner rises to full height and the pill fades.
- Skip: click anywhere or press Esc to jump straight to the result. A "Show the search" switch in the Blocks panel turns playback off.
- The real result is ready before playback starts, so stats, exports and the rest of the app never wait on it.
- Editing a value with Auto off never plays back.

## What it looks like

Screens this touches: the 3D view (massing on the parcel, one status pill) and the Blocks panel (one switch).

## How we'll know it works

- [ ] Picking a lot with Auto on morphs through several different layouts, then the winner settles within about 2 seconds.
- [ ] The pill's last line matches the why line and stats shown after.
- [ ] No cores show during the search; they appear with the result.
- [ ] Esc or a click skips to the result at once.
- [ ] With "Show the search" off, the result appears with no playback.
- [ ] The app stays responsive during playback (camera moves smoothly).

## Out of scope

- Playback in the 2D drawing, exports or screenshots.
- New layout types or scoring changes.
- The reel's later layers (coloured apartment sections, roof solar panels, flood and pedestrian overlays). Possible follow-ups.

## Estimated runs

- About 2.
