import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { PMTiles } from "pmtiles";
import { queryArcgisLayer, type ArcgisLayerSpec, type ArcgisResult, type GeoJsonFeature, type LonLatBox } from "./arcgisQuery";
import { EnrichmentPmtilesSource } from "./enrichmentPmtilesSource";
import { fromLocal, signedArea, squareBBox, toLocal } from "./geo";
import { throwIfAborted } from "./http";
import {
  NEEDS_SEARCH_M,
  overtureParkNeed,
  overturePlaceNeed,
  overturePropsFromTile,
  overtureStopNeed,
  vicmapFoiNeed,
  vicmapRailNeed,
  type NeedId,
  type NeedPlace,
} from "./needs";
import { OVERTURE_BASE_ZOOM } from "./overtureBase";
import { overtureBaseUrl, resolveOvertureRelease } from "./overtureRelease";
import { tileRange } from "./overtureTiles";
import { fetchOvertureTransportationForCut } from "./overtureTransportation";
import { NSW_SCP, NSW_SPATIAL_ATTRIBUTION } from "./sources/nsw";
import type { LonLat, ModelRegion, Pt, RoadFeat } from "../types";

export const OVERTURE_PLACES_ZOOM = 14;
export const NEEDS_LOAD_MARGIN_M = 100;
const PARK_EDGE_POINTS = 32;

const VICMAP_FOI =
  "https://services-ap1.arcgis.com/P744lA0wf4LlBZ84/ArcGIS/rest/services/Vicmap_Features_of_Interest/FeatureServer/1";
const VICMAP_RAIL =
  "https://services-ap1.arcgis.com/P744lA0wf4LlBZ84/ArcGIS/rest/services/Vicmap_Transport/FeatureServer/2";

export const NEEDS_CREDITS = {
  overturePlaces: "Places: Overture Maps Foundation (CDLA Permissive 2.0)",
  overtureBase: "Parks and stops: Overture Maps Foundation (OpenStreetMap, ODbL)",
  vicmap: "Schools, hospitals, childcare and stations: Vicmap Features of Interest and Vicmap Transport © State of Victoria (DTP), CC BY 4.0",
  nsw: `Schools, hospitals and stations: NSW Features of Interest ${NSW_SPATIAL_ATTRIBUTION}, CC BY 4.0`,
  streets: "Streets and paths: Overture transportation (OpenStreetMap)",
} as const;

export function overturePlacesUrl(release: string): string {
  return `https://tiles.overturemaps.org/${release}/places.pmtiles`;
}

const RETRY = { attempts: 2, backoffMs: [1500], attemptTimeoutMs: 15_000 };

const arcgis = (id: string, label: string, url: string, outFields: string[], where?: string): ArcgisLayerSpec => ({
  id,
  label,
  url,
  outFields,
  format: "esrijson",
  pageSize: 1000,
  maxPages: 5,
  retry: RETRY,
  ...(where ? { where } : {}),
});

export const NEEDS_LAYERS = {
  vicFoi: arcgis(
    "vic-foi",
    "Vicmap Features of Interest",
    VICMAP_FOI,
    ["feature_type", "feature_subtype", "name"],
    "feature_type IN ('education centre','hospital','care facility')",
  ),
  vicRail: arcgis(
    "vic-rail",
    "Vicmap Transport stations",
    VICMAP_RAIL,
    ["feature_type_code", "name"],
    "feature_type_code IN ('rail_station','tram station')",
  ),
  nswSchools: [0, 1, 2].map((layer) =>
    arcgis(`nsw-school-${layer}`, "NSW schools", `${NSW_SCP}/NSW_FOI_Education_Facilities/MapServer/${layer}`, ["generalname"]),
  ),
  nswHospitals: arcgis("nsw-hospital", "NSW hospitals", `${NSW_SCP}/NSW_FOI_Health_Facilities/MapServer/1`, ["generalname"]),
  nswStations: [1, 2].map((layer) =>
    arcgis(`nsw-station-${layer}`, "NSW stations", `${NSW_SCP}/NSW_FOI_Transport_Facilities/MapServer/${layer}`, ["generalname"]),
  ),
};

export type NeedsData = {
  roads: RoadFeat[];
  places: NeedPlace[];
  unavailable: Partial<Record<NeedId, string>>;
  notes: Partial<Record<NeedId, string>>;
  credits: string[];
};

function titleCase(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

function pointOf(feature: GeoJsonFeature, origin: LonLat): Pt | null {
  const g = feature.geometry;
  if (!g || g.type !== "Point") return null;
  const [lon, lat] = g.coordinates;
  if (typeof lon !== "number" || typeof lat !== "number") return null;
  return toLocal(lat, lon, origin);
}

function propText(props: Record<string, unknown>, key: string): string {
  const value = props[key];
  return typeof value === "string" ? value : "";
}

function placeName(props: Record<string, unknown>): string {
  return propText(props, "@name") || propText(props, "name");
}

function sampleEdge(ring: Pt[]): Pt[] {
  if (ring.length <= PARK_EDGE_POINTS) return ring;
  const step = ring.length / PARK_EDGE_POINTS;
  return Array.from({ length: PARK_EDGE_POINTS }, (_, i) => ring[Math.floor(i * step)]!);
}

function centroid(ring: Pt[]): Pt {
  let x = 0;
  let y = 0;
  for (const p of ring) {
    x += p[0];
    y += p[1];
  }
  return [x / ring.length, y / ring.length];
}

async function readTiles(
  url: string,
  bounds: LonLatBox & { south: number },
  zoom: number,
  signal: AbortSignal | undefined,
  visit: (vt: VectorTile, z: number, x: number, y: number) => void,
): Promise<void> {
  const pmtiles = new PMTiles(new EnrichmentPmtilesSource(url));
  for (const { z, x, y } of tileRange(bounds, zoom)) {
    throwIfAborted(signal);
    const tile = await pmtiles.getZxy(z, x, y, signal);
    if (tile?.data) visit(new VectorTile(new PbfReader(tile.data)), z, x, y);
  }
}

export async function loadOverturePlaces(
  release: string,
  bounds: LonLatBox,
  origin: LonLat,
  extras: { schools: boolean; hospitals: boolean },
  signal?: AbortSignal,
): Promise<NeedPlace[]> {
  const out: NeedPlace[] = [];
  const seen = new Set<string>();
  await readTiles(overturePlacesUrl(release), bounds, OVERTURE_PLACES_ZOOM, signal, (vt, z, x, y) => {
    const layer = vt.layers.place;
    if (!layer) return;
    for (let i = 0; i < layer.length; i++) {
      const feature = layer.feature(i);
      const raw = feature.properties as Record<string, unknown>;
      const need = overturePlaceNeed(overturePropsFromTile(raw), extras);
      if (!need) continue;
      const id = String(raw.id ?? "");
      if (id && seen.has(id)) continue;
      seen.add(id);
      const geo = feature.toGeoJSON(x, y, z);
      if (geo.geometry.type !== "Point") continue;
      const [lon, lat] = geo.geometry.coordinates as number[];
      out.push({ need, name: placeName(raw) || "Unnamed", at: toLocal(lat!, lon!, origin), source: "Overture" });
    }
  });
  return out;
}

export async function loadOvertureBase(
  release: string,
  bounds: LonLatBox,
  origin: LonLat,
  signal?: AbortSignal,
): Promise<NeedPlace[]> {
  const out: NeedPlace[] = [];
  const seen = new Set<string>();
  await readTiles(overtureBaseUrl(release), bounds, OVERTURE_BASE_ZOOM, signal, (vt, z, x, y) => {
    const stops = vt.layers.infrastructure;
    for (let i = 0; stops && i < stops.length; i++) {
      const feature = stops.feature(i);
      const raw = feature.properties as Record<string, unknown>;
      if (!overtureStopNeed(propText(raw, "subtype"), propText(raw, "class"))) continue;
      const id = String(raw.id ?? "");
      if (id && seen.has(id)) continue;
      seen.add(id);
      const geo = feature.toGeoJSON(x, y, z);
      if (geo.geometry.type !== "Point") continue;
      const [lon, lat] = geo.geometry.coordinates as number[];
      out.push({ need: "transport", name: placeName(raw) || "Stop", at: toLocal(lat!, lon!, origin), source: "Overture" });
    }
    const land = vt.layers.land_use;
    for (let i = 0; land && i < land.length; i++) {
      const feature = land.feature(i);
      const raw = feature.properties as Record<string, unknown>;
      const subtype = propText(raw, "subtype");
      if (subtype !== "park" && subtype !== "recreation") continue;
      const geo = feature.toGeoJSON(x, y, z);
      const polys =
        geo.geometry.type === "Polygon"
          ? [geo.geometry.coordinates]
          : geo.geometry.type === "MultiPolygon"
            ? geo.geometry.coordinates
            : [];
      for (const poly of polys) {
        const ring = (poly[0] as number[][] | undefined)?.map(([lon, lat]) => toLocal(lat!, lon!, origin)) ?? [];
        if (ring.length < 4) continue;
        if (!overtureParkNeed(subtype, propText(raw, "class"), Math.abs(signedArea(ring)))) continue;
        const key = `${String(raw.id ?? "")}:${Math.round(ring[0]![0])}:${Math.round(ring[0]![1])}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ need: "park", name: placeName(raw) || "Park", at: centroid(ring), edge: sampleEdge(ring), source: "Overture" });
      }
    }
  });
  return out;
}

function fromArcgis(
  result: ArcgisResult,
  origin: LonLat,
  pick: (props: Record<string, unknown>) => NeedId | null,
  nameOf: (props: Record<string, unknown>) => string,
  source: string,
): NeedPlace[] {
  const out: NeedPlace[] = [];
  for (const feature of result.features) {
    const need = pick(feature.properties);
    const at = pointOf(feature, origin);
    if (!need || !at) continue;
    out.push({ need, name: titleCase(nameOf(feature.properties)) || "Unnamed", at, source });
  }
  return out;
}

function vicStationName(props: Record<string, unknown>): string {
  const name = propText(props, "name");
  if (name) return name;
  return propText(props, "feature_type_code") === "rail_station" ? "Railway station" : "Tram stop";
}

type StateLoad = { places: NeedPlace[]; schools: boolean; hospitals: boolean; childcare: boolean; stations: boolean; credit: string | null };

async function loadVictoria(bounds: LonLatBox, origin: LonLat, signal?: AbortSignal): Promise<StateLoad> {
  const [foi, rail] = await Promise.all([
    queryArcgisLayer(NEEDS_LAYERS.vicFoi, bounds, { signal }),
    queryArcgisLayer(NEEDS_LAYERS.vicRail, bounds, { signal }),
  ]);
  const foiOk = foi.status === "ok";
  const railOk = rail.status === "ok";
  const places = [
    ...(foiOk
      ? fromArcgis(foi, origin, (p) => vicmapFoiNeed(propText(p, "feature_type"), propText(p, "feature_subtype")), (p) => propText(p, "name"), "Vicmap")
      : []),
    ...(railOk ? fromArcgis(rail, origin, (p) => vicmapRailNeed(propText(p, "feature_type_code")), vicStationName, "Vicmap") : []),
  ];
  return {
    places,
    schools: foiOk,
    hospitals: foiOk,
    childcare: foiOk,
    stations: railOk,
    credit: foiOk || railOk ? NEEDS_CREDITS.vicmap : null,
  };
}

async function loadNsw(bounds: LonLatBox, origin: LonLat, signal?: AbortSignal): Promise<StateLoad> {
  const [schools, hospitals, stations] = await Promise.all([
    Promise.all(NEEDS_LAYERS.nswSchools.map((spec) => queryArcgisLayer(spec, bounds, { signal }))),
    queryArcgisLayer(NEEDS_LAYERS.nswHospitals, bounds, { signal }),
    Promise.all(NEEDS_LAYERS.nswStations.map((spec) => queryArcgisLayer(spec, bounds, { signal }))),
  ]);
  const allOk = (results: ArcgisResult[]) => results.every((r) => r.status === "ok");
  const take = (results: ArcgisResult[], need: NeedId) =>
    allOk(results) ? results.flatMap((r) => fromArcgis(r, origin, () => need, (p) => propText(p, "generalname"), "NSW Spatial Services")) : [];
  const ok = { schools: allOk(schools), hospitals: hospitals.status === "ok", stations: allOk(stations) };
  return {
    places: [...take(schools, "school"), ...take([hospitals], "health"), ...take(stations, "transport")],
    ...ok,
    childcare: false,
    credit: ok.schools || ok.hospitals || ok.stations ? NEEDS_CREDITS.nsw : null,
  };
}

const NO_STATE: StateLoad = { places: [], schools: false, hospitals: false, childcare: false, stations: false, credit: null };

function settled<T>(result: PromiseSettledResult<T>, signal?: AbortSignal): T | null {
  if (result.status === "fulfilled") return result.value;
  if (signal?.aborted) throw result.reason;
  return null;
}

export function needsLoadSideM(at: Pt): number {
  return 2 * (Math.max(Math.abs(at[0]), Math.abs(at[1])) + NEEDS_SEARCH_M + NEEDS_LOAD_MARGIN_M);
}

export async function loadNeedsData(
  origin: LonLat,
  region: ModelRegion | null | undefined,
  at: Pt,
  signal?: AbortSignal,
): Promise<NeedsData> {
  const siteLonLat = fromLocal(at, origin);
  const searchSide = 2 * (NEEDS_SEARCH_M + NEEDS_LOAD_MARGIN_M);
  const bounds = squareBBox(siteLonLat, searchSide);
  const roadSide = needsLoadSideM(at);
  const release = await resolveOvertureRelease(signal);
  const state = region === "vic" ? loadVictoria(bounds, origin, signal) : region === "nsw" ? loadNsw(bounds, origin, signal) : Promise.resolve(NO_STATE);
  const stateResult = await Promise.allSettled([state]);
  const st = settled(stateResult[0]!, signal) ?? NO_STATE;
  const [roadsR, placesR, baseR] = await Promise.allSettled([
    fetchOvertureTransportationForCut(bounds, origin, roadSide, signal, "square"),
    loadOverturePlaces(release, bounds, origin, { schools: !st.schools, hospitals: !st.hospitals }, signal),
    loadOvertureBase(release, bounds, origin, signal),
  ]);
  const roads = settled(roadsR, signal);
  if (!roads) throw new Error("The streets and paths around the site didn't load.");
  const places = settled(placesR, signal);
  const base = settled(baseR, signal);
  const unavailable: Partial<Record<NeedId, string>> = {};
  const notes: Partial<Record<NeedId, string>> = {};
  const missing = "Source didn't answer";
  if (!places) {
    unavailable.food = missing;
    unavailable.shops = missing;
    if (!st.childcare) unavailable.childcare = missing;
    if (!st.schools) unavailable.school = missing;
  } else if (!st.schools) {
    notes.school = region ? "From Overture, may be incomplete" : "From Overture only, may be incomplete";
  }
  if (!base) {
    unavailable.park = missing;
    if (!st.stations) unavailable.transport = missing;
  }
  if (!places && !st.hospitals) unavailable.health = missing;
  const credits = [
    NEEDS_CREDITS.streets,
    ...(places ? [NEEDS_CREDITS.overturePlaces] : []),
    ...(base ? [NEEDS_CREDITS.overtureBase] : []),
    ...(st.credit ? [st.credit] : []),
  ];
  return {
    roads: roads.roads,
    places: [...st.places, ...(places ?? []), ...(base ?? [])],
    unavailable,
    notes,
    credits,
  };
}
