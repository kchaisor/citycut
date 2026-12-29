# Feature: Building height view style

## What it does

A new **Height** option in the 3D model's View style row colours every building by its number of storeys, on a stepped light-to-dark ramp, so tall clusters read at a glance. A small key under the row shows the height bands. Picking any other style puts the colours back.

## What it looks like

Screens this touches: the Display panel's View style row (a sixth option after B&W), a height key under that row while Height is on, and building colours in the 3D model view.

Sketch or screenshot: see the PR screenshot.

1. **Option.** "Ht" (read out as "Height") sits after B&W in the same segmented row. "Height" in full does not fit six to a row, so the label is short and the segment padding drops from 8 to 5 px each side.
2. **Bands (storeys, Kelvin 17 Dec 2026).** Six bands: 1–2, 3–5, 6–10, 11–25, 26–50 and 51+ storeys. A building uses its recorded storeys (CoM development floors, else Overture or OSM floors) unless its height is a zone estimate or a manual edit, or the record implies storeys over 8 m tall (a bad floor count on a tower); otherwise storeys are its height ÷ 3 m, rounded, at least 1. This is the same rule as the Levels row in the building card. Each band is one flat colour, light for low and dark for tall, from new theme tokens.
3. **Key.** While Height is on, a key of six swatches labelled with each band's lowest storey count, and a "Storeys (height ÷ 3 m if not recorded)" note shows under the row, where the "Colours off in B&W" caption sits for B&W.
4. **What keeps its own colour.** Site buildings stay yellow. Manual-height amber still wins when Manual edits is on. Trees, roads, ground and the other layers are unchanged. Imported models keep their Rhino layer colours.
5. **Remembered** like B&W: saved in named views. A new cut opens in Primary, as it does for every style today.
6. **Selecting a building** keeps its height colour under the selection overlay (Kelvin, 17 Dec 2026: selecting should not change the view style).

7. **Solar Study keeps the storey colours** (Kelvin, 29 Dec 2026). With the sun path on, Ht buildings keep their band colours under the sun and shadows instead of the white solar fill. Sun hours still use the neutral fill so its colours read.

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
