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
  "--through-shade",
  "--through-0",
  "--through-1",
  "--through-2",
  "--through-3",
  "--through-edge",
  "--protect-cone",
  "--protect-edge",
  "--protect-landmark",
  "--protect-front",
  "--protect-behind",
  "--rain-flow-0",
  "--rain-flow-1",
  "--rain-flow-2",
  "--rain-flow-3",
  "--rain-pool-0",
  "--rain-pool-1",
  "--rain-pool-2",
  "--rain-pool-3",
  "--rain-catchment",
  "--rain-site",
  "--rain-flood",
  "--rain-wet",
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
  "--open-band-0",
  "--open-band-1",
  "--open-band-2",
  "--open-band-3",
  "--open-band-4",
  "--open-spot",
  "--sky-band-0",
  "--sky-band-1",
  "--sky-band-2",
  "--sky-band-3",
  "--sky-open",
  "--sky-window",
  "--facade-sun-floor-line",
  "--facade-sun-3h",
  "--facade-sun-2h",
  "--facade-sun-under",
  "--facade-sun-roof",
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
  "--arrow-ink-halo",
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
