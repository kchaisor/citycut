import coloursCss from "../colours.css?raw";
import { cssColorToHex, normalizeHex, parseCustomProperties, resolveSheet } from "./cssVars";

export const COLOUR_KEYS = [
  "--sidebar-grey",
  "--viewport-bg",
  "--primary-surface",
  "--primary-building",
  "--primary-road",
  "--primary-footpath",
  "--card-road",
  "--card-footpath",
  "--primary-plinth-wall",
  "--uniform-road",
  "--plinth-wall",
  "--ground-wind-sheltered",
  "--ground-wind-calm",
  "--ground-wind-easing",
  "--ground-wind-open",
  "--ground-wind-rising",
  "--ground-wind-fast",
  "--ground-wind-speeding",
  "--wind-plan-speed-still",
  "--wind-plan-speed-calm",
  "--wind-plan-speed-breeze",
  "--wind-plan-speed-brisk",
  "--wind-plan-speed-strong",
  "--wind-plan-speed-fast",
  "--wind-plan-building",
  "--wind-plan-basemap",
  "--wind-plan-road",
  "--wind-plan-water",
  "--wind-plan-green",
  "--wind-band-0",
  "--wind-band-1",
  "--wind-band-2",
  "--wind-band-3",
  "--wind-band-4",
  "--wind-rose-card-surface",
  "--wind-rose-ring",
  "--wind-rose-guide",
  "--wind-rose-n-label",
  "--wind-rose-h-label",
  "--wind-calm-caption",
  "--sidebar-text",
  "--sun-card-bg",
  "--sun-card-border",
  "--sun-card-on-border",
  "--sun-hour-on",
  "--landing-building-mask",
  "--sheet-fill",
  "--ground-fill",
  "--export-backdrop",
  "--figure-fill",
  "--plan-empty",
  "--contour-label",
  "--landmark-label",
  "--landmark-label-halo",
  "--building-uniform",
  "--building-manual",
  "--height-band-1",
  "--height-band-2",
  "--height-band-3",
  "--height-band-4",
  "--height-band-5",
  "--height-band-6",
  "--site-building",
  "--site-building-edge",
  "--proposed-building",
  "--proposed-core",
  "--masterplan-parcel",
  "--selection-fill",
  "--imported-massing",
  "--imported-massing-upper-stroke",
  "--imported-massing-upper-tone",
  "--switch-knob",
  "--site-boundary",
  "--use-residential",
  "--use-commercial",
  "--use-retail",
  "--use-mixed",
  "--use-industrial",
  "--use-civic",
  "--use-recreation",
  "--use-outbuilding",
  "--use-unclassified",
  "--source-osm",
  "--source-clue",
  "--block-fill",
  "--block-plan",
  "--source-zone",
  "--source-none",
  "--road-fill",
  "--path-fill",
  "--road-arterial",
  "--road-local",
  "--road-path",
  "--green-fill",
  "--green-3d",
  "--water-fill",
  "--water-3d",
  "--water-3d-mono",
  "--water-sunpath",
  "--sun-study-surface",
  "--card-white",
  "--card-ground",
  "--tree-fill",
  "--outline-building",
  "--outline-tree",
  "--outline-road",
  "--outline-path",
  "--outline-green",
  "--outline-water",
  "--outline-rail",
  "--outline-tram",
  "--outline-contour",
  "--tram-line-stroke",
  "--tree-crown",
  "--tree-crown-edge",
  "--tree-trunk",
  "--tree-layer",
  "--rail-fill",
  "--ground-edge",
  "--hatch-paper",
  "--hatch-ink",
  "--terrain-layer",
  "--rhino-fallback",
  "--view-ink",
  "--light-sky",
  "--light-ground",
  "--light-fill",
  "--viewport-studio-top",
  "--viewport-studio-bottom",
  "--plinth-shadow",
  "--cut-line",
  "--sun-arc-summer",
  "--sun-arc-equinox",
  "--sun-arc-winter",
  "--sun-marker",
  "--sun-compass",
  "--sun-compass-label",
  "--studio-compass-chip",
  "--studio-compass-chip-ring",
  "--studio-compass-needle-north",
  "--studio-compass-needle-south",
  "--studio-compass-focus",
  "--building-solar-neutral",
  "--heliodon-dial-disc",
  "--shadow-fill",
  "--sun-study-sun",
  "--sun-study-shadow",
  "--sun-study-block",
  "--sun-study-green",
  "--sun-study-water",
  "--sun-study-road",
  "--sun-study-path",
  "--sun-study-path-edge",
  "--sun-study-building",
  "--sun-study-tree",
  "--sun-hours-direct-0",
  "--sun-hours-direct-15",
  "--sun-hours-direct-30",
  "--sun-hours-direct-50",
  "--sun-hours-direct-70",
  "--sun-hours-direct-90",
  "--sun-hours-direct-max",
  "--wind-streak",
  "--wind-stream-1",
  "--wind-stream-2",
  "--wind-stream-3",
  "--wind-rose",
  "--view-visible",
  "--walk-reach-0",
  "--walk-reach-1",
  "--walk-reach-2",
  "--walk-reach-3",
  "--walk-street",
  "--walk-junction-3",
  "--walk-junction-4",
  "--walk-circle",
  "--walk-dial-track",
  "--needs-food",
  "--needs-health",
  "--needs-school",
  "--needs-childcare",
  "--needs-park",
  "--needs-transport",
  "--needs-shops",
  "--needs-band-0",
  "--needs-band-1",
  "--needs-band-2",
  "--bike-path",
  "--bike-protected",
  "--bike-painted",
  "--bike-shared",
  "--bike-gap",
  "--bike-road-missing",
  "--gap-band-0",
  "--gap-band-1",
  "--gap-band-2",
  "--gap-band-3",
  "--gap-band-4",
  "--gap-open",
  "--gap-pick",
  "--sky-band-0",
  "--sky-band-1",
  "--sky-band-2",
  "--sky-band-3",
  "--sky-open",
  "--sky-window",
  "--sky-sight",
  "--sky-rule",
  "--sky-section-ground",
  "--sky-section-own",
  "--sky-section-building",
  "--sky-section-worst",
  "--vista-landmark",
  "--vista-building",
  "--vista-park",
  "--vista-leaves",
  "--vista-highlight",
  "--view-seen",
  "--view-blocked",
  "--view-path",
  "--view-walker",
  "--section-knife-cut-edge",
  "--section-knife-handle-hover",
  "--section-knife-poche",
  "--section-knife-floor-line",
  "--section-knife-plane",
  "--arrow-ink",
  "--arrow-red",
  "--arrow-blue",
  "--arrow-green",
  "--arrow-amber",
  "--arrow-handle",
  "--section-knife-elevation-fill",
  "--section-knife-elevation-sky",
  "--section-knife-elevation-ground",
  "--section-knife-elevation-beyond",
  "--section-knife-elevation-grid",
  "--section-knife-marker-gold",
  "--section-knife-plan-marker-ink",
  "--walk-ripple-accent",
  "--walk-ripple-band-0",
  "--walk-ripple-band-1",
  "--walk-ripple-band-2",
  "--walk-ripple-label-bg",
  "--walk-ripple-label-text",
  "--axo-water",
  "--axo-road",
  "--axo-green",
  "--axo-building",
  "--axo-guide",
  "--axo-guide-dash",
  "--axo-label",
  "--axo-plan-flood",
  "--axo-plan-heritage",
  "--axo-plan-ddo",
  "--axo-plan-bmo",
  "--axo-hydro-area",
  "--axo-hydro-course",
  "--axo-rail-line",
  "--axo-rail-station",
  "--axo-pt-train",
  "--axo-pt-tram",
  "--axo-pt-bus",
  "--axo-contour",
  "--axo-cadastre",
  "--axo-terrain-mesh",
  "--axo-base-outline",
  "--axo-plate-planning",
  "--axo-edge-planning",
  "--axo-plate-water",
  "--axo-edge-water",
  "--axo-plate-hydro",
  "--axo-edge-hydro",
  "--axo-plate-transport",
  "--axo-edge-transport",
  "--axo-plate-topography",
  "--axo-edge-topography",
  "--axo-plate-roads",
  "--axo-edge-roads",
  "--axo-plate-green",
  "--axo-edge-green",
  "--axo-plate-trees",
  "--axo-edge-trees",
  "--axo-plate-buildings",
  "--axo-edge-buildings",
  "--axo-plate-aerial",
  "--axo-edge-aerial",
  "--axo-plate-terrain",
  "--axo-edge-terrain",
  "--axo-plate-cadastre",
  "--axo-edge-cadastre",
  "--axo-plate-base",
  "--axo-edge-base",
  "--axo-building-roof",
  "--axo-building-wall-light",
  "--axo-building-wall-dark",
  "--axo-building-edge",
  "--axo-tree-canopy",
  "--axo-tree-canopy-shade",
  "--axo-tree-trunk",
  "--nsw-road-corridor",
  "--nsw-lot-line",
  "--nsw-easement",
  "--nsw-centreline",
  "--nsw-heritage",
  "--nsw-hob-label",
  "--nsw-fsr-label",
  "--nsw-zone-label",
  "--nsw-zone-r",
  "--nsw-zone-mu",
  "--nsw-zone-e",
  "--nsw-zone-in",
  "--nsw-zone-sp",
  "--nsw-zone-re",
  "--nsw-zone-c",
  "--nsw-zone-w",
  "--nsw-zone-ru",
  "--nsw-zone-other",
] as const;

export type ColourKey = (typeof COLOUR_KEYS)[number];

export const COLOUR_GROUPS = [
  {
    id: "paper",
    title: "Paper and ground",
    keys: [
      "--landing-building-mask",
      "--sheet-fill",
      "--ground-fill",
      "--export-backdrop",
      "--figure-fill",
      "--plan-empty",
      "--contour-label",
      "--landmark-label",
      "--landmark-label-halo",
    ],
  },
  {
    id: "use",
    title: "Building use",
    keys: [
      "--building-uniform",
      "--building-manual",
      "--height-band-1",
      "--height-band-2",
      "--height-band-3",
      "--height-band-4",
      "--height-band-5",
      "--height-band-6",
      "--site-building",
      "--proposed-building",
      "--proposed-core",
      "--masterplan-parcel",
      "--imported-massing",
      "--imported-massing-upper-stroke",
      "--imported-massing-upper-tone",
      "--site-boundary",
      "--use-residential",
      "--use-commercial",
      "--use-retail",
      "--use-mixed",
      "--use-industrial",
      "--use-civic",
      "--use-recreation",
      "--use-outbuilding",
      "--use-unclassified",
    ],
  },
  {
    id: "source",
    title: "Source badges",
    keys: ["--source-osm", "--source-clue", "--source-zone", "--source-none", "--block-fill", "--block-plan"],
  },
  {
    id: "roads",
    title: "Roads and paths",
    keys: ["--road-fill", "--path-fill", "--road-arterial", "--road-local", "--road-path"],
  },
  {
    id: "green",
    title: "Green",
    keys: ["--green-fill", "--green-3d"],
  },
  {
    id: "water",
    title: "Water",
    keys: ["--water-fill", "--water-3d", "--water-3d-mono", "--water-sunpath", "--sun-study-surface", "--card-white", "--card-ground"],
  },
  {
    id: "trees",
    title: "Trees",
    keys: ["--tree-fill", "--tree-crown", "--tree-crown-edge", "--tree-trunk", "--tree-layer"],
  },
  {
    id: "rail",
    title: "Rail",
    keys: ["--rail-fill"],
  },
  {
    id: "three",
    title: "3D-only materials",
    keys: [
      "--ground-edge",
      "--hatch-paper",
      "--hatch-ink",
      "--terrain-layer",
      "--rhino-fallback",
      "--view-ink",
      "--light-sky",
      "--light-ground",
      "--light-fill",
      "--viewport-studio-top",
      "--viewport-studio-bottom",
      "--plinth-shadow",
      "--cut-line",
      "--selection-fill",
    ],
  },
  {
    id: "solar",
    title: "Solar heliodon (3D screen only)",
    keys: [
      "--sun-arc-summer",
      "--sun-arc-equinox",
      "--sun-arc-winter",
      "--sun-marker",
      "--sun-compass",
      "--sun-compass-label",
      "--studio-compass-chip",
      "--studio-compass-chip-ring",
      "--studio-compass-needle-north",
      "--studio-compass-needle-south",
      "--studio-compass-focus",
      "--building-solar-neutral",
      "--heliodon-dial-disc",
    ],
  },
  {
    id: "plan-shadows",
    title: "Site plan shadows",
    keys: ["--shadow-fill", "--sun-study-sun", "--sun-study-shadow", "--sun-study-block", "--sun-study-green", "--sun-study-water", "--sun-study-road", "--sun-study-path", "--sun-study-path-edge", "--sun-study-building", "--sun-study-tree", "--sun-hours-direct-0", "--sun-hours-direct-15", "--sun-hours-direct-30", "--sun-hours-direct-50", "--sun-hours-direct-70", "--sun-hours-direct-90", "--sun-hours-direct-max"],
  },
  {
    id: "nsw",
    title: "NSW mode",
    keys: [
      "--nsw-road-corridor",
      "--nsw-lot-line",
      "--nsw-easement",
      "--nsw-centreline",
      "--nsw-heritage",
      "--nsw-hob-label",
      "--nsw-fsr-label",
      "--nsw-zone-label",
      "--nsw-zone-r",
      "--nsw-zone-mu",
      "--nsw-zone-e",
      "--nsw-zone-in",
      "--nsw-zone-sp",
      "--nsw-zone-re",
      "--nsw-zone-c",
      "--nsw-zone-w",
      "--nsw-zone-ru",
      "--nsw-zone-other",
    ],
  },
] as const satisfies readonly { id: string; title: string; keys: readonly ColourKey[] }[];

export const COLOUR_LABELS: Record<ColourKey, string> = {
  "--sidebar-grey": "Sidebar grey",
  "--viewport-bg": "3D sky and landing map tint",
  "--primary-surface": "Primary view ground and terrain",
  "--primary-building": "Primary view buildings",
  "--primary-road": "Primary view roads",
  "--primary-footpath": "Primary view footpaths",
  "--card-road": "Card view roads",
  "--card-footpath": "Card view footpaths",
  "--primary-plinth-wall": "Primary view plinth vertical faces",
  "--uniform-road": "Uniform view roads",
  "--plinth-wall": "3D cut plinth vertical faces",
  "--sidebar-text": "Sidebar text",
  "--sun-card-bg": "Sun tab card",
  "--sun-card-border": "Sun tab card border",
  "--sun-card-on-border": "Selected card border",
  "--sun-hour-on": "Selected sun study hour",
  "--landing-building-mask": "Landing building mask",
  "--sheet-fill": "Sheet",
  "--ground-fill": "Ground",
  "--export-backdrop": "Export backdrop",
  "--figure-fill": "Figure-ground",
  "--plan-empty": "Empty plan",
  "--contour-label": "Contour numbers",
  "--landmark-label": "Landmark labels",
  "--landmark-label-halo": "Landmark label halo",
  "--building-uniform": "Uniform buildings",
  "--building-manual": "Manual height (3D)",
  "--height-band-1": "Height style: 1–2 storeys",
  "--height-band-2": "Height style: 3–5 storeys",
  "--height-band-3": "Height style: 6–10 storeys",
  "--height-band-4": "Height style: 11–25 storeys",
  "--height-band-5": "Height style: 26–50 storeys",
  "--height-band-6": "Height style: 51+ storeys",
  "--site-building": "Site buildings",
  "--site-building-edge": "Site building outline (3D)",
  "--proposed-building": "Master plan: proposed buildings",
  "--proposed-core": "Master plan: lift and stair cores",
  "--masterplan-parcel": "Master plan: parcel outline",
  "--selection-fill": "Selected building or tree (3D)",
  "--imported-massing": "Imported massing",
  "--imported-massing-upper-stroke": "Imported massing upper roof lines",
  "--imported-massing-upper-tone": "Imported massing upper roof tone",
  "--switch-knob": "Knob of every sidebar switch (on and off), so an off switch reads on its pale track",
  "--site-boundary": "Site parcel boundary",
  "--use-residential": "Residential",
  "--use-commercial": "Commercial",
  "--use-retail": "Retail",
  "--use-mixed": "Mixed use",
  "--use-industrial": "Industrial",
  "--use-civic": "Civic",
  "--use-recreation": "Recreation",
  "--use-outbuilding": "Outbuilding",
  "--use-unclassified": "Unclassified",
  "--source-osm": "OSM tag",
  "--source-clue": "CoM CLUE",
  "--block-fill": "City blocks (3D)",
  "--block-plan": "City blocks (plan)",
  "--source-zone": "Zone",
  "--source-none": "No source",
  "--road-fill": "Road fill",
  "--path-fill": "Footpath fill",
  "--road-arterial": "Arterial",
  "--road-local": "Local street",
  "--road-path": "Path ribbon",
  "--green-fill": "Green",
  "--green-3d": "Green, 3D",
  "--water-fill": "Water",
  "--water-3d": "Water, 3D",
  "--water-3d-mono": "Water, B&W (3D)",
  "--water-sunpath": "Water, sun path (3D)",
  "--sun-study-surface": "Sun path ground (3D)",
  "--card-white": "Card buildings (3D)",
  "--card-ground": "Card ground (3D)",
  "--tree-fill": "Tree crown",
  "--outline-building": "Building outline",
  "--outline-tree": "Tree outline",
  "--outline-road": "Road outline",
  "--outline-path": "Footpath outline",
  "--outline-green": "Green outline",
  "--outline-water": "Water outline",
  "--outline-rail": "Rail outline",
  "--outline-tram": "Tram outline",
  "--outline-contour": "Contour outline",
  "--tram-line-stroke": "Tram route",
  "--tree-crown": "Tree crown, 3D sheet",
  "--tree-crown-edge": "Tree crown edge",
  "--tree-trunk": "Tree trunk",
  "--tree-layer": "Trees layer",
  "--rail-fill": "Rail",
  "--ground-edge": "Ground edge",
  "--hatch-paper": "Zone hatch paper",
  "--hatch-ink": "Zone hatch ink",
  "--terrain-layer": "Terrain layer",
  "--rhino-fallback": "Rhino fallback",
  "--view-ink": "3D sheet ink",
  "--light-sky": "Sky light",
  "--light-ground": "Ground light",
  "--light-fill": "Studio fill light",
  "--viewport-studio-top": "3D studio backdrop top",
  "--viewport-studio-bottom": "3D studio backdrop bottom",
  "--plinth-shadow": "Plinth contact shadow",
  "--cut-line": "Satellite frame",
  "--sun-arc-summer": "Sun path, summer",
  "--sun-arc-equinox": "Sun path, equinox",
  "--sun-arc-winter": "Sun path, winter",
  "--sun-marker": "Sun marker",
  "--sun-compass": "Compass ring",
  "--sun-compass-label": "Compass labels",
  "--studio-compass-chip": "Studio compass chip",
  "--studio-compass-chip-ring": "Studio compass chip ring",
  "--studio-compass-needle-north": "Studio compass north needle",
  "--studio-compass-needle-south": "Studio compass south needle",
  "--studio-compass-focus": "Studio compass focus ring",
  "--building-solar-neutral": "Solar neutral buildings",
  "--heliodon-dial-disc": "Heliodon dial disc",
  "--shadow-fill": "Building shadows",
  "--sun-study-sun": "Sun study suns",
  "--sun-study-shadow": "Sun study shadows",
  "--sun-study-block": "Sun study: blocks",
  "--sun-study-green": "Sun study: green space",
  "--sun-study-water": "Sun study: water",
  "--sun-study-road": "Sun study: roads",
  "--sun-study-path": "Sun study: footpaths",
  "--sun-study-path-edge": "Sun study: footpath edge",
  "--sun-study-building": "Sun study: buildings",
  "--sun-study-tree": "Sun study: trees",
  "--sun-hours-direct-0": "Direct sun hours 0 h (blue)",
  "--sun-hours-direct-15": "Direct sun hours low",
  "--sun-hours-direct-30": "Direct sun hours purple",
  "--sun-hours-direct-50": "Direct sun hours red mid",
  "--sun-hours-direct-70": "Direct sun hours orange",
  "--sun-hours-direct-90": "Direct sun hours light orange",
  "--sun-hours-direct-max": "Direct sun hours max (yellow)",
  "--wind-streak": "Wind streaks (3D)",
  "--wind-stream-1": "Wind diagram arrows: strongest direction (3D)",
  "--wind-stream-2": "Wind diagram arrows: second direction (3D)",
  "--wind-stream-3": "Wind diagram arrows: third direction (3D)",
  "--ground-wind-sheltered": "Ground wind ramp: sheltered (3D)",
  "--ground-wind-calm": "Ground wind ramp: calm (3D)",
  "--ground-wind-easing": "Ground wind ramp: easing (3D)",
  "--ground-wind-open": "Ground wind ramp: open ground (3D)",
  "--ground-wind-rising": "Ground wind ramp: rising (3D)",
  "--ground-wind-fast": "Ground wind ramp: fast (3D)",
  "--ground-wind-speeding": "Ground wind ramp: speeding up (3D)",
  "--wind-plan-speed-still": "Plan wind speed: 0 m/s",
  "--wind-plan-speed-calm": "Plan wind speed: 1 m/s",
  "--wind-plan-speed-breeze": "Plan wind speed: 2 m/s",
  "--wind-plan-speed-brisk": "Plan wind speed: 2.8 m/s",
  "--wind-plan-speed-strong": "Plan wind speed: 3.5 m/s",
  "--wind-plan-speed-fast": "Plan wind speed: top of the site scale and above",
  "--wind-plan-building": "Plan wind speed: building footprints",
  "--wind-plan-basemap": "Plan wind: base map around the site",
  "--wind-plan-road": "Plan wind: base-map roads",
  "--wind-plan-water": "Plan wind: water",
  "--wind-plan-green": "Plan wind: base-map green space",
  "--wind-band-0": "Wind console: 2–10 km/h swatch",
  "--wind-band-1": "Wind console: 10–20 km/h swatch",
  "--wind-band-2": "Wind console: 20–30 km/h swatch",
  "--wind-band-3": "Wind console: 30–40 km/h swatch",
  "--wind-band-4": "Wind console: 40+ km/h swatch",
  "--wind-rose-card-surface": "Wind rose hub (matches analysis card)",
  "--wind-rose-ring": "Wind rose outer ring",
  "--wind-rose-guide": "Wind rose frequency rings and % labels",
  "--wind-rose-n-label": "Wind rose north label",
  "--wind-rose-h-label": "Wind rose E/S/W labels",
  "--wind-calm-caption": "Wind rose calm caption under chart",
  "--wind-rose": "Wind rose overlay",
  "--view-visible": "View: visible now",
  "--walk-reach-0": "Walk: reached, first quarter of the walk",
  "--walk-reach-1": "Walk: reached, second quarter",
  "--walk-reach-2": "Walk: reached, third quarter",
  "--walk-reach-3": "Walk: reached, last quarter",
  "--walk-street": "Walk: streets reached",
  "--walk-junction-3": "Walk: 3-way junction",
  "--walk-junction-4": "Walk: 4+ way junction",
  "--walk-circle": "Walk: circle and site marker",
  "--walk-dial-track": "Walk: pedshed dial track",
  "--needs-food": "Needs: food",
  "--needs-health": "Needs: health",
  "--needs-school": "Needs: schools",
  "--needs-childcare": "Needs: childcare",
  "--needs-park": "Needs: parks and play",
  "--needs-transport": "Needs: public transport",
  "--needs-shops": "Needs: everyday shops",
  "--needs-band-0": "Needs: within 5 min",
  "--needs-band-1": "Needs: within 10 min",
  "--needs-band-2": "Needs: within 15 min",
  "--bike-path": "Bike: off-road path",
  "--bike-protected": "Bike: protected lane",
  "--bike-painted": "Bike: painted lane",
  "--bike-shared": "Bike: shared street",
  "--bike-gap": "Bike: break",
  "--bike-road-missing": "Bike: main road, no lane",
  "--gap-band-0": "Window gaps: walls under 9 m from the wall opposite (Victoria), or below the ADG separation (NSW)",
  "--gap-band-1": "Window gaps: 9–12 m",
  "--gap-band-2": "Window gaps: 12–18 m",
  "--gap-band-3": "Window gaps: 18–24 m",
  "--gap-band-4": "Window gaps: over 24 m, or meets the ADG guide",
  "--gap-open": "Window gaps: open walls",
  "--gap-pick": "Window gaps: picked wall and its labels",
  "--sky-band-0": "Sky angle: walls under 25° (good daylight likely)",
  "--sky-band-1": "Sky angle: 25–35°",
  "--sky-band-2": "Sky angle: 35–45°",
  "--sky-band-3": "Sky angle: over 45°",
  "--sky-open": "Sky angle: open sky",
  "--sky-window": "Sky angle: picked window and section line",
  "--sky-sight": "Sky angle: sight line to the worst obstruction",
  "--sky-rule": "Sky angle: 25° line",
  "--sky-section-ground": "Sky angle: section ground line",
  "--sky-section-own": "Sky angle: section, picked building",
  "--sky-section-building": "Sky angle: section, buildings opposite",
  "--sky-section-worst": "Sky angle: section, worst obstruction",
  "--vista-landmark": "Vistas: closed by a landmark",
  "--vista-building": "Vistas: closed by a building",
  "--vista-park": "Vistas: closed by a park",
  "--vista-leaves": "Vistas: leaves the cut",
  "--vista-highlight": "Vistas: highlighted terminator and labels",
  "--view-seen": "View: seen on walk",
  "--view-blocked": "View: not visible",
  "--view-path": "View: walk path",
  "--view-walker": "View: walker marker",
  "--section-knife-cut-edge": "Section Knife: cut edge",
  "--section-knife-handle-hover": "Section Knife: gizmo hover",
  "--section-knife-poche": "Section Knife: poché fill",
  "--section-knife-floor-line": "Section Knife: floor lines",
  "--section-knife-plane": "Section Knife: plane gizmo",
  "--arrow-ink": "Diagram arrows: ink",
  "--arrow-red": "Diagram arrows: red",
  "--arrow-blue": "Diagram arrows: blue",
  "--arrow-green": "Diagram arrows: green",
  "--arrow-amber": "Diagram arrows: amber",
  "--arrow-handle": "Diagram arrows: selected point handle",
  "--section-knife-elevation-fill": "Section Knife: section terrain fill",
  "--section-knife-elevation-sky": "Section Knife: section panel sky",
  "--section-knife-elevation-ground": "Section Knife: section panel ground poché",
  "--section-knife-elevation-beyond": "Section Knife: section panel beyond-cut buildings",
  "--section-knife-elevation-grid": "Section Knife: section panel grid",
  "--section-knife-marker-gold": "Section Knife: JT gold accent marker",
  "--section-knife-plan-marker-ink": "Section Knife: plan section mark ink",
  "--walk-ripple-accent": "Walk ripple: wave accent",
  "--walk-ripple-band-0": "Walk ripple: 0–5 min band",
  "--walk-ripple-band-1": "Walk ripple: 5–10 min band",
  "--walk-ripple-band-2": "Walk ripple: 10–15 min band",
  "--walk-ripple-label-bg": "Walk ripple: label background",
  "--walk-ripple-label-text": "Walk ripple: label text",
  "--axo-water": "Exploded axo water",
  "--axo-road": "Exploded axo roads",
  "--axo-green": "Exploded axo green",
  "--axo-building": "Exploded axo buildings",
  "--axo-guide": "Exploded axo guides",
  "--axo-guide-dash": "Exploded axo guide dash",
  "--axo-label": "Exploded axo labels",
  "--axo-plan-flood": "Exploded axo planning flood overlay",
  "--axo-plan-heritage": "Exploded axo heritage overlay",
  "--axo-plan-ddo": "Exploded axo DDO overlay",
  "--axo-plan-bmo": "Exploded axo BMO overlay",
  "--axo-hydro-area": "Exploded axo hydro water area",
  "--axo-hydro-course": "Exploded axo hydro watercourse",
  "--axo-rail-line": "Exploded axo rail line",
  "--axo-rail-station": "Exploded axo rail station",
  "--axo-pt-train": "Exploded axo train route",
  "--axo-pt-tram": "Exploded axo tram route",
  "--axo-pt-bus": "Exploded axo bus route",
  "--axo-contour": "Exploded axo contour",
  "--axo-cadastre": "Exploded axo cadastre (Vicmap parcel) boundary, orange",
  "--axo-terrain-mesh": "Exploded axo terrain (DTM) mesh grid",
  "--axo-base-outline": "Exploded axo base outline plate (frame edge and corner dots)",
  "--axo-plate-planning": "Exploded axo planning plate tint",
  "--axo-edge-planning": "Exploded axo planning plate edge",
  "--axo-plate-water": "Exploded axo floodplain plate tint",
  "--axo-edge-water": "Exploded axo floodplain plate edge",
  "--axo-plate-hydro": "Exploded axo hydro/waterways plate tint",
  "--axo-edge-hydro": "Exploded axo hydro/waterways plate edge",
  "--axo-plate-transport": "Exploded axo transport plate tint",
  "--axo-edge-transport": "Exploded axo transport plate edge",
  "--axo-plate-topography": "Exploded axo topography/contour plate tint",
  "--axo-edge-topography": "Exploded axo topography/contour plate edge",
  "--axo-plate-roads": "Exploded axo roads plate tint",
  "--axo-edge-roads": "Exploded axo roads plate edge",
  "--axo-plate-green": "Exploded axo green-space plate tint",
  "--axo-edge-green": "Exploded axo green-space plate edge",
  "--axo-plate-trees": "Exploded axo trees plate tint",
  "--axo-edge-trees": "Exploded axo trees plate edge",
  "--axo-plate-buildings": "Exploded axo buildings plate tint",
  "--axo-edge-buildings": "Exploded axo buildings plate edge",
  "--axo-plate-aerial": "Exploded axo satellite plate tint",
  "--axo-edge-aerial": "Exploded axo satellite plate edge",
  "--axo-plate-terrain": "Exploded axo terrain (DTM) plate tint",
  "--axo-edge-terrain": "Exploded axo terrain (DTM) plate edge",
  "--axo-plate-cadastre": "Exploded axo cadastre plate tint",
  "--axo-edge-cadastre": "Exploded axo cadastre plate edge",
  "--axo-plate-base": "Exploded axo base outline plate tint (unused under the aerial image)",
  "--axo-edge-base": "Exploded axo base outline plate edge",
  "--axo-building-roof": "Exploded axo building roof (massing)",
  "--axo-building-wall-light": "Exploded axo building wall, sunlit side",
  "--axo-building-wall-dark": "Exploded axo building wall, shaded side",
  "--axo-building-edge": "Exploded axo building edge stroke",
  "--axo-tree-canopy": "Exploded axo tree canopy (lit)",
  "--axo-tree-canopy-shade": "Exploded axo tree canopy (shaded side)",
  "--axo-tree-trunk": "Exploded axo tree trunk",
  "--nsw-road-corridor": "NSW road corridor",
  "--nsw-lot-line": "NSW lot line",
  "--nsw-easement": "NSW easement",
  "--nsw-centreline": "NSW road centreline",
  "--nsw-heritage": "NSW heritage",
  "--nsw-hob-label": "NSW height of building label",
  "--nsw-fsr-label": "NSW FSR label",
  "--nsw-zone-label": "NSW zone label",
  "--nsw-zone-r": "NSW zone: residential (R)",
  "--nsw-zone-mu": "NSW zone: mixed use / business (MU, B)",
  "--nsw-zone-e": "NSW zone: employment (E)",
  "--nsw-zone-in": "NSW zone: industrial (IN)",
  "--nsw-zone-sp": "NSW zone: special purpose (SP)",
  "--nsw-zone-re": "NSW zone: recreation (RE)",
  "--nsw-zone-c": "NSW zone: conservation (C)",
  "--nsw-zone-w": "NSW zone: waterway (W)",
  "--nsw-zone-ru": "NSW zone: rural (RU)",
  "--nsw-zone-other": "NSW zone: other",
};

const parsed = resolveSheet(parseCustomProperties(coloursCss));

function fallbackTable(): Record<ColourKey, string> {
  const table = {} as Record<ColourKey, string>;
  for (const key of COLOUR_KEYS) {
    const value = normalizeHex(parsed[key] ?? "");
    if (!value || value.length !== 7) throw new Error(`colours.css is missing a hex value for ${key}`);
    table[key] = value;
  }
  return table;
}

export const COLOUR_FALLBACK: Record<ColourKey, string> = fallbackTable();

const KNOWN = new Set<string>(COLOUR_KEYS);

export function isColourKey(name: string): name is ColourKey {
  return KNOWN.has(name);
}

export function getColour(name: ColourKey): string {
  if (typeof document !== "undefined") {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const parsedColor = cssColorToHex(raw);
    if (parsedColor) return parsedColor.length === 9 ? parsedColor.slice(0, 7) : parsedColor;
  }
  return COLOUR_FALLBACK[name];
}

export function colourRgb(name: ColourKey): { r: number; g: number; b: number } {
  const hex = getColour(name);
  const value = Number.parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

export const COLOURS_KEY = "citycut.colours";

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function readStoredColours(storage: StorageLike): Partial<Record<ColourKey, string>> {
  try {
    const raw = storage.getItem(COLOURS_KEY);
    if (!raw) return {};
    const parsedStore = JSON.parse(raw) as unknown;
    if (!parsedStore || typeof parsedStore !== "object" || Array.isArray(parsedStore)) return {};
    const out: Partial<Record<ColourKey, string>> = {};
    for (const [key, value] of Object.entries(parsedStore)) {
      if (!isColourKey(key) || typeof value !== "string") continue;
      const hex = cssColorToHex(value);
      if (hex) out[key] = hex.length === 9 ? hex.slice(0, 7) : hex;
    }
    return out;
  } catch {
    return {};
  }
}

export function writeStoredColours(storage: StorageLike, overrides: Partial<Record<ColourKey, string>>): void {
  const clean: Partial<Record<ColourKey, string>> = {};
  for (const key of COLOUR_KEYS) {
    const hex = overrides[key];
    if (!hex) continue;
    if (hex.toUpperCase() === COLOUR_FALLBACK[key]) continue;
    clean[key] = hex.toUpperCase();
  }
  if (Object.keys(clean).length === 0) storage.removeItem(COLOURS_KEY);
  else storage.setItem(COLOURS_KEY, JSON.stringify(clean));
}

const listeners = new Set<() => void>();
let revision = 0;

export function colourRevision(): number {
  return revision;
}

export function subscribeColours(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(): void {
  revision += 1;
  for (const listener of listeners) listener();
}

export function applyColourOverrides(overrides: Partial<Record<ColourKey, string>>, root?: HTMLElement): void {
  const element = root ?? (typeof document === "undefined" ? null : document.documentElement);
  if (!element) return;
  for (const key of COLOUR_KEYS) {
    const value = overrides[key];
    if (value) element.style.setProperty(key, value);
  }
}

export function clearColourOverrides(root?: HTMLElement): void {
  const element = root ?? (typeof document === "undefined" ? null : document.documentElement);
  if (!element) return;
  for (const key of COLOUR_KEYS) element.style.removeProperty(key);
}

export function hydrateStoredColours(storage?: StorageLike): Partial<Record<ColourKey, string>> {
  if (typeof document === "undefined") return {};
  let stored: Partial<Record<ColourKey, string>> = {};
  try {
    stored = readStoredColours(storage ?? window.localStorage);
  } catch {
    stored = {};
  }
  applyColourOverrides(stored);
  return stored;
}

export function commitColour(name: ColourKey, value: string, storage?: StorageLike): string | null {
  const hex = cssColorToHex(value);
  if (!hex) return null;
  const next = hex.length === 9 ? hex.slice(0, 7) : hex;
  const area = storage ?? (typeof window === "undefined" ? null : window.localStorage);
  const current = area ? readStoredColours(area) : {};
  if (next === COLOUR_FALLBACK[name]) delete current[name];
  else current[name] = next;
  if (area) {
    try {
      writeStoredColours(area, current);
    } catch {
    }
  }
  if (typeof document !== "undefined") {
    if (next === COLOUR_FALLBACK[name]) document.documentElement.style.removeProperty(name);
    else document.documentElement.style.setProperty(name, next);
  }
  notify();
  return next;
}

export function resetStoredColours(storage?: StorageLike, afterClear?: () => void): void {
  const area = storage ?? (typeof window === "undefined" ? null : window.localStorage);
  try {
    area?.removeItem(COLOURS_KEY);
  } catch {
  }
  clearColourOverrides();
  afterClear?.();
  notify();
}

export function colourCssText(current: Partial<Record<ColourKey, string>> = {}): string {
  const lines: string[] = [];
  for (const key of COLOUR_KEYS) {
    const value = (current[key] ?? getColour(key)).toUpperCase();
    if (value !== COLOUR_FALLBACK[key]) lines.push(`${key}: ${value};`);
  }
  if (lines.length === 0) return "/* No colour changes to paste. */\n";
  return `/* Paste into src/colours.css */\n${lines.join("\n")}\n`;
}
