import { fromLocal, openRing } from "./geo";
import { closeRing, ringAreaM2 } from "./masterPlan";
import { pointInPolygon } from "./useCascade";
import { fetchSiteParcelAtPoint, type ParcelFetch } from "./vicmapSiteParcel";
import type { CityModel, Pt } from "../types";

export const NSW_LOTS_ATTRIBUTION = "NSW cadastre lots © Spatial Services NSW.";

export type PickedLot = { ring: Pt[] } | { ring: null; note: string };

export async function lotAtPoint(
  model: Pick<CityModel, "center" | "sideM" | "nsw">,
  at: Pt,
  options?: { fetchImpl?: ParcelFetch; signal?: AbortSignal },
): Promise<PickedLot> {
  const lots = model.nsw?.lots ?? [];
  if (lots.length > 0) {
    const hit = lots.find((lot) => pointInPolygon(at, lot.outer, lot.holes));
    if (hit) return { ring: closeRing(hit.outer) };
  }
  const point = fromLocal(at, model.center);
  const parcel = await fetchSiteParcelAtPoint(point, model.center, model.sideM / 2, options);
  if (!parcel) {
    return {
      ring: null,
      note: lots.length > 0 ? "No NSW lot at that spot." : "No property parcel found at that spot. Lots come from Vicmap in Victoria and the cadastre in NSW.",
    };
  }
  const containing = parcel.polygons.find((poly) => pointInPolygon(at, poly.outer, poly.holes));
  const best =
    containing ?? parcel.polygons.reduce((a, b) => (ringAreaM2(openRing(b.outer)) > ringAreaM2(openRing(a.outer)) ? b : a));
  return { ring: closeRing(best.outer) };
}
