# Feature: Watch Auto layout work out the best block

## What it does

When Auto layout runs on a parcel (new parcel, new block type, Auto switched on), the 3D view plays back the layouts Auto really compared before it settles on the winner. Each try flashes in as light ghost massing on the parcel, with a small live readout of what is being tested and its score. The best score so far stays highlighted, and at the end the winner grows to full height and turns solid. Nothing is invented: every frame is a layout Auto actually scored.

- About 2 seconds per parcel, around 8 to 12 of the tried layouts shown (a sample, best one last).
- Readout in the Blocks panel: "Testing 7 of 24: bars turned 30°, 15 m deep, 12 m gap · sun 64% · score 0.71", then "Best: …".
- Skip: click anywhere or press Esc to jump straight to the result. A "Show the search" switch in the panel turns playback off for good.
- The real result is ready before playback starts, so stats, exports and the rest of the app never wait on it.
- Editing a value with Auto off never plays back.

## What it looks like

Screens this touches: Blocks panel (readout line, one switch) and the 3D view (ghost massing on the parcel only).

## How we'll know it works

- [ ] Picking a lot with Auto on shows several different ghost layouts, then the winner rises and turns solid within about 2 seconds.
- [ ] The readout's last "Best" line matches the why line and stats shown after.
- [ ] Esc or a click skips to the result at once.
- [ ] With "Show the search" off, the result appears with no playback.
- [ ] The app stays responsive during playback (camera moves smoothly).

## Out of scope

- Playback in the 2D drawing, exports or screenshots.
- New layout types or scoring changes.

## Estimated runs

- About 2.
