# Feature: Building height view style

## What it does

A new **Height** option in the 3D model's View style row colours every building by how tall it is, on a stepped light-to-dark ramp, so tall clusters read at a glance. A small key under the row shows the height bands. Picking any other style puts the colours back.

## What it looks like

Screens this touches: the Display panel's View style row (a sixth option after B&W), a height key under that row while Height is on, and building colours in the 3D model view.

Sketch or screenshot: see the PR screenshot.

1. **Option.** "Height" sits after B&W in the same segmented row. If six labels do not fit the panel width, the label is "Ht" and is read out as "Height".
2. **Bands.** Six bands: under 10 m, 10–25 m, 25–50 m, 50–100 m, 100–200 m, over 200 m. Each band is one flat colour, light for low and dark for tall, from new theme tokens.
3. **Key.** While Height is on, a one-line key of six swatches with their band labels shows under the row, where the "Colours off in B&W" caption sits today.
4. **What keeps its own colour.** Site buildings stay yellow. Manual-height amber still wins when Manual edits is on. Trees, roads, ground and the other layers are unchanged. Imported models keep their Rhino layer colours.
5. **Remembered** like the other styles: saved in named views and across reloads.

## How we'll know it works

- [ ] In the Melbourne CBD cut, picking Height turns the towers dark and the low buildings light, and the key shows six bands.
- [ ] Site buildings stay yellow and manually edited buildings stay amber with Manual edits on.
- [ ] Picking Primary, Use, Src, Card or B&W restores that style exactly as before.
- [ ] The View style row still fits on one line with no clipped labels.

## Out of scope

- Drawing tab, site plan and Illustrator export colours.
- Rhino and other 3D exports (they keep their current layer colours).
- A continuous gradient or a user-set band list.

## Estimated runs

- About 3 runs: build and tests, one desktop screenshot, one polish round.
