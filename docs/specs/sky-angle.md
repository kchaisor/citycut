# Feature: Sky angle from a window

## What it does

Pick a point on a building wall and CityCut draws a section from that window to the buildings opposite, showing the angle to the top of the tallest obstruction against the BRE 25° line. A plan view colours every wall in the cut by the same angle, so you can see which façades are most hemmed in. Reference: the "sky angle from a window" section sheet in the urbansketcher.io reel Kelvin sent on 25 Dec 2026.

## What it looks like

Screens this touches:

- **Analysis bar and right-hand column:** a **Sky angle** button opens a Sky angle card, in the same style and accordion as the other analysis cards.
- **Drawing site plan:** the picked window and its section line, and an optional all-walls colouring, shown only while the card is open.
- **3D model:** not touched in this version. Picking works in Drawing; in 3D the card says to open Drawing.

How it's measured:

- The section runs straight out from the wall at the picked point, up to 100 m.
- Window height is above the ground at the wall: pills for 2 m (ground floor, default), 5 m, 8 m and 11 m.
- A wall with another building under 2 m away is a party wall (the same rule as Window gaps): no window is assumed and it is left out of the colouring.
- For each building the section crosses, the angle is from the window to that building's roof height at the nearest crossing. The sky angle is the largest of these. Ground height comes from the cut's terrain when it has one.

Card, top to bottom:

1. **Pick a window** button, then **Reset**. Hint: "Click a building wall on the plan".
2. **Window height** pills.
3. **Section drawing** (SVG, about 296 × 160 px): ground line, the picked wall, the buildings along the section as solid profiles with their heights, a dashed 25° line from the window, and the sight line to the top of the worst obstruction with its angle ("38°").
4. **Verdict:** "Under 25°: good daylight likely" or "Over 25°: needs a fuller daylight check". One line of source: BRE BR209, *Site layout planning for daylight and sunlight*, 25° test from the centre of the lowest window. The card says the test is a screening rule meant for less dense sites.
5. **Colour all walls** toggle: colours every wall on the plan by its sky angle at the chosen window height, in bands under 25°, 25 to 35°, 35 to 45° and over 45°, with a legend. Walls with nothing within 100 m read as "Open sky".

Sketch or screenshot:

Reference: the sky angle section sheet in the reel.

## How we'll know it works

- [ ] On the Melbourne CBD at 0.5 km, picking a laneway wall draws the section with the 25° line, the obstruction and its angle, and the verdict.
- [ ] Hand-check one pick: angle matches atan((opposite height − window height) ÷ gap) to within 1°.
- [ ] Raising the window to 11 m lowers the angle and redraws the section.
- [ ] Colour all walls tints the plan, and walls facing a park read under 25° or Open sky.
- [ ] Closing the card removes everything it drew.

## Out of scope

- Vertical sky component, no-sky line, daylight factor or sunlight hours (Sun already covers sun).
- Trees as obstructions.
- 3D picking and 3D colouring.
- Export and A3 sheets.

## Estimated runs

- 2 runs: one for the measuring and the section drawing with tests, one for the card, the plan colouring and the screenshot. It reuses the wall sampling from Window gaps, so it goes after that.
