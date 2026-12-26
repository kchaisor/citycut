import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { PMTiles } from "pmtiles";
import { BIKE_TYPES, type BikeSeg, type BikeType } from "./bikeLinks";
import { EnrichmentPmtilesSource } from "./enrichmentPmtilesSource";
import { polylineLength } from "./geo";
import { throwIfAborted } from "./http";
import { overtureTransportationUrl, resolveOvertureRelease } from "./overtureRelease";
import { clipBoundsForTile, lineFromGeoJson, tileLocalRect, tileRange } from "./overtureTiles";
import { clipPolylineSiteFrame, type FrameGroundSize, type SiteFrameShape } from "./siteFrame";
import type { LonLat, Pt } from "../types";

const PREBAKED_BASE = import.meta.env.VITE_PREBAKED_TILES_BASE ?? import.meta.env.BASE_URL;
export const BIKE_PMTILES_URL = `${PREBAKED_BASE}bike-network.pmtiles`;
export const BIKE_ZOOM = 14;

export const BIKE_CREDITS = {
  vic: "Bike lanes: Bicycle Infrastructure Network, Department of Transport and Planning (built from OpenStreetMap, ODbL)",
  nsw: "Bike lanes: Existing Bicycle Network © Transport for NSW, CC BY 4.0",
  overture: "Bike paths: Overture transportation (OpenStreetMap, ODbL)",
} as const;

export type BikeFrame = {
  bounds: { south: number; west: number; north: number; east: number };
  origin: LonLat;
  sideM: number;
  shape: SiteFrameShape;
  size: FrameGroundSize;
};

export type BikeData = {
  segs: BikeSeg[];
  onRoadData: boolean;
  credits: string[];
  note: string | null;
};

type Visit = (vt: VectorTile, z: number, x: number, y: number) => void;

async function readTiles(url: string, frame: BikeFrame, signal: AbortSignal | undefined, visit: Visit): Promise<void> {
  const pmtiles = new PMTiles(new EnrichmentPmtilesSource(url));
  for (const { z, x, y } of tileRange(frame.bounds, BIKE_ZOOM)) {
    throwIfAborted(signal);
    const tile = await pmtiles.getZxy(z, x, y, signal);
    if (tile?.data) visit(new VectorTile(new PbfReader(tile.data)), z, x, y);
  }
}

function linesOf(geometry: { type: string }): number[][][] {
  const coords = (geometry as { coordinates?: unknown }).coordinates;
  if (geometry.type === "LineString") return [coords as number[][]];
  if (geometry.type === "MultiLineString") return coords as number[][][];
  return [];
}

function pushClipped(out: BikeSeg[], frame: BikeFrame, type: BikeType, name: string, coords: number[][], z: number, x: number, y: number) {
  const tileRect = clipBoundsForTile(frame.sideM / 2, tileLocalRect(z, x, y, frame.origin));
  for (const piece of lineFromGeoJson(coords, frame.origin, frame.sideM / 2, tileRect)) {
    for (const line of clipPolylineSiteFrame(piece, frame.sideM, frame.shape, frame.size)) {
      if (polylineLength(line) >= 1) out.push({ type, line: line as Pt[], name });
    }
  }
}

export async function loadStateBikeSegs(frame: BikeFrame, signal?: AbortSignal): Promise<{ segs: BikeSeg[]; sources: Set<string> }> {
  const segs: BikeSeg[] = [];
  const sources = new Set<string>();
  await readTiles(BIKE_PMTILES_URL, frame, signal, (vt, z, x, y) => {
    const layer = vt.layers.bike;
    for (let i = 0; layer && i < layer.length; i++) {
      const feature = layer.feature(i);
      const props = feature.properties as Record<string, unknown>;
      const type = String(props.type ?? "") as BikeType;
      if (!BIKE_TYPES.includes(type)) continue;
      const name = typeof props.name === "string" ? props.name : "";
      const before = segs.length;
      for (const coords of linesOf(feature.toGeoJSON(x, y, z).geometry)) pushClipped(segs, frame, type, name, coords, z, x, y);
      if (segs.length > before && typeof props.source === "string") sources.add(props.source);
    }
  });
  return { segs, sources };
}

function designatedForBikes(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  try {
    const rules = JSON.parse(raw) as { access_type?: string; when?: { mode?: string[] } }[];
    return rules.some((rule) => rule.access_type === "designated" && rule.when?.mode?.includes("bicycle"));
  } catch {
    return false;
  }
}

export async function loadOvertureBikeSegs(frame: BikeFrame, signal?: AbortSignal): Promise<BikeSeg[]> {
  const release = await resolveOvertureRelease(signal);
  const segs: BikeSeg[] = [];
  await readTiles(overtureTransportationUrl(release), frame, signal, (vt, z, x, y) => {
    const layer = vt.layers.segment;
    for (let i = 0; layer && i < layer.length; i++) {
      const feature = layer.feature(i);
      const props = feature.properties as Record<string, unknown>;
      const cls = String(props.class ?? "");
      const bike = cls === "cycleway" || ((cls === "footway" || cls === "path") && designatedForBikes(props.access_restrictions));
      if (!bike) continue;
      const name = typeof props["@name"] === "string" ? (props["@name"] as string) : "";
      for (const coords of linesOf(feature.toGeoJSON(x, y, z).geometry)) pushClipped(segs, frame, "path", name, coords, z, x, y);
    }
  });
  return segs;
}

export async function loadBikeData(frame: BikeFrame, signal?: AbortSignal): Promise<BikeData> {
  const state = await loadStateBikeSegs(frame, signal).catch((error: unknown) => {
    if (signal?.aborted) throw error;
    return null;
  });
  if (state && state.segs.length > 0) {
    return {
      segs: state.segs,
      onRoadData: true,
      credits: [...state.sources].map((s) => (s === "nsw" ? BIKE_CREDITS.nsw : BIKE_CREDITS.vic)),
      note: null,
    };
  }
  const segs = await loadOvertureBikeSegs(frame, signal);
  return {
    segs,
    onRoadData: false,
    credits: [BIKE_CREDITS.overture],
    note: state
      ? "Off-road paths only. On-road lanes aren't published here."
      : "Off-road paths only. The state bike lane file didn't load on this build.",
  };
}
