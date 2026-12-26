# Feature: iPhone layout

## What it does

Makes CityCut usable on an iPhone in portrait (about 390 x 844). Today the app is desktop only and on a phone the map screen's controls overflow and pile on top of each other: the header runs off the right edge, the Recent pills wrap into a tall bar, and the bottom cut panel squashes Cut size, Shape and Included layers together with the Create model button sitting over the layer checkboxes.

Kelvin chose to do the whole app in one draft (26 Dec 2026), knowing it may conflict with the four open drafts (Blocks, window gaps, 15-minute needs, bike links):

1. **Map screen.** Picking a place and making a cut on an iPhone.
2. **Model screen.** 3D and Drawing views, the tools rail, the left drawer, the right-hand cards and the Analysis bar.

## What it looks like

Screens this touches: the map / cut-picking screen and the model screen (3D and Drawing). Desktop is unchanged; everything sits behind a 640 px-wide phone rule.

On a phone (640 wide or less):

- Header: one row. Logo mark only (no wordmark), Map / Satellite as a compact two-icon switch, coordinate readout hidden.
- Recent places: one row that scrolls sideways instead of wrapping; pills stay one line.
- Cut square: fits the screen width with a margin, size badge on one line.
- Bottom cut panel becomes a bottom sheet the width of the screen: Cut size and Shape on top, the size pills (250 m / 500 m / 1.0 km / 2.0 km) on one row, Included layers as a two-column grid, and Create model as a full-width 44 high button at the bottom, above the iPhone home bar (safe area).
- Model screen top bar: logo mark, the view and projection pickers with Reset view, then a status dot and an icon-only Export. The compass is hidden.
- Tools rail: one row under the top bar that scrolls sideways.
- Left drawer (Display and friends): full width under the rail, at most half the free height, scrolls inside.
- Right-hand cards (Site Intelligence, Solar Study, Wind Rose, Viewshed Walk and the new ones): full width just above the Analysis bar, at most half the free height, scrolling inside.
- Analysis bar: full width at the bottom, scrolls sideways.
- Touch targets 40 high or more on the phone; everything from the existing tokens.

Sketch or screenshot: see the PR.

## How we'll know it works

Checked on an iPhone 15 sized view (393 x 852) and once at desktop 1440 x 900:

- [ ] Nothing on the map screen runs off the edge or overlaps; no sideways page scroll.
- [ ] You can search, tap a Recent place, change size and shape, toggle layers and tap Create model with a thumb.
- [ ] Create model sits clear of the home bar.
- [ ] Desktop at 1440 x 900 looks exactly as before.

## Out of scope

- iPad and landscape phone layouts.
- Laser cutting and physical model export (unchanged).
- AGENTS.md and DESIGN-SYSTEM.md say "Desktop only"; this draft adds a short "Phone (map screen)" section to DESIGN-SYSTEM.md and changes that line, with your OK.

## Estimated runs

- About 8 to 9 runs for both screens, plus fixing conflicts with whichever of the four drafts merges first.

## Follow-up: room for the model (26 Dec 2026)

Kelvin tried it on a real iPhone and the panels covered the model. Changes: one panel at a time (drawer or right-hand cards), Site Intelligence starts closed on a phone, its tabs stay in its card, the logo is dropped from the model top bar so the bars don't overlap, and the Blocks drawer shrinks to its buttons while picking or drawing a parcel.

- [ ] At 393 × 570 (iPhone browser with bars) the model fills most of the screen with no panel open.
- [ ] Opening a drawer hides the cards; turning on an analysis closes the drawer.
- [ ] Picking a lot in Blocks leaves the model visible.
