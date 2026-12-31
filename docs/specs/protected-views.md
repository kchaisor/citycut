# Feature: Protected views

## What it does

Lets you protect one view to a landmark and see which buildings break it. You pick where the viewer stands and which building is the landmark. CityCut then draws the view cone on the site plan, marks every building that blocks the landmark or shows above its skyline, and says how many metres each one is over. It also gives the tallest height a picked site could reach without breaking the view. This is the method behind Melbourne's Shrine of Remembrance vista control and London's protected views.

Kelvin's ask (29 Dec 2026): "Protected views", one of the 13 site analysis methods in the post he sent. He picked it next.

## What it looks like

Screens this touches:

- **Vistas card (right-hand column):** a new **Protected view** section under the existing vistas. It is part of Vistas, not a new Analysis bar button, because both are about sight lines to buildings and the bar is already full.
- **Drawing site plan:** the view cone and the marked buildings. While a view is set, the vista sight lines dim so the two readings do not mix.
- **3D model:** not touched in this version.

Card section, top to bottom:

1. **Set a view.** Two buttons, Drawing only: **Pick viewpoint** (click a spot on a street or open space) and **Pick landmark** (click a building). Then **Clear**.
2. **Protect.** Pills: **Whole landmark** (default), **Top half**, or **Skyline only**. Whole landmark keeps the landmark visible from its base up. Top half keeps the top half visible. Skyline only keeps just the sky above it clear.
3. **Result.** A large line: "View clear" or "4 buildings break the view". Under it, the five worst, each with a name or "Unnamed building", where it sits ("in front" or "behind") and "12 m over".
4. **Your site.** With a site building picked, one line: "Max height here without breaking the view: 38 m (now 52 m)". A site in neither part of the cone says "Outside the view cone".
5. **Note.** "Heights are CityCut's model heights, not survey. A check, not a planning assessment."

How it's found:

- **Viewer:** the picked point, eyes 1.6 m above the ground there. Ground heights come from the cut's terrain where it has one, and are flat otherwise.
- **Cone:** two lines from the viewer that just touch the landmark's footprint on each side. Buildings that overlap the cone are tested. Tests run at points along the building's outline and centre, using the building's top height.
- **In front** (between the viewer and the landmark): a building breaks the view if it rises above the sight plane from the viewer's eyes to the protected level on the landmark. That level is the landmark's base, half its height, or its top, depending on Protect. The amount over is measured at the building.
- **Behind** (past the landmark, out to the cut edge): a building breaks the view if it shows above the landmark's top when seen from the viewer. This is the Shrine "clear sky" test.
- **Max height here:** the lowest sight-plane height over the picked building's footprint, for whichever part of the cone it sits in.
- **No invented data.** If the landmark has no height, the card says so and runs no test.

Plan overlay:

- The cone is a light wedge from the viewer, with the viewer marked as a dot and the landmark outlined.
- Buildings that break the view in front are filled in one colour, and those behind in another. A small "+12 m" label sits on the worst three.

Sketch or screenshot:

Reference: the "Protected views" sheet in the post Kelvin sent (13 site analysis methods, 17 Dec 2026). Background: the Shrine of Remembrance vista control (City of Melbourne / Port Phillip, 2014) and London's View Management Framework.

## How we'll know it works

Observable checks (tick these on the real desktop view, not implementation details):

- [ ] Viewer on Swanston Street looking south at Flinders Street Station: the cone is drawn, and the buildings in front that are taller than the sight plane are marked with sensible metres over.
- [ ] Switching Whole landmark → Skyline only drops the count, and never raises it.
- [ ] Moving the viewer further away changes the result.
- [ ] A picked building gets a max height that is lower when it sits close to the viewer.
- [ ] Clearing the view brings back the vista sight lines at full strength.
- [ ] A unit test with a flat ground, one landmark and one building in front and one behind gives the expected metres over.

## Out of scope

- The legal Shrine vista zone, or any council's view-line data. You set the view yourself.
- More than one protected view at a time.
- 3D cone, export of the cone to Rhino or Illustrator, and A3 sheets.
- Trees and terrain hiding the view (terrain only lifts the viewer and the buildings).

## Estimated runs

- 2 to 3 runs: one for the cone and height maths with tests, one for the card section and plan overlay with a screenshot, and one polish round if needed.
