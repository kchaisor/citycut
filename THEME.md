# Changing CityCut’s fonts and colours

You do not need to write code. Fonts, font sizes, and the main colours of the app live in one file:

`src/theme.css`

The site plan uses a second file for its pens. Line weights, line colours, and dash patterns live in:

`src/drawing-style.css`

Every fill lives in a third file. The site plan, the figure-ground, the 3D view, the PNG download, the Illustrator files, and the Rhino layer colours all read it:

`src/colours.css`

Each line has a name, then a value. Change the value. Leave the name alone, including the two dashes at the start.

```css
--background: #EBEBEB;
```

The name is `--background`. The value is `#EBEBEB`.

## What each setting does

Every setting in `src/theme.css`, in file order. The value column must match the file: `src/lib/themeDoc.test.ts` fails if it does not. Rules and reasons for these values live in DESIGN-SYSTEM.md.

| Name | What it changes | Value |
| --- | --- | --- |
| `--background` | The grey used by the page and the area around the map. `--page-bg`, `--landing-bg` and `--map-bg` follow it. | `#EBEBEB` |
| `--page-bg` | The page behind the map. | `var(--background)` |
| `--landing-bg` | Page chrome behind the map on the landing page (same as `--background` unless you set it apart). | `var(--background)` |
| `--map-bg` | The colour behind the map while the streets are still loading. | `var(--background)` |
| `--model-bg` | The sky colour of the 3D model. | `#DCDDE0` |
| `--drawing-bg` | The on-screen site plan and figure-ground. | `#E6E7E9` |
| `--viewport-screen` | The dark surround of the model page on screen: behind the 3D model and around the drawing sheet. Exports still use `--viewport-bg`. | `#1F1F1E` |
| `--panel-bg` | Drawers, panels, and cards. | `#242423` |
| `--panel-border` | The line around panels, cards, and inputs. | `#3E3D3A` |
| `--text` | Main text and icons. `--shape-toggle-on-bg`, `--float-ink` and `--float-line` point to it. | `#ECEAE4` |
| `--muted-text` | Notes, credits, and other secondary text. | `#A39F96` |
| `--sun-hours-direct-dock-footnote` | Compact Direct Sun Hours dock legend footnote. | `#A39F96` |
| `--font-sans` | Older name for `--sans`. Points to it. | `var(--sans)` |
| `--font-mono` | Older name for `--mono`. Points to it. | `var(--mono)` |
| `--sans` | The font for buttons, labels and ordinary text. | `"Geist", -apple-system, BlinkMacSystemFont, sans-serif` |
| `--mono` | The font for numbers and data, such as stats and coordinates. | `"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace` |
| `--font-serif` | The font for the large “Your model is ready” title. Despite the name, it is Geist; a later change renames it `--sans`. | `"Geist", "Iowan Old Style", Georgia, serif` |
| `--font-size` | The size of ordinary text. | `15px` |
| `--font-size-brand` | The size of the CityCut name in the sidebar brand bar. | `18px` |
| `--font-size-drawer` | The size of a drawer title, such as Exports. | `15px` |
| `--font-size-card` | The size of an export card title, such as Site plan. | `16px` |
| `--font-size-stat` | The size of the big numbers in the model summary. | `22px` |
| `--font-size-title` | The size of the large title in the model summary. | `28px` |
| `--wind-rose-size` | Smallest width of the wind rose in the Wind Rose card; the rose never shrinks below it. | `176px` |
| `--analysis-label-col` | Width of the left-aligned label column on the analysis cards (ALT / AZ / Daylight, Eye height / Radius), so values and pills start on one x. | `80px` |
| `--shape-toggle-on-bg` | Fill of the selected Square / Circle pill on the landing map. Points to `--text`. | `var(--text)` |
| `--shape-toggle-on-text` | Label on the selected Square / Circle pill. | `#1A1916` |
| `--accent` | The one accent colour in the model sidebar. Only ever a fill, with `--accent-ink` on top and a 1 px `--accent-edge` outline: the selected rail icon, a switch that is on, the selected segment (such as Colour by), and the Ready dot. Never used for text or thin lines. It is its own setting, separate from `--site-building`, so changing one does not change the other. | `#C9A13B` |
| `--accent-ink` | Text and icons on an `--accent` fill, and the knob of a switch that is on. Dark, so it reads on the gold. | `#1A1916` |
| `--on-ink` | Text on an `--ink` fill, such as the selected date and season pills on the analysis cards. | `#1A1916` |
| `--accent-edge` | The 1 px outline around every `--accent` fill. Points to `--accent`. | `var(--accent)` |
| `--accent-hover` | An `--accent` control under the pointer. | `#D9B65A` |
| `--sidebar-bg` | The model sidebar and its icon rail. | `transparent` |
| `--sidebar-hairline` | Thin lines between sidebar groups, and the edges between rail, panel and model. | `transparent` |
| `--sidebar-icon` | Rail icons that are not selected. | `#8F8B83` |
| `--sidebar-hover` | A rail icon or quiet sidebar button under the pointer. | `#FFFFFF14` |
| `--control-track` | The track behind a segmented control in the sidebar. | `#2E2E2C` |
| `--control-off` | A switch that is off, and the outline of a secondary sidebar button. | `#8F8B83` |
| `--status-ok` | Status dot for a data source that loaded. | `#6FB35A` |
| `--status-failed` | Status dot, word and note for a data source that failed. | `#E2836A` |
| `--status-idle` | Status dot for a data source that is not used for this cut, or still loading. | `#8F8B83` |
| `--height-measured` | Measured (City of Melbourne) part of the Building heights bar in Model details, and its swatch in Buildings › Height source. | `#2E6B4F` |
| `--height-overture` | Overture and OpenStreetMap heights in that bar and key. | `#3D5A73` |
| `--height-floors` | CoM development floors in that bar and key. | `#6B4F2E` |
| `--height-estimate` | Hatching for estimated heights (zone default) and LiDAR in that bar and key. | `#7D7D7D` |
| `--height-manual` | Manual height edits in that bar and key. | `#D4A017` |
| `--sidebar-rail-w` | Width of the icon rail. The model view starts to its right when the sidebar is collapsed. | `56px` |
| `--sidebar-panel-w` | Width of the sidebar panel next to the rail. | `320px` |
| `--fs-micro` | Micro caps type: the ANALYSIS header in the Analysis bar and the kickers and ALT / AZ / DAYLIGHT labels on the analysis cards; the IMPORT, scheme and COLOUR headers in Buildings › Import. | `10px` |
| `--lh-micro` | Micro caps type: the ANALYSIS header in the Analysis bar and the kickers and ALT / AZ / DAYLIGHT labels on the analysis cards; the IMPORT, scheme and COLOUR headers in Buildings › Import. | `12px` |
| `--fs-caption` | Caption type: landmark label pills, the LANDMARK header, the Wikidata link and Buildings helper captions. | `11px` |
| `--lh-caption` | Caption type: landmark label pills, the LANDMARK header, the Wikidata link and Buildings helper captions. | `16px` |
| `--fs-sm` | Small type: Landmark block rows in the building popover and the Landmark labels toggle row. | `12px` |
| `--fs-body` | Body type: rows in the imported building popover. | `13px` |
| `--lh-sm` | Small type: Landmark block rows in the building popover and the Landmark labels toggle row. | `16px` |
| `--fs-title` | Title step of the type scale: Site Intelligence Overview KPI values. | `16px` |
| `--lh-title` | Title step of the type scale: Site Intelligence Overview KPI values. | `20px` |
| `--control-sm` | 28 px control: the Set use select in the imported building popover. Also: Control heights: date options and the time readout (24), mode and overlay chips and the play button (28). | `28px` |
| `--control-md` | 32 px control: eye toggles in Buildings › Import, the imported-building checkbox row. | `32px` |
| `--control-lg` | 44 px control: the full-width Create model button on a phone (640 px wide or less). | `44px` |
| `--row-imported-building` | Height of one imported building row in Buildings › Import. | `48px` |
| `--hud-card-head` | Height of the header row on every right-hand analysis card (Solar Study, Wind Rose, Viewshed Walk) and of folded Site Intelligence; the row is also the card's fold toggle. | `48px` |
| `--radius-xs` | Swatches and checkboxes / rows and segments / segment tracks and selects, in Buildings › Import and the imported building popover. | `4px` |
| `--radius-sm` | Swatches and checkboxes / rows and segments / segment tracks and selects, in Buildings › Import and the imported building popover. Also: Corner radius of chips and card buttons (6), the High / Fast track (8) and the Analysis bar and card islands (12). | `6px` |
| `--radius-md` | Swatches and checkboxes / rows and segments / segment tracks and selects, in Buildings › Import and the imported building popover. Also: Corner radius of chips and card buttons (6), the High / Fast track (8) and the Analysis bar and card islands. | `4px` |
| `--radius-pill` | Fully rounded outline buttons: Create model and the export buttons. | `999px` |
| `--space-0-5` | 4 pt spacing steps (2, 4, 6, 8, 12 px) used by Buildings › Import and the imported building popover. Also: 2 / 4 / 6 px gaps inside controls: the High / Fast track and the gaps between chips, icons and segmented buttons on the Analysis bar and cards. | `2px` |
| `--space-1` | 4 pt spacing steps (2, 4, 6, 8, 12 px) used by Buildings › Import and the imported building popover. Also: 2 / 4 / 6 px gaps inside controls: the High / Fast track and the gaps between chips, icons and segmented buttons on the Analysis bar and cards. | `4px` |
| `--space-1-5` | 4 pt spacing steps (2, 4, 6, 8, 12 px) used by Buildings › Import and the imported building popover. Also: 2 / 4 / 6 px gaps inside controls: the High / Fast track and the gaps between chips, icons and segmented buttons on the Analysis bar and cards. | `6px` |
| `--space-2` | 4 pt spacing steps (2, 4, 6, 8, 12 px) used by Buildings › Import and the imported building popover. Also: 8 / 12 / 16 px layout spacing: Analysis bar padding, row and group gaps, divider height. | `8px` |
| `--space-3` | 4 pt spacing steps (2, 4, 6, 8, 12 px) used by Buildings › Import and the imported building popover. Also: 8 / 12 / 16 px layout spacing: Analysis bar padding, row and group gaps, divider height. | `12px` |
| `--bg-elev` | Raised white surface: landmark label pills and selected sub-options. | `#3A3936` |
| `--ink` | Primary text: landmark label pills and Landmark block values. | `#ECEAE4` |
| `--ink-2` | Secondary text: Landmark block row labels. | `#C4C0B7` |
| `--ink-3` | Muted text: section headers, meta, counts, the LANDMARK header, the Wikidata link, Buildings helper captions. | `#A39F96` |
| `--border-outer` | 1 px edge of HUD islands and landmark label pills. | `rgb(236 234 228 / 16%)` |
| `--shadow-raised` | Small lift under landmark label pills and the analysis-card slider thumbs (Density, Sun dome size, walk position). | `none` |
| `--slider-track` | Unfilled part of the 4 px analysis-card slider tracks (Density, Sun dome size, walk position; ink at 15%); the filled part is `--ink`. | `rgb(236 234 228 / 20%)` |
| `--space-4` | 8 / 12 / 16 px layout spacing: Analysis bar padding, row and group gaps, divider height. | `16px` |
| `--radius-lg` | Corner radius of chips and card buttons (6), the High / Fast track (8) and the Analysis bar and card islands. | `4px` |
| `--radius-pill` | Fully rounded outline buttons: Create model and the export buttons. | `999px` |
| `--control-xs` | Control heights: date options and the time readout (24), mode and overlay chips and the play button (28). | `24px` |
| `--z-hud` | Stacking band of the HUD islands. | `30` |
| `--z-landmark-labels` | Landmark label pills in 3D and plan, just below `--z-hud`. | `29` |
| `--dur-fast` | Landmark label fade in and out. | `120ms` |
| `--dur-handoff` | Fade of the 3D view in over the dark map when a model opens, so the light ground does not flash on. | `600ms` |
| `--z-studio-inspector` | Stacking order of the fixed Site Intelligence panel. | `30` |
| `--z-studio-topbar` | Stacking order of the floating top-bar HUD (menus paint above the inspector). | `40` |
| `--studio-intelligence-meta` | MGA / cut-size line in the Site Intelligence header (`~6.3:1` on `--bg-card`). | `#A39F96` |
| `--studio-submode-select-edge` | 1 px outline on the collapsed Perspective / Site plan submode `<select>` below 1280. | `#4A4945` |
| `--float-ink` | Text and icons in the landing sidebar and its buttons. Points to `--text`. | `var(--text)` |
| `--float-label` | Labels in the landing sidebar. | `var(--sidebar-text)` |
| `--float-line` | The 1 px track of sidebar range sliders. Points to `--text`. | `var(--text)` |
| `--float-tile-line` | 1 px outline of sidebar toolbar buttons, sidebar selects and the hidden-buildings list. | `#9A9CA1` |
| `--float-label-on-map` | The status line and the search placeholder on the landing map. | `var(--sidebar-text)` |
| `--map-ink` | Ink drawn on the basemap: the cut frame, MGA grid crosses and the map credits. Light, to read on the dark map. | `#ECEAE4` |
| `--grid-cross` | MGA grid crosses on the map. Points to `--map-ink`. | `var(--map-ink)` |
| `--grid-cross-opacity` | Opacity of the MGA grid crosses. | `0.35` |
| `--grid-cross-arm` | Arm length of each MGA grid cross. | `4.2px` |
| `--model-grid-line` | Grid lines on the 3D model backdrop. | `#FFFFFF` |
| `--panel-3d-bg` | Background of the landing sidebar panel and the building detail panel. Charcoal page colour. | `#1F1F1E` |
| `--panel-3d-line` | Divider under the building detail panel header. | `#00000014` |
| `--bg-card` | Background of every HUD island and panel (blurred behind). | `rgb(36 36 35 / 96%)` |
| `--bg-sub` | Tracks, KPI cells, tonal buttons, chips and row hover. | `#2E2E2C` |
| `--track-bg` | Track behind segmented controls, and the CRS tag on the landing screen. | `#2E2E2C` |
| `--ink-muted` | Older muted text colour, still used by the landing chrome and some HUD labels. `--ink-3` is the darker design-system version. | `#A39F96` |
| `--border-subtle` | Dividers inside panels and the edge of tonal buttons. | `rgb(236 234 228 / 10%)` |
| `--shadow-hud` | Shadow under every HUD island. | `none` |
| `--font-display` | Older name for `--display`. Points to it. | `var(--display)` |
| `--display` | The CityCut wordmark and the Create model button only. | `"Outfit", "Geist", sans-serif` |
| `--hud-kpi-bg` | Layer rows in the left outliner, and selected chips in the landing bottom bar. | `#2B2B29` |
| `--hud-sub-toggle-bg` | Check fields in the left outliner, the right-rail tabs and the scale row. | `#2E2E2C` |
| `--hud-track-bg` | Segment tracks in the left outliner, the top-bar projection group and the landing bottom bar. | `#2E2E2C` |
| `--hud-muted` | Inactive style buttons, top-bar mode buttons and landing bottom-bar segments. | `#A39F96` |
| `--hud-lidar-green` | Ink legend dot in Site Intelligence. | `#2E6B4F` |
| `--hud-zone-orange` | Muted legend dot in Site Intelligence. | `#D97724` |

`var(--name)` means “use whatever `--name` is set to”, so one edit changes every setting that points to it.

Downloaded Illustrator and PNG files do not use the colours in this file. Pens for the site plan, both on screen and in the site-plan Illustrator download, use `src/drawing-style.css`. Fills for the plan, the 3D view, and every download use `src/colours.css`. Both files are described below.

## How to edit it on GitHub

1. Open the CityCut repository on github.com.
2. Click through to the file `src/theme.css`. On github.com the path looks like the repository, then the `src` folder, then `theme.css`.
3. Click the pencil icon. It is near the top right of the file and is labelled “Edit this file”.
4. Change the value you want. For a colour, replace the six characters after `#`. For a size, replace the number before `px`. Do not delete the semicolon at the end of the line.
5. Scroll down to **Commit changes**. Leave the commit on the `main` branch.
6. Click **Commit changes**.
7. GitHub Pages rebuilds the site. That takes about 2 minutes.
8. Open the site and hard-refresh so the browser does not show the old copy. On a Mac that is Command Shift R. On Windows it is Ctrl F5.

## Colours

Write a colour as `#` plus six characters, like `#EBEBEB`. The characters are `0`–`9` and `A`–`F`. The first pair is red, the second is green, the third is blue. `#000000` is black. `#FFFFFF` is white. `#EBEBEB` is a light grey.

Use capital or lowercase letters. `#ebebeb` and `#EBEBEB` are the same colour.

## Fonts

The safest choices are fonts the app already loads, or a common font that is already on the computer:

- Geist, for buttons, labels and ordinary text. The app loads this.
- Geist Mono, for numbers and data. The app loads this.
- Outfit at weight 700, only for the CityCut wordmark and the Create model button. Use it nowhere else.
- -apple-system, BlinkMacSystemFont, ui-monospace and the words `sans-serif` or `monospace`. These are fallbacks. The browser uses the first one it can find.

Fraunces is no longer used.

Keep the quotes around a name that has a space, and keep the commas. A good ordinary-text line is:

```css
--sans: "Geist", -apple-system, BlinkMacSystemFont, sans-serif;
```

A name the app does not load, such as a font from your computer only, will show for you and not for other people.

## How to undo a change

1. Open `src/theme.css` on github.com.
2. Click **History**. It is near the pencil icon.
3. Open the last good version of the file.
4. Click the pencil, copy that version’s values back if you need to, or use GitHub’s revert on that history entry if you are comfortable with it. The simple way is to edit the file again and put the old value back, then commit to `main` as above.
5. Wait about 2 minutes and hard-refresh the site.

## Fills

`src/colours.css` is the only place a fill is written down. The on-screen plan, the 3D view, the PNG, the Illustrator files, and the Rhino layer colours all read these names through one helper. A live edit in the Colours panel is stored as `citycut.colours` and covers the file until you reset it.

`--road-fill` and `--path-fill` keep the names they already had. The Line styles panel can still change them. Paste those two into `src/colours.css`, not into the pens file.

| Variable | Default | What it controls |
| --- | --- | --- |
| `--landing-building-mask` | `#EAEAE5` | Positron building fill; hides use-coloured footprints outside the cut frame on the landing map. |
| `--sheet-fill` | `#E7E6E6` | Illustrator site-plan page, and the casing under a rail so the line still reads on the road. |
| `--ground-fill` | `#EAEAE5` | Flat 3D ground, the ground on the 3D-view Illustrator sheet, and the Rhino Ground layer. |
| `--export-backdrop` | `#e7e4dc` | Backdrop of the 3D PNG, and the page behind the 3D-view Illustrator drawing. |
| `--figure-fill` | `#000000` | Figure-ground buildings, the black frame, north mark, and scale bar on that drawing, on screen and in the Illustrator file, and the Rhino FigureGround layer. |
| `--plan-empty` | `#6d675e` | The sentence shown when a plan has nothing in the frame. |
| `--contour-label` | `#FFFFFF` | Elevation numbers on the site plan, on screen and in the Illustrator file. |
| `--landmark-label` | `#141413` | Landmark label text in Drawing (site plan and figure-ground), the site-plan and figure-ground SVG, and the 3D 2× PNG. |
| `--landmark-label-halo` | `#FFFFFF` | 2 px halo behind that text (SVG stroke with `paint-order`, and the PNG). |
| `--building-uniform` | `#FFFFFF` | Buildings when colour-by-use is off, that legend swatch, and the Rhino Buildings layer. |
| `--uniform-road` | `#555555` | Road fill in Drawing when the plan building style is uniform (3D Card view uses `--primary-surface` on canvas instead). |
| `--building-manual` | `#D4A017` | 3D viewport tint for buildings with a manual height override when “Show manual edits” is on. |
| `--height-band-1` | `#EEF1F4` | 3D Height view style and its key: buildings 1–2 storeys (recorded storeys, else height ÷ 3 m). |
| `--height-band-2` | `#CAD3DC` | 3D Height view style and its key: buildings 3–5 storeys (recorded storeys, else height ÷ 3 m). |
| `--height-band-3` | `#9DAEBE` | 3D Height view style and its key: buildings 6–10 storeys (recorded storeys, else height ÷ 3 m). |
| `--height-band-4` | `#6F879C` | 3D Height view style and its key: buildings 11–25 storeys (recorded storeys, else height ÷ 3 m). |
| `--height-band-5` | `#46617A` | 3D Height view style and its key: buildings 26–50 storeys (recorded storeys, else height ÷ 3 m). |
| `--height-band-6` | `#243B52` | 3D Height view style and its key: buildings 51+ storeys (recorded storeys, else height ÷ 3 m). |
| `--site-building` | `#FFF500` | Buildings on the searched property: site plan, 3D, Rhino `Buildings::Site`, and Illustrator Site buildings layer. Manual-height amber and uniform colour apply to non-site buildings only; site buildings stay yellow unless manual-height tint is on for that building (manual wins in 3D). |
| `--proposed-building` | `#DCE6F2` | Master plan buildings generated in a parcel: 3D, site plan, Rhino `Proposed` layer and the Illustrator Proposed layer. |
| `--proposed-core` | `#8A97A8` | Lift and stair cores in master plan blocks, rising above the roof in 3D, the site plan and exports. |
| `--masterplan-parcel` | `#2F7DE1` | Master plan parcel outlines and the corners of a parcel being drawn, in 3D and on the site plan. |
| `--imported-massing` | `#FFFFFF` | Fallback fill for imported .3dm massing in 3D, Drawing (site plan, figure-ground, exploded axo, isometric), .ai and .3dm, used only when a building has no colour set. Imported buildings normally take their use colour (`--use-unclassified` with no use), or the file colour from the Colour picker in Import (stored with the model). |
| `--imported-massing-upper-stroke` | `#6E6E6E` | Solid linework for upper roof/setback outlines inside imported footprints. |
| `--imported-massing-upper-tone` | `#E6E6E6` | Light plan fill behind upper-level outlines on screen. |
| `--switch-knob` | `#000000` | Knob of every sidebar switch, on and off, so an off switch reads on its pale `--control-off` track. On = `--accent` track, knob right. |
| `--selection-fill` | `#FFF500` | Yellow for a selected building or tree in the 3D viewport: half-mixed into its own colour as a see-through fill (`--selection-fill-opacity`) and, through `--selection-edge`, its solid outline. |
| `--site-building-edge` | `#3D3010` | Darker outline on site-building massing in the 3D viewport so they read against retail (`--use-retail`) and civic (`--use-civic`) yellows. |
| `--site-boundary` | `#D7263D` | Searched-property parcel boundary on the site plan, the 3D ground line, Rhino `Site::Boundary`, and Illustrator/PDF Site boundary layer. |
| `--use-residential` | `#CECBC6` | Residential footprints, legend swatch, 3D massing, and the Residential Rhino layer. |
| `--use-commercial` | `#89533D` | Commercial footprints, legend swatch, 3D massing, and the Commercial Rhino layer. |
| `--use-retail` | `#E5C07B` | Retail footprints, legend swatch, 3D massing, and the Retail Rhino layer. |
| `--use-mixed` | `#2D3F6D` | Mixed-use footprints, legend swatch, 3D massing, and the MixedUse Rhino layer. |
| `--use-industrial` | `#8228FF` | Industrial footprints, legend swatch, 3D massing, and the Industrial Rhino layer. |
| `--use-civic` | `#FBAE3C` | Civic footprints, legend swatch, 3D massing, and the Civic Rhino layer. |
| `--use-recreation` | `#EA4089` | Recreation footprints, legend swatch, 3D massing, and the Recreation Rhino layer. |
| `--use-outbuilding` | `#5C6370` | Outbuilding footprints, legend swatch, 3D massing, and the Outbuilding Rhino layer. |
| `--use-unclassified` | `#B8B8B8` | Unclassified footprints, legend swatch, 3D massing, and the Unclassified Rhino layer. |
| `--source-osm` | `#1F4E79` | Buildings whose use came from an OpenStreetMap tag, and that legend swatch. |
| `--source-clue` | `#2E6B4F` | Buildings whose use came from CoM CLUE (offline tiles). |
| `--block-fill` | `#D8D8D8` | Road-enclosed city blocks in the 3D view (under buildings). |
| `--block-plan` | `#D4D4D4` | City blocks on the site plan (not the `#EBEBEB` paper). |
| `--source-zone` | `#A9C4DE` | Buildings whose use was inferred from a planning zone, and that legend swatch. |
| `--source-none` | `#B8B8B8` | Buildings with no tag and no zone, and that legend swatch. |
| `--road-fill` | `#FFFFFF` | Unioned carriageway on the site plan and the figure-ground, on screen and in the Illustrator file. |
| `--path-fill` | `#D2B48C` | Unioned footpath on the site plan and the figure-ground, on screen and in the Illustrator file. |
| `--road-arterial` | `#FFFFFF` | Arterial ribbons in the 3D view and the 3D-view Illustrator file, and the Rhino Roads layer. |
| `--road-local` | `#FFFFFF` | Local-street ribbons in the 3D view and the 3D-view Illustrator file. |
| `--road-path` | `#5c5c5c` | Path ribbons in the 3D view and the 3D-view Illustrator file. |
| `--green-fill` | `#D2D7BE` | Parks and other green on the site plan, on screen and in the Illustrator file. |
| `--green-3d` | `#D2D7BE` | Green mesh in the 3D view, the 3D-view Illustrator green, and the Rhino Green layer. |
| `--water-fill` | `#7FBFFF` | Water on the site plan, on screen and in the Illustrator file. |
| `--water-3d` | `#7FBFFF` | Water mesh in the 3D view, the 3D-view Illustrator water, and the Rhino Water layer. |
| `--water-3d-mono` | `#D6D6D2` | Flat, unlit water in the 3D view while the View Style is B&W, and the Water swatch in Scene Layers while B&W is on. |
| `--water-sunpath` | `#4A9FE8` | Water in the 3D viewport while the sun path diagram is on. |
| `--sun-study-surface` | `#FFFFFF` | Ground, roads, and parks in the 3D viewport while the sun path is on. |
| `--card-white` | `#FAFAF8` | Building and surface massing in white-card 3D display mode. |
| `--card-road` | `#ffffff` | Road fill in 3D Card view (Primary, Use and Source off). Matches the white Card default until the Roads colour chip changes it. |
| `--card-footpath` | `#ffffff` | Footpath fill in 3D Card view. Matches the white Card default until the Footpaths colour chip changes it. |
| `--card-ground` | `#F2F2F0` | Ground and terrain in white-card 3D display mode. |
| `--nsw-road-corridor` | `#E9E5DC` | NSW mode: cadastral road corridor fill under the carriageway on the site plan. |
| `--nsw-lot-line` | `#5E5E5E` | NSW mode: cadastral lot boundaries on the site plan. |
| `--nsw-easement` | `#C0392B` | NSW mode: easement outline and hatch on the site plan. |
| `--nsw-centreline` | `#2F6DB5` | NSW mode: NSW Transport theme road centrelines on the site plan. |
| `--nsw-heritage` | `#8A4B2A` | NSW mode: heritage item outline and hatch on the site plan. |
| `--nsw-hob-label` | `#6A1B9A` | NSW mode: height of building labels on the site plan (RL values are labelled RL). |
| `--nsw-fsr-label` | `#0B6E4F` | NSW mode: floor space ratio labels on the site plan. |
| `--nsw-zone-label` | `#2E2E2E` | NSW mode: land zoning code labels on the site plan. |
| `--nsw-zone-r` | `#F2A7A2` | NSW mode: R1–R5 residential zones on the site plan. |
| `--nsw-zone-mu` | `#E7B98A` | NSW mode: MU1 mixed use and legacy B zones on the site plan. |
| `--nsw-zone-e` | `#8FB8E8` | NSW mode: E1–E5 employment zones on the site plan. |
| `--nsw-zone-in` | `#C6A6DC` | NSW mode: legacy IN industrial zones on the site plan. |
| `--nsw-zone-sp` | `#F6EF9A` | NSW mode: SP1–SP5 special purpose and infrastructure zones on the site plan. |
| `--nsw-zone-re` | `#9FD88A` | NSW mode: RE1–RE2 recreation zones on the site plan. |
| `--nsw-zone-c` | `#C3E3B0` | NSW mode: C1–C4 conservation zones on the site plan. |
| `--nsw-zone-w` | `#A9D6E8` | NSW mode: W1–W4 waterway zones on the site plan. |
| `--nsw-zone-ru` | `#E8DCB5` | NSW mode: RU rural zones on the site plan. |
| `--nsw-zone-other` | `#D9D4E8` | NSW mode: precinct and other zones (for example SEPP precinct codes) on the site plan. |
| `--tree-fill` | `#478C33` | Tree-crown fill on the site plan, on screen and in the Illustrator file. |
| `--tree-crown` | `#478C33` | Tree-crown fill on the 3D-view Illustrator sheet. |
| `--tree-crown-edge` | `#478C33` | Outline around that 3D-view crown. |
| `--tree-trunk` | `#3e3428` | Trunk on the 3D-view Illustrator sheet. |
| `--tree-layer` | `#478C33` | Rhino Trees layer. The 3D crowns themselves are the shipped tree models. |
| `--rail-fill` | `#000000` | Rail ribbon in the 3D view and the Rhino Rail layer. The site-plan rail line stays a pen. |
| `--ground-edge` | `#2c2924` | Outline drawn around the flat ground slab in the 3D view. |
| `--hatch-paper` | `#ffffff` | Light band of the hatch on a zone-inferred building. |
| `--hatch-ink` | `#7d7d7d` | Dark band of the hatch on a zone-inferred building. |
| `--terrain-layer` | `#d6cebe` | Rhino Terrain layer. The mesh itself is shaded by elevation. |
| `--rhino-fallback` | `#b4b4b4` | Rhino layer used when a mesh has no colour of its own. |
| `--view-ink` | `#24221c` | Outlines and the title plate text on the 3D-view Illustrator sheet. |
| `--light-sky` | `#f7f4ee` | Sky side of the 3D hemisphere light. |
| `--light-ground` | `#c9c0b2` | Ground side of the 3D hemisphere light. |
| `--light-fill` | `#e4e8ee` | Soft studio fill light, from the side opposite the key light in the 3D view. Off while sun shadows are on. |
| `--viewport-studio-top` | `#ffffff` | Top of the studio gradient behind the 3D model. It runs top, then `--viewport-bg`, then bottom. |
| `--viewport-studio-bottom` | `#ffffff` | Bottom of the studio gradient behind the 3D model. |
| `--primary-plinth-wall` | `#000000` | Vertical plinth faces in Primary 3D only (`MeshBasic`); `--plinth-wall` stays for other modes and geometry defaults. |
| `--plinth-shadow` | `#1a1916` | Soft contact shadow under the 3D plinth. Baked once per cut, screen only (not in the PNG). |
| `--cut-line` | `#f7f4ee` | Frame drawn around the cut on the satellite preview. |
| `--sun-arc-summer` | `#1a1916` | Dec 21 sun path in the 3D heliodon, solid line (screen only). Black or grey only. |
| `--sun-arc-equinox` | `#1a1916` | Sep/Mar sun path in the 3D heliodon, dashed line (screen only). Black or grey only. |
| `--sun-arc-winter` | `#1a1916` | Jun 21 sun path in the 3D heliodon, dash-dot line (screen only). Black or grey only. |
| `--sun-marker` | `#ffcc1a` | 14 px sun at the current time in the 3D heliodon (screen only; was 10 px, Kelvin 22 Nov 2026). The only yellow in the heliodon. A 1 px `--ink` dashed line runs from the sun to the dome centre. |
| `--sun-compass` | `#45423c` | Dark grey of the 3D heliodon dial: 10° altitude rings, azimuth radials, 1° ticks, degree numbers and hour lines (screen only). |
| `--sun-compass-label` | `#1a1916` | Ink of the 3D heliodon dial: horizon ring, 5° and 10° ticks, cardinal ticks, dashed axes, N/E/S/W (20/700, twice the 10/700 bearing numbers; Kelvin 22 Nov 2026), hour labels, arc labels and hour-dot outlines (screen only). |
| `--studio-compass-chip` | `#111111` | 3D view compass (Designbot C): dark disc behind the north/south needle. |
| `--studio-compass-chip-ring` | `#000000` | 3D view compass: 1px outer ring on the chip. |
| `--studio-compass-needle-north` | `#ffe500` | 3D view compass: north half of the needle. |
| `--studio-compass-needle-south` | `#6b6b6b` | 3D view compass: south half of the needle. |
| `--studio-compass-focus` | `#ffe500` | 3D view compass: keyboard focus ring. |
| `--building-solar-neutral` | `#ffffff` | Single neutral building fill in the 3D viewport while the sun path and compass are on (screen only). |
| `--heliodon-dial-disc` | `#e8e2d8` | Faint ground disc under the heliodon dial at about 35% opacity (screen only). |
| `--shadow-fill` | `#4a5a70` | Site-plan building shadows on the site plan (20% opacity). |
| `--sun-study-sun` | `#fff500` | Sun study: hourly sun icons (9am–3pm) on the selected-date path of the site plan sun diagram. Same size as the current-time sun, which hides while the study is on. |
| `--sun-study-shadow` | `#4a5a70` | Sun study: one site plan shadow layer per hour (9am–3pm), each at 20% opacity. |
| `--sun-study-block` | `#f4f4f2` | Sun study muted base plan (on by default with the sun study; toggle off in the Sun panel): blocks. |
| `--sun-study-green` | `#eeeeec` | Sun study muted base plan (on by default with the sun study; toggle off in the Sun panel): parks and green space. |
| `--sun-study-water` | `#e6e8ea` | Sun study muted base plan (on by default with the sun study; toggle off in the Sun panel): water. |
| `--sun-study-road` | `#e9e9e7` | Sun study muted base plan (on by default with the sun study; toggle off in the Sun panel): road fill. |
| `--sun-study-path` | `#f7f7f5` | Sun study muted base plan (on by default with the sun study; toggle off in the Sun panel): footpath fill. |
| `--sun-study-path-edge` | `#d4d4d0` | Sun study muted base plan (on by default with the sun study; toggle off in the Sun panel): footpath edge. |
| `--sun-study-building` | `#ffffff` | Sun study muted base plan (on by default with the sun study; toggle off in the Sun panel): buildings (the site building keeps its own colour). |
| `--sun-study-tree` | `#b8e0b0` | Tree crowns in the sun study muted base plan, at 50% opacity. Pastel green so trees stay visible under the hourly shadows. |
| `--sun-hours-direct-0` | `#313695` | Direct sun hours 0 h (blue). |
| `--sun-hours-direct-15` | `#4575b4` | Direct sun hours low blue. |
| `--sun-hours-direct-30` | `#a5006a` | Direct sun hours purple. |
| `--sun-hours-direct-50` | `#d73027` | Direct sun hours red mid. |
| `--sun-hours-direct-70` | `#f46d43` | Direct sun hours orange. |
| `--sun-hours-direct-90` | `#fdae61` | Direct sun hours light orange. |
| `--sun-hours-direct-max` | `#fee825` | Direct sun hours max (yellow). |
| `--axo-water` | `#7eb8da` | Exploded axo floodplain / water layer. |
| `--axo-road` | `#6B6C6F` | Exploded axo roads layer. |
| `--axo-green` | `#7CB942` | Exploded axo green spaces layer. |
| `--axo-building` | `#1a1916` | Exploded axo building footprints layer. |
| `--axo-guide` | `#c8c8c8` | Exploded axo vertical guides and plate outlines (solid edges). |
| `--axo-guide-dash` | `#c8c8c8` | Exploded axo vertical guide dashes (same colour as `--axo-guide`). |
| `--tram-line-stroke` | `#000000` | Tram routes on the site plan, exploded axo transport plate, and exports. |
| `--outline-building` | `#000000` | Thin outline on building fills on the site plan and in exports. |
| `--outline-tree` | `#000000` | Thin outline on tree crowns on the site plan and in exports. |
| `--outline-road` | `#000000` | Thin outline on road fills on the site plan and in exports. |
| `--outline-path` | `#000000` | Thin outline on footpath fills on the site plan and in exports. |
| `--outline-green` | `#00000000` | Green fills have no outline on the site plan or in exports (`--green-stroke-mm` is `0`). |
| `--outline-water` | `#000000` | Thin outline on water fills on the site plan and in exports. |
| `--outline-rail` | `#000000` | Thin outline on rail lines on the site plan and in exports. |
| `--outline-tram` | `#000000` | Thin outline on tram lines on the site plan and in exports. |
| `--outline-contour` | `#000000` | Thin outline on contour lines on the site plan and in exports. |
| `--axo-label` | `#6e685e` | Exploded axo layer labels. |
| `--axo-plan-flood` | `#5a9fd4` | Exploded axo planning flood overlay (LSIO/SBO/FO hatch base). |
| `--axo-plan-heritage` | `#c4a574` | Exploded axo heritage overlay (HO hatch base). |
| `--axo-plan-ddo` | `#9b7ede` | Exploded axo DDO overlay hatch base. |
| `--axo-plan-bmo` | `#d47a9b` | Exploded axo BMO overlay hatch base. |
| `--axo-hydro-area` | `#6eb5d9` | Exploded axo Vicmap hydro water area fill. |
| `--axo-hydro-course` | `#3d8fbf` | Exploded axo Vicmap hydro watercourse stroke. |
| `--axo-rail-line` | `#2d2d2d` | Exploded axo Vicmap rail centre line. |
| `--axo-rail-station` | `#1a1a1a` | Exploded axo Vicmap rail station marker. |
| `--axo-pt-train` | `#003366` | Exploded axo PTV train route, and the Train line sample in the Transport legend card and the export sheet legend. |
| `--axo-pt-tram` | `#000000` | Exploded axo PTV tram route, and the Tram line sample in the Transport legend card and the export sheet legend. |
| `--axo-pt-bus` | `#c45c00` | Exploded axo PTV bus route, and the Bus line sample in the Transport legend card and the export sheet legend. |
| `--axo-contour` | `#000000` | Exploded axo Vicmap contour stroke. |
| `--axo-cadastre` | `#e8a33c` | Exploded axo cadastre (Vicmap parcel) boundary, orange. |
| `--axo-terrain-mesh` | `#4a4a4a` | Exploded axo terrain (DTM) mesh grid. |
| `--axo-base-outline` | `#1a1916` | Exploded axo base outline plate (frame edge and corner dots). |
| `--axo-plate-planning` | `#f3ecf7` | Exploded axo planning plate tint. |
| `--axo-edge-planning` | `#a98cc4` | Exploded axo planning plate edge. |
| `--axo-plate-water` | `#e8f2f9` | Exploded axo floodplain plate tint. |
| `--axo-edge-water` | `#7eb8da` | Exploded axo floodplain plate edge. |
| `--axo-plate-hydro` | `#eceefb` | Exploded axo hydro/waterways plate tint. |
| `--axo-edge-hydro` | `#8a8ce0` | Exploded axo hydro/waterways plate edge. |
| `--axo-plate-transport` | `#f1f1f1` | Exploded axo transport plate tint. |
| `--axo-edge-transport` | `#6b6c6f` | Exploded axo transport plate edge. |
| `--axo-plate-topography` | `#fbebe5` | Exploded axo topography/contour plate tint. |
| `--axo-edge-topography` | `#e07a5f` | Exploded axo topography/contour plate edge. |
| `--axo-plate-roads` | `#f2f2f2` | Exploded axo roads plate tint. |
| `--axo-edge-roads` | `#8a8a8a` | Exploded axo roads plate edge. |
| `--axo-plate-green` | `#edf5e6` | Exploded axo green-space plate tint. |
| `--axo-edge-green` | `#7cb942` | Exploded axo green-space plate edge. |
| `--axo-plate-trees` | `#eef6e8` | Exploded axo trees plate tint. |
| `--axo-edge-trees` | `#6aa84f` | Exploded axo trees plate edge. |
| `--axo-plate-buildings` | `#f0efec` | Exploded axo buildings plate tint. |
| `--axo-edge-buildings` | `#8c8980` | Exploded axo buildings plate edge. |
| `--axo-plate-aerial` | `#ffffff` | Exploded axo satellite plate tint. |
| `--axo-edge-aerial` | `#c8c8c8` | Exploded axo satellite plate edge. |
| `--axo-plate-terrain` | `#f0f0f0` | Exploded axo terrain (DTM) plate tint. |
| `--axo-edge-terrain` | `#333333` | Exploded axo terrain (DTM) plate edge. |
| `--axo-plate-cadastre` | `#fdf3e4` | Exploded axo cadastre plate tint. |
| `--axo-edge-cadastre` | `#e8a33c` | Exploded axo cadastre plate edge. |
| `--axo-plate-base` | `#ffffff` | Exploded axo base outline plate tint (unused under the aerial image). |
| `--axo-edge-base` | `#1a1916` | Exploded axo base outline plate edge. |
| `--axo-building-roof` | `#e8e6e1` | Exploded axo building roof (massing). |
| `--axo-building-wall-light` | `#b9b6ae` | Exploded axo building wall, sunlit side. |
| `--axo-building-wall-dark` | `#8c8980` | Exploded axo building wall, shaded side. |
| `--axo-building-edge` | `#5e5b54` | Exploded axo building edge stroke. |
| `--axo-tree-canopy` | `#8fbf6a` | Exploded axo tree canopy (lit). |
| `--axo-tree-canopy-shade` | `#5e8f45` | Exploded axo tree canopy (shaded side). |
| `--axo-tree-trunk` | `#7a6a55` | Exploded axo tree trunk. |
| `--wind-streak` | `#2B6CB0` | Animated wind streaks in the 3D viewport (~70% opacity). |
| `--wind-stream-1` | `#6D9BC7` | Wind streaks diagram arrows and legend swatch: the most frequent wind direction. Soft dusty blue, deeper than `--water-3d`. Stays in colour in the B&W View Style (Kelvin, 23 Nov 2026). |
| `--wind-stream-2` | `#8FBEA3` | Wind streaks diagram arrows and legend swatch: the second direction. Soft sage. |
| `--wind-stream-3` | `#C3A6CF` | Wind streaks diagram arrows and legend swatch: the third direction. Soft lilac. |
| `--wind-rose` | `#3d5a73` | On-screen wind rose overlay and Wind export layer. |
| `--wind-rose-card-surface` | `#fffcf8` | Wind analysis card background and rose hub disc. |
| `--wind-rose-ring` | `#c9d2da` | Wind rose outer ring stroke. |
| `--wind-rose-guide` | `#c9d2da` | Wind rose frequency guide rings. |
| `--wind-rose-n-label` | `#111111` | Wind rose north label. |
| `--wind-rose-h-label` | `#5f5f5f` | Wind rose E/S/W labels. |
| `--wind-calm-caption` | `#1f2a33` | Calm caption under the on-card wind rose. |
| `--ground-wind-sheltered` | `#24208a` | 3D ground-wind line velocity ramp: near-still air in a building wake (speed ≈ 0.15× open ground). |
| `--ground-wind-calm` | `#1f4fd0` | 3D ground-wind line velocity ramp: well below open-ground speed (≈ 0.45×). |
| `--ground-wind-easing` | `#008cc4` | 3D ground-wind line velocity ramp: a little below open-ground speed (≈ 0.8×). |
| `--ground-wind-open` | `#009c78` | 3D ground-wind line velocity ramp: open-ground speed (1×). |
| `--ground-wind-rising` | `#d9a300` | 3D ground-wind line velocity ramp: speeding up (≈ 1.12×). |
| `--ground-wind-fast` | `#e8670f` | 3D ground-wind line velocity ramp: speeding up (≈ 1.25×). |
| `--ground-wind-speeding` | `#cc1f1f` | 3D ground-wind line velocity ramp: strongest speed-up at corners and gaps (≥ 1.4×). |
| `--wind-plan-speed-still` | `#2e42d4` | Plan Wind speed map (CFD-style ramp, linear between stops, stretched from 0 to each site's scale top, minimum 4 m/s): 0 m/s, deep royal blue for sheltered wakes. Plan only; the 3D streaks keep `--ground-wind-*`. |
| `--wind-plan-speed-calm` | `#4f68de` | Plan Wind speed map: 1 m/s, mid blue (typical lee-side wakes). |
| `--wind-plan-speed-breeze` | `#46d4e8` | Plan Wind speed map: 2 m/s, cyan (half scale). |
| `--wind-plan-speed-brisk` | `#b5e35c` | Plan Wind speed map: 2.8 m/s, green-yellow. |
| `--wind-plan-speed-strong` | `#f3dc3c` | Plan Wind speed map: 3.5 m/s, yellow. |
| `--wind-plan-speed-fast` | `#ec6a2e` | Plan Wind speed map: top of the site scale and above, orange-red (top of the Velocity legend). |
| `--wind-plan-building` | `#ffffff` | Plan Wind speed map: building footprints drawn over the wind diagram. |
| `--wind-plan-basemap` | `#f3f3f3` | Plan wind map: muted grey ground inside the cut, around the coloured land. |
| `--wind-plan-road` | `#e3e3e3` | Plan wind map: roads on the muted base map. |
| `--wind-plan-water` | `#7FBFFF` | Plan wind map: water, the same blue as `--water-fill`. |
| `--wind-plan-green` | `#e8ebe6` | Plan wind map: green space on the muted base map. |
| `--wind-band-0` | `#9ec5e8` | Wind console swatch: 2–10 km/h. |
| `--wind-band-1` | `#5b9bd5` | Wind console swatch: 10–20 km/h. |
| `--wind-band-2` | `#2f6fd6` | Wind console swatch: 20–30 km/h. |
| `--wind-band-3` | `#1b4f9c` | Wind console swatch: 30–40 km/h. |
| `--wind-band-4` | `#0b3d91` | Wind console swatch: 40+ km/h. |
| `--view-visible` | `#FFF500` | View tab: ground visible from the walker right now (3D overlay, ~86% opacity) and its legend swatch. |
| `--view-seen` | `#FFF9AA` | View tab: ground seen earlier on the walk (lighter tint, ~47% opacity). |
| `--view-blocked` | `#28282E` | View tab: ground inside the radius that is not visible (~27% opacity). |
| `--view-path` | `#000000` | View tab: drawn walk path ribbon and its clicked points. |
| `--view-walker` | `#FFF500` | View tab: walker marker (eye ball on a black pole). |
| `--walk-reach-0` | `#7FD1C4` | Walkability: land reached in the first quarter of the walk (plan tint, 50 m either side of the streets reached) and its legend swatch. |
| `--walk-reach-1` | `#6FB3C9` | Walkability: land reached in the second quarter of the walk. |
| `--walk-reach-2` | `#7C8FCB` | Walkability: land reached in the third quarter of the walk. |
| `--walk-reach-3` | `#8E6CC4` | Walkability: land reached in the last quarter of the walk. |
| `--walk-street` | `#1E8A7A` | Walkability: streets reached on the plan, and the meter fill on the card. |
| `--walk-junction-3` | `#2B9E8C` | Walkability: 3-way junction dots on the plan. |
| `--walk-junction-4` | `#C2185B` | Walkability: 4+ way junction dots on the plan. |
| `--walk-circle` | `#24221C` | Walkability: dashed walk circle and the draggable site marker on the plan. |
| `--walk-dial-track` | `#3A3A3A` | Walkability: unfilled track of the pedshed half-dial on the card. |
| `--through-shade` | `#101218` | Through-movement: dark wash laid over the plan while route shares show. |
| `--through-0` | `#34405E` | Through-movement: fewest routes (dimmest street). |
| `--through-1` | `#4A78A8` | Through-movement: second step of route share. |
| `--through-2` | `#E8943A` | Through-movement: third step of route share. |
| `--through-3` | `#FFE45C` | Through-movement: most routes (brightest street). |
| `--through-edge` | `#5C5C5C` | Through-movement: streets within 100 m of the cut edge, not shaded. |
| `--protect-cone` | `#F5D76E` | Protected view: light wedge of the view cone on the plan. |
| `--protect-edge` | `#B8901C` | Protected view: cone edges and viewer dot. |
| `--protect-landmark` | `#2F6FDE` | Protected view: outline of the landmark. |
| `--protect-front` | `#D7263D` | Protected view: building in front that blocks the landmark. |
| `--protect-behind` | `#F28C28` | Protected view: building behind that shows above the landmark's skyline. |
| `--rain-flow-0` | `#9CC9E8` | Rain: smallest flow lines (catchment just over 2,000 m²). |
| `--rain-flow-1` | `#5DA5DA` | Rain: second step of flow catchment. |
| `--rain-flow-2` | `#2A7AC2` | Rain: third step of flow catchment. |
| `--rain-flow-3` | `#0B4F9C` | Rain: largest flow lines. |
| `--rain-pool-0` | `#F3E08A` | Rain: pool under 0.1 m, nuisance (about kerb height). |
| `--rain-pool-1` | `#F2A541` | Rain: pool 0.1 to 0.3 m, hard to walk through. |
| `--rain-pool-2` | `#E0603A` | Rain: pool 0.3 to 0.5 m, unsafe for small cars. |
| `--rain-pool-3` | `#A3213A` | Rain: pool over 0.5 m, unsafe for cars, children and older people. |
| `--rain-catchment` | `#CFE0EE` | Rain: area draining to your site. |
| `--rain-site` | `#1C1C22` | Rain: picked building outline. |
| `--rain-flood` | `#7B4FA0` | Rain: official flood overlay (Vic SBO, LSIO, FO; NSW flood planning area). |
| `--rain-wet` | `#D9480F` | Rain: sides of your site where water arrives. |
| `--needs-food` | `#E07A1F` | 15-min needs: food places on the plan and their card icon. |
| `--needs-health` | `#D7263D` | 15-min needs: health places. |
| `--needs-school` | `#2E6FD8` | 15-min needs: schools. |
| `--needs-childcare` | `#9B5DE5` | 15-min needs: childcare. |
| `--needs-park` | `#3A9A4A` | 15-min needs: parks and playgrounds. |
| `--needs-transport` | `#0F7C9E` | 15-min needs: stations and stops. |
| `--needs-shops` | `#B8860B` | 15-min needs: everyday shops. |
| `--needs-band-0` | `#FFD166` | 15-min needs: streets within a 5 minute walk (plan tint) and its legend swatch. |
| `--needs-band-1` | `#F4A261` | 15-min needs: streets within 10 minutes. |
| `--needs-band-2` | `#E76F51` | 15-min needs: streets within 15 minutes. |
| `--bike-path` | `#2E8B57` | Bike links: off-road bike paths on the plan and the card bar. |
| `--bike-protected` | `#1565C0` | Bike links: protected lanes. |
| `--bike-painted` | `#42A5F5` | Bike links: painted lanes. |
| `--bike-shared` | `#9E9D24` | Bike links: shared or quiet streets. |
| `--bike-gap` | `#E53935` | Bike links: breaks between bike routes, drawn as short lines with their length. |
| `--bike-road-missing` | `#FF8F00` | Bike links: main roads with no bike lane (dashed). |
| `--gap-band-0` | `#D7263D` | Window gaps: walls under 9 m from the wall opposite (inside Victoria's 9 m overlooking distance), or below the NSW ADG separation. Plan wall line, gap line and legend swatch. |
| `--gap-band-1` | `#F46036` | Window gaps: walls 9 to 12 m from the wall opposite. |
| `--gap-band-2` | `#F2C14E` | Window gaps: walls 12 to 18 m from the wall opposite. |
| `--gap-band-3` | `#5FAD8E` | Window gaps: walls 18 to 24 m from the wall opposite. |
| `--gap-band-4` | `#3A7CA5` | Window gaps: walls over 24 m from the wall opposite, or meeting the NSW ADG separation. |
| `--gap-open` | `#B8B4AA` | Window gaps: walls with no facing wall within 40 m (thin plan line and legend swatch). |
| `--gap-pick` | `#24221C` | Window gaps: picked wall outline, gap labels and their halo text on the plan. |
| `--open-band-0` | `#2E4A87` | Open space: ground that sees the least (under 500 m² at 100 m reach). Plan cell fill and legend swatch. |
| `--open-band-1` | `#5B8DBE` | Open space: ground that sees 500 to 2,000 m² at 100 m reach. |
| `--open-band-2` | `#E6DDB8` | Open space: ground that sees 2,000 to 5,000 m² at 100 m reach. |
| `--open-band-3` | `#F2A65A` | Open space: ground that sees 5,000 to 12,000 m² at 100 m reach. |
| `--open-band-4` | `#D9532B` | Open space: ground that sees the most (over 12,000 m² at 100 m reach). Bands scale with the reach. |
| `--open-spot` | `#24221C` | Open space: the picked spot's dot and view outline. |
| `--heat-band-0` | `#E8E4D6` | Heat stress: no heat stress (UTCI under 26 °C). Plan cell fill and legend swatch. |
| `--heat-band-1` | `#F3D27A` | Heat stress: moderate heat stress (UTCI 26 to 32 °C). |
| `--heat-band-2` | `#F2A65A` | Heat stress: strong heat stress (UTCI 32 to 38 °C). |
| `--heat-band-3` | `#D9532B` | Heat stress: very strong heat stress (UTCI 38 to 46 °C). |
| `--heat-band-4` | `#8E1B2A` | Heat stress: extreme heat stress (UTCI 46 °C and over). |
| `--heat-spot` | `#24221C` | Heat stress: the picked spot's dot. |
| `--sky-band-0` | `#5FAD8E` | Sky angle: walls whose sky angle is under 25° (BRE test passed). Plan wall line and legend swatch. |
| `--sky-band-1` | `#F2C14E` | Sky angle: walls with a sky angle of 25 to 35°. |
| `--sky-band-2` | `#F46036` | Sky angle: walls with a sky angle of 35 to 45°. |
| `--sky-band-3` | `#D7263D` | Sky angle: walls with a sky angle over 45°. |
| `--sky-open` | `#B8B4AA` | Sky angle: walls with no building within 100 m (thin plan line and legend swatch). |
| `--sky-window` | `#24221C` | Sky angle: picked window dot and dashed section line on the plan, and the window dot in the card section. |
| `--facade-sun-floor-line` | `#24221C` | Facade sun: thin floor lines on the 3D walls while Facade sun is on. |
| `--facade-sun-3h` | `#E9A53A` | Facade sun: wall bands with 3 h or more of sun, 21 Jun 9am–3pm. |
| `--facade-sun-2h` | `#F5DC94` | Facade sun: wall bands with 2 to 3 h. |
| `--facade-sun-under` | `#B9C2CC` | Facade sun: wall bands with under 2 h. |
| `--facade-sun-roof` | `#FFFFFF` | Facade sun: roofs of the coloured buildings, kept plain. |
| `--scan-roof-wall` | `#E8E4DC` | Scanned roofs trial: walls. |
| `--scan-roof-glass` | `#3B4652` | Scanned roofs trial: windows drawn by rule. |
| `--scan-roof-floor-line` | `#8A877F` | Scanned roofs trial: floor lines drawn by rule. |
| `--sky-sight` | `#D7263D` | Sky angle: sight line from the window to the top of the worst obstruction, on the plan and in the card section. |
| `--sky-rule` | `#1565C0` | Sky angle: dashed 25° line in the card section. |
| `--sky-section-ground` | `#8A877F` | Sky angle: ground line in the card section. |
| `--sky-section-own` | `#5A5852` | Sky angle: the picked building in the card section. |
| `--sky-section-building` | `#8A877F` | Sky angle: buildings along the section in the card. |
| `--sky-section-worst` | `#B23A48` | Sky angle: the building that sets the sky angle, in the card section. |
| `--vista-landmark` | `#C2185B` | Vistas: sight lines closed by a Wikidata landmark, the landmark's fill on the plan and its swatch. |
| `--vista-building` | `#F2994A` | Vistas: sight lines closed by a building, and the building's fill. |
| `--vista-park` | `#3A9A4A` | Vistas: sight lines closed by a green area, and its outline. |
| `--vista-leaves` | `#7C8FCB` | Vistas: sight lines that reach the cut edge, with an arrow. |
| `--vista-highlight` | `#24221C` | Vistas: the picked terminator's outline and sight lines, and landmark names on the plan. |
| `--section-knife-cut-edge` | `#FFF500` | Section Knife: live cut edge outline in the 3D view (same yellow as `--accent`). |
| `--section-knife-handle-hover` | `#FFFFA8` | Section Knife: gizmo handle and rotate ring hover highlight. |
| `--section-knife-poche` | `#000000` | Section Knife: solid poché on clipped cap faces. |
| `--section-knife-floor-line` | `#FFFFFF` | Section Knife: floor-slab lines on cap faces. |
| `--section-knife-plane` | `#FFFFFF` | Section Knife: translucent cutting plane gizmo. |
| `--arrow-ink` | `#1F1F1D` | Diagram arrows: ink swatch (default arrow colour), 3D and Drawing. |
| `--arrow-red` | `#D7263D` | Diagram arrows: red swatch (same red as `--site-boundary`). |
| `--arrow-blue` | `#2B6CB0` | Diagram arrows: blue swatch (same blue as `--wind-streak`). |
| `--arrow-green` | `#3F8F5F` | Diagram arrows: green swatch. |
| `--arrow-amber` | `#D9A300` | Diagram arrows: amber swatch. |
| `--arrow-handle` | `#FFF500` | Diagram arrows: handles on the selected arrow's points (same yellow as `--accent`). |
| `--arrow-ink-halo` | `#ECEAE4` | Diagram arrows: thin outline on ink arrows in 3D and on the menu's style previews, so they read on the dark background (same as `--ink`). |
| `--section-knife-elevation-fill` | `#C8C8C8` | Section Knife: terrain fill in the live section panel. |
| `--section-knife-elevation-sky` | `#F5F5F2` | Section Knife: background of the live section panel chart. |
| `--section-knife-elevation-ground` | `#1E1D1B` | Section Knife: ground poché in the live section panel. |
| `--section-knife-elevation-beyond` | `#D9D5CD` | Section Knife: beyond-cut building elevation in the section panel. |
| `--section-knife-elevation-grid` | `#1A1916` | Section Knife: grid and axis ink in the section panel. |
| `--section-knife-marker-gold` | `#E1B157` | Section Knife: knife marker accent (JT gold). |
| `--section-knife-plan-marker-ink` | `#1a1a1a` | Section Knife: plan section mark ink (bubbles, dash, arrows). |
| `--walk-ripple-accent` | `#FFF500` | Walk ripple: origin marker, network wave, and straight-line rings. |
| `--walk-ripple-band-0` | `#FFF500` | Walk ripple: buildings within 0–5 minutes walk. |
| `--walk-ripple-band-1` | `#FF8C00` | Walk ripple: buildings within 5–10 minutes walk. |
| `--walk-ripple-band-2` | `#E85D04` | Walk ripple: buildings within 10–15 minutes walk. |
| `--walk-ripple-label-bg` | `#1C1C22` | Walk ripple: floating minute-band label fill. |
| `--walk-ripple-label-text` | `#FFFFFF` | Walk ripple: floating minute-band label text. |

The contour lines in Rhino use the pen `--contour-stroke` from `src/drawing-style.css`, not a fill.

## Site plan lines

`src/drawing-style.css` is the only place the site plan’s pens are written down. The on-screen drawing and the site-plan Illustrator file both read it.

When you download a site plan or a figure-ground, the exporter calls `getComputedStyle` on the page’s `:root` at that moment. Whatever the variables currently resolve to — the file, or a live edit from the Line styles panel — is what goes into the file. A weight is millimetres on the printed sheet. It does not change when you zoom. Footpath width is different: it is metres on the ground, so the strip grows when you zoom in and when the drawing scale gets larger.

A dash is two lengths in millimetres: how long the mark is, then how long the gap is. `none` is a solid line. `1.5 0.75` is a dash of 1.5 mm with a 0.75 mm gap. `0 0.6` is a dotted line. A dot uses round caps, so the zero-length mark is drawn as a dot.

| Name | What it controls | Default | Units |
| --- | --- | --- | --- |
| `--building-stroke-mm` | Weight of the building outline. `0` leaves the fill with no edge | `0.08` | mm |
| `--building-stroke` | Colour of the building outline | `var(--outline-building)` | colour |
| `--building-dash` | Dash of the building outline | `none` | mm, on then off |
| `--road-fill` | Fill of the unioned carriageway. Defined in `src/colours.css` | `#FFFFFF` | colour |
| `--road-kerb` | Whether the kerb outline is drawn. `on` or `off` | `on` | on or off |
| `--road-kerb-mm` | Weight of the kerb, on the outer edge of the road fill | `0.22` | mm |
| `--road-kerb-stroke` | Colour of the kerb. Mid grey, so it shows on the road fill and on the page | `#8D8983` | colour |
| `--road-kerb-dash` | Dash of the kerb | `none` | mm, on then off |
| `--path-width-m` | Width of a footpath strip, centred on the way. `1.2` is 0.6 m each side | `1.2` | m on the ground |
| `--path-fillet-m` | Fillet radius at footpath T and X junctions after the union (m on the ground) | `2` | m on the ground |
| `--path-fill` | Fill of the unioned footpath. Defined in `src/colours.css`. Light tan on the page | `#D2B48C` | colour |
| `--path-edge` | Whether the footpath outline is drawn. `on` or `off` | `off` | on or off |
| `--path-edge-mm` | Weight of that outline, on the unioned edge only. `0` leaves the fill | `0` | mm |
| `--path-edge-stroke` | Colour of the footpath outline | `#5C5C5C` | colour |
| `--path-edge-dash` | Dash of the footpath outline | `none` | mm, on then off |
| `--rail-stroke-mm` | Weight of a rail line | `0.12` | mm |
| `--rail-stroke` | Colour of a rail line | `var(--outline-rail)` | colour |
| `--rail-dash` | Dash of a rail line | `1.2 0.6` | mm, on then off |
| `--green-stroke-mm` | Weight of the edge around green. `0` leaves the fill with no edge | `0` | mm |
| `--green-stroke` | Colour of the green edge | `var(--outline-green)` | colour |
| `--green-dash` | Dash of the green edge | `none` | mm, on then off |
| `--water-stroke-mm` | Weight of the edge around water. `0` leaves the fill with no edge | `0.08` | mm |
| `--water-stroke` | Colour of the water edge | `var(--outline-water)` | colour |
| `--water-dash` | Dash of the water edge | `none` | mm, on then off |
| `--contour-stroke-mm` | Weight of a contour | `0.02` | mm |
| `--contour-stroke` | Colour of a contour | `#000000` | colour |
| `--contour-dash` | Dash of a contour | `1.5 0.75` | mm, on then off |
| `--contour-index-mm` | Weight of every Nth contour on the site plan and in exports. Same colour and dash as the other contours. The exploded axo scales its contour strokes by the same ratio, and 3D draws index contours dashed like the 1 m lines, not solid, and slightly heavier (about 1.5 px) so they still read as index (Kelvin, 22 Nov 2026) | `0.18` | mm |
| `--contour-index-every` | How many drawn contours between index lines. Contours are drawn every 1 m on every site (official lines plus interpolated ones), so `5` is an index line every 5 m | `5` | count |
| `--contour-coarse-interval-m` | Interval used for metro and City of Sydney contours at small plan scales. `1` keeps 1 m at every scale (Kelvin, 22 Nov 2026). Set `5` to thin those sources to 5 m from `--contour-coarse-from-scale`; NSW 2 m and DEM sites stay at 1 m | `1` | m |
| `--contour-coarse-from-scale` | Plan-scale denominator where a coarser interval would start if `--contour-coarse-interval-m` is above 1. `2500` is 1:2500, 1:5000, and smaller. 1:500 and 1:1000 always keep every metre | `2500` | scale denominator |
| `--frame-stroke-mm` | Weight of the square frame | `0.35` | mm |
| `--frame-stroke` | Colour of the frame | `#1C1B17` | colour |
| `--frame-dash` | Dash of the frame | `none` | mm, on then off |
| `--annotation-stroke-mm` | Weight of the scale bar and north arrow | `0.13` | mm |
| `--annotation-stroke` | Colour of the scale bar, north arrow, title, and the on-screen N | `#1C1B17` | colour |
| `--annotation-dash` | Dash of the annotation strokes | `none` | mm, on then off |
| `--site-boundary-mm` | Weight of the searched-property parcel boundary | `0.35` | mm |
| `--site-boundary-stroke` | Alias of `--site-boundary` for the pen cascade | `var(--site-boundary)` | colour |
| `--site-boundary-dash` | Dash of the site boundary (long dash, gap, dot, gap) | `2.4 0.6 0.2 0.6` | mm per segment |
| `--nsw-lot-mm` / `--nsw-lot-dash` | NSW mode: lot boundary pen (colour `--nsw-lot-line`) | `0.05` / `none` | mm |
| `--nsw-easement-mm` / `--nsw-easement-dash` | NSW mode: easement outline (colour `--nsw-easement`) | `0.1` / `0.8 0.4` | mm |
| `--nsw-centreline-mm` / `--nsw-centreline-dash` | NSW mode: road centreline pen (colour `--nsw-centreline`) | `0.08` / `2 0.6 0.3 0.6` | mm |
| `--nsw-heritage-mm` / `--nsw-heritage-dash` | NSW mode: heritage outline (colour `--nsw-heritage`) | `0.12` / `none` | mm |
| `--nsw-hatch-m` | NSW mode: heritage and easement hatch spacing | `4` | m on the ground |
| `--nsw-zoning-opacity` | NSW mode: land zoning fill opacity | `0.5` | 0–1 |
| `--site-building-stroke-mm` | Outline on site-building fills on the site plan | `0.35` | mm |
| `--site-building-stroke` | Colour of that site-building outline on the plan and in exports | `#3D3010` | colour |
| `--site-building-dash` | Dash of the site-building outline | `none` | mm, on then off |
| `--tree-stroke-mm` | Weight of a tree-crown outline | `0.08` | mm |
| `--tree-stroke` | Colour of a tree-crown outline. Uses `--outline-tree` from `src/colours.css` | `var(--outline-tree)` | colour |
| `--tree-dash` | Dash of a tree-crown outline | `none` | mm, on then off |
| `--tree-fill-opacity` | Opacity of tree-crown fill on the site plan and in exports | `0.7` | 0–1 |
| `--tram-stroke-mm` | Weight of a tram route line | `0.12` | mm |
| `--tram-stroke` | Colour of a tram route. Uses `--tram-line-stroke` from `src/colours.css` | `var(--tram-line-stroke)` | colour |
| `--tram-dash` | Dash of a tram route | `1.2 0.6` | mm, on then off |
| `--axo-guide-dash-pattern` | Dash of exploded axo vertical guides | `0.8 0.5` | mm, on then off |
| `--building-edge` | Colour of the massing edge in the 3D view | `#000000` | colour |
| `--selection-edge` | Solid outline of a selected building or tree in the 3D view. Uses `--selection-fill` from `src/colours.css` | `var(--selection-fill)` | colour |
| `--selection-edge-px` | Width of that outline on screen | `1.5` | screen px |
| `--selection-fill-opacity` | Opacity of the yellow-tinted fill on a selected building or tree in the 3D view | `0.5` | 0–1 |
| `--wind-plan-contour-stroke` | Plan wind speed map: colour of the fine isolines every 0.25 m/s | `#5A5A5A` | colour |
| `--wind-plan-contour-opacity` | Plan wind speed map: opacity of those isolines | `0.3` | 0–1 |
| `--wind-plan-contour-px` | Plan wind speed map: isoline weight on screen | `0.75` | screen px |
| `--wind-plan-building-edge` | Plan wind maps: building footprint edge colour | `#1A1A1A` | colour |
| `--wind-plan-building-edge-opacity` | Plan wind maps: building edge opacity | `0.4` | 0–1 |
| `--wind-plan-building-edge-px` | Plan wind maps: building edge weight | `1` | screen px |
| `--wind-plan-vector-stroke` | Plan wind map: colour of the flow vector arrows | `#FFFFFF` | colour |
| `--wind-plan-vector-opacity` | Plan wind maps: opacity of the flow vector arrows | `0.9` | 0–1 |
| `--wind-plan-vector-px` | Plan wind maps: shaft and head weight of the flow vector arrows | `1` | screen px |
| `--wind-plan-vector-head-px` | Plan wind maps: length of each arrowhead stroke | `2` | screen px |
| `--wind-plan-vector-max-px` | Plan wind maps: longest arrow (the windiest cell); calm cells draw at 72% of it, and arrows never exceed 88% of the on-screen 22 m grid gap | `18` | screen px |

Green fills, water fills, tree fills, and the other fills are in the Fills table above. This list is the pens. The footpath fill stays named here because the Line styles panel still edits it, and the value itself is in `src/colours.css`.

The ways in the footpath strip are the ones the path layer already took from OpenStreetMap: `highway=footway` (including `footway=sidewalk` and `footway=crossing`), `path`, `cycleway`, `steps`, `pedestrian`, `bridleway`, and `track`. They are buffered in metres, unioned into one shape, and drawn under the road fill. Buildings stay on top. Figure-ground uses the same strip and the same `#DADADA` fill, which reads as a light grey on the white sheet.

`--path-stroke-mm`, `--path-stroke`, and `--path-dash` were the old centreline. They are now the footpath edge. A saved edit that still uses those names is read as `--path-edge-mm`, `--path-edge-stroke`, and `--path-edge-dash`.

## Try a change, then paste it into the file

You can try a pen on the site before you edit the file.

1. Open a model and switch to the Drawing view. Open the Drawing drawer.
2. Open **Line styles**. It starts collapsed so it does not fill the drawer. On a phone it is in the same bottom sheet, and the sheet scrolls.
3. Change a weight, a colour, or a dash. The site plan updates straight away. The choices are Solid, Dashed 1.5 0.75, Fine dash 0.75 0.4, Dotted, and Custom. Road fill and footpath fill have their own colours. Kerb outline and Footpath edge turn those outlines on or off. Footpath width is metres on the ground, in steps of 0.1.
4. The browser remembers the edits (`citycut.lineStyles`). A site-plan download after an edit uses the edited pens.
5. Click **Copy CSS**. It copies only the variables you changed, ready to paste. A short note confirms the copy.
6. Open `src/drawing-style.css` on github.com, click the pencil, and paste those lines over the matching ones. If the copy also names `src/colours.css`, paste that block into the fills file instead. Do not delete the semicolon.
7. Commit to `main`, wait about 2 minutes, and hard-refresh. Then click **Reset to defaults** in Line styles so the browser is not still covering the file with the old edit.

**Reset to defaults** clears the remembered edits and shows the file again.

The same drawer has **Colours**, under Line styles. It lists every fill, with a swatch and a picker, in the same groups as `src/colours.css`.

1. Open **Colours**. It starts collapsed.
2. Change a swatch. The plan, the 3D view, and the next download use the new fill straight away.
3. The browser remembers the edits (`citycut.colours`).
4. Click **Copy CSS**. It copies only the fills you changed, ready to paste into `src/colours.css`.
5. Paste those lines over the matching ones, commit, and hard-refresh. Then click **Reset to defaults** so the browser is not still covering the file.

## Sidebar and Sun tab colours (`src/colours.css`)

| Name | What you see on screen | Current value |
| --- | --- | --- |
| `--sidebar-grey` | Plain grey behind the sidebar on the landing page and the model page. | `#1F1F1E` |
| `--viewport-bg` | Flat tint over the landing map, and the middle stop of the 3D studio gradient. | `#ffffff` |
| `--sidebar-text` | All sidebar text, including section labels and card descriptions. | `#ECEAE4` |
| `--sun-card-bg` | Sun tab date and preset cards, and the speed buttons. | `#2E2E2C` |
| `--sun-card-border` | Border of an unselected Sun tab card. | `#4A4945` |
| `--sun-card-on-border` | Border of a selected card (fill is the `#FFF500` accent) and of the New cut button. | `#ECEAE4` |
| `--sun-hour-on` | Selected hour button (9 10 11 12 1 2 3) under a key date or an assessment preset in the Sun tab. | `#C9A13B` |
