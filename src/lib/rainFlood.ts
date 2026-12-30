import { queryArcgisLayer } from "./arcgisQuery";
import { fetchPlanningOverlays } from "./explodedAxoOverlayFetch";
import { squareBBox } from "./geo";
import { siteFrameFromModel } from "./modelFrame";
import { clipPolygonWithHoles } from "./siteFrame";
import { NSW_FLOOD_PLANNING, NSW_PLANNING_ATTRIBUTION } from "./sources/nsw";
import { pointInRing } from "./useCascade";
import { polygonsFromGeometry, type VicmapPolygon } from "./vicmapWfs";
import type { CityModel, Pt } from "../types";

export type FloodOverlay =
  | { ok: true; polygons: VicmapPolygon[]; label: string; attribution: string }
  | { ok: false; label: string };

const VIC_LABEL = "Victorian flood overlays (SBO, LSIO, FO)";
const VIC_ATTRIBUTION = "Vicmap Planning © State of Victoria (DTP), CC BY 4.0";
const NSW_LABEL = "NSW flood planning area";

export async function fetchFloodOverlay(model: CityModel, signal?: AbortSignal): Promise<FloodOverlay> {
  if (model.region === "nsw") {
    const result = await queryArcgisLayer(NSW_FLOOD_PLANNING, squareBBox(model.center, model.sideM), { signal });
    if (result.status === "failed") return { ok: false, label: NSW_LABEL };
    const polygons: VicmapPolygon[] = [];
    for (const feature of result.features) {
      for (const poly of polygonsFromGeometry(feature.geometry, model.center)) {
        const rings = clipPolygonWithHoles(siteFrameFromModel(model), poly.outer, poly.holes);
        if (rings) polygons.push({ outer: rings[0]!, holes: rings.slice(1) });
      }
    }
    return { ok: true, polygons, label: NSW_LABEL, attribution: NSW_PLANNING_ATTRIBUTION };
  }
  const result = await fetchPlanningOverlays(model, signal);
  if (!result.ok) return { ok: false, label: VIC_LABEL };
  const polygons = result.data.filter((poly) => poly.kind === "flood").map(({ outer, holes }) => ({ outer, holes }));
  return { ok: true, polygons, label: VIC_LABEL, attribution: VIC_ATTRIBUTION };
}

function inPolygon(point: Pt, poly: VicmapPolygon): boolean {
  return pointInRing(point, poly.outer) && !poly.holes.some((hole) => pointInRing(point, hole));
}

export function siteInFlood(ring: readonly Pt[], polygons: readonly VicmapPolygon[]): boolean {
  return polygons.some(
    (poly) => ring.some((point) => inPolygon(point, poly)) || poly.outer.some((point) => pointInRing(point, ring as Pt[])),
  );
}
