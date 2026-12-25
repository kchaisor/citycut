import { fromLocal, openRing, toLocal } from "./geo";
import type { KeyValueStore } from "./heightOverrides";
import {
  BLOCK_TYPES,
  DEFAULT_BLOCK_SETTINGS,
  centroidOf,
  closeRing,
  type AutoLayout,
  type BlockSettings,
  type MasterPlanParcel,
  type ParcelPlan,
} from "./masterPlan";
import { pointInPolygon } from "./useCascade";
import { planParcel, type SiteContext } from "./masterPlanAuto";
import type { AreaFeat, BuildingFeat, LonLat, Pt } from "../types";

export const MASTER_PLAN_STORAGE_KEY = "citycut.masterPlan";
export const MASTER_PLAN_VERSION = 1 as const;

export type StoredParcel = {
  id: string;
  lonLat: [number, number][];
  source: MasterPlanParcel["source"];
  settings: BlockSettings;
};

export type MasterPlanStore = { v: typeof MASTER_PLAN_VERSION; parcels: StoredParcel[] };

export function emptyMasterPlanStore(): MasterPlanStore {
  return { v: MASTER_PLAN_VERSION, parcels: [] };
}

function validLayout(raw: unknown): AutoLayout | null {
  if (!raw || typeof raw !== "object") return null;
  const l = raw as Partial<AutoLayout>;
  const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  if (!finite(l.depthM) || !finite(l.gapM)) return null;
  return {
    axisDeg: finite(l.axisDeg) ? l.axisDeg : null,
    depthM: l.depthM,
    gapM: l.gapM,
    towerWidthM: finite(l.towerWidthM) ? l.towerWidthM : null,
    towersSouth: Boolean(l.towersSouth),
    northStep: Boolean(l.northStep),
    streetFront: Boolean(l.streetFront),
    neighbourCap: Boolean(l.neighbourCap),
  };
}

function validSettings(raw: unknown): BlockSettings | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<BlockSettings>;
  if (!s.type || !BLOCK_TYPES.includes(s.type)) return null;
  const base = DEFAULT_BLOCK_SETTINGS[s.type];
  const num = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
  return {
    type: s.type,
    storeys: num(s.storeys, base.storeys),
    storeyHeightM: num(s.storeyHeightM, base.storeyHeightM),
    setbackM: num(s.setbackM, base.setbackM),
    depthM: num(s.depthM, base.depthM),
    gapM: num(s.gapM, base.gapM),
    lotWidthM: num(s.lotWidthM, base.lotWidthM),
    podiumStoreys: num(s.podiumStoreys, base.podiumStoreys),
    auto: typeof s.auto === "boolean" ? s.auto : false,
    layout: validLayout(s.layout),
  };
}

export function parseMasterPlanStore(raw: string | null): MasterPlanStore {
  if (!raw) return emptyMasterPlanStore();
  try {
    const data = JSON.parse(raw) as Partial<MasterPlanStore>;
    if (data.v !== MASTER_PLAN_VERSION || !Array.isArray(data.parcels)) return emptyMasterPlanStore();
    const parcels: StoredParcel[] = [];
    for (const item of data.parcels) {
      if (!item || typeof item.id !== "string" || !Array.isArray(item.lonLat)) continue;
      const ring = item.lonLat.filter(
        (p): p is [number, number] => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]),
      );
      const settings = validSettings(item.settings);
      if (ring.length < 3 || !settings) continue;
      parcels.push({ id: item.id, lonLat: ring, source: item.source === "site" || item.source === "lot" ? item.source : "drawn", settings });
    }
    return { v: MASTER_PLAN_VERSION, parcels };
  } catch {
    return emptyMasterPlanStore();
  }
}

export function readMasterPlanStore(storage: KeyValueStore): MasterPlanStore {
  try {
    return parseMasterPlanStore(storage.getItem(MASTER_PLAN_STORAGE_KEY));
  } catch {
    return emptyMasterPlanStore();
  }
}

export function writeMasterPlanStore(storage: KeyValueStore, store: MasterPlanStore): void {
  try {
    storage.setItem(MASTER_PLAN_STORAGE_KEY, JSON.stringify(store));
  } catch {
  }
}

export function storedParcelFromLocal(parcel: MasterPlanParcel, origin: LonLat): StoredParcel {
  return {
    id: parcel.id,
    lonLat: openRing(parcel.ring).map((p) => {
      const ll = fromLocal(p, origin);
      return [ll.lon, ll.lat];
    }),
    source: parcel.source,
    settings: parcel.settings,
  };
}

export function parcelsInCut(store: MasterPlanStore, origin: LonLat, sideM: number): MasterPlanParcel[] {
  const half = sideM / 2;
  const out: MasterPlanParcel[] = [];
  for (const item of store.parcels) {
    const ring = item.lonLat.map(([lon, lat]) => toLocal(lat, lon, origin));
    const touches = ring.some(([x, y]) => Math.abs(x) <= half && Math.abs(y) <= half);
    if (!touches) continue;
    out.push({ id: item.id, ring: closeRing(ring), source: item.source, settings: item.settings });
  }
  return out;
}

export function upsertStoredParcel(store: MasterPlanStore, parcel: StoredParcel): MasterPlanStore {
  const rest = store.parcels.filter((p) => p.id !== parcel.id);
  return { v: MASTER_PLAN_VERSION, parcels: [...rest, parcel] };
}

export function removeStoredParcel(store: MasterPlanStore, id: string): MasterPlanStore {
  return { v: MASTER_PLAN_VERSION, parcels: store.parcels.filter((p) => p.id !== id) };
}

export const PROPOSED_ID_BASE = 900_000_000;


export function planParcels(parcels: MasterPlanParcel[], ctx: SiteContext | null = null): ParcelPlan[] {
  return parcels.map((parcel) => planParcel(parcel, ctx));
}

export function withMasterPlan<M extends { buildings: BuildingFeat[]; areas: AreaFeat[]; trees?: { at: Pt }[] }>(
  model: M,
  parcels: MasterPlanParcel[],
  plans: ParcelPlan[],
): M {
  if (parcels.length === 0) return model;
  const planned = parcels.filter((parcel) => plans.some((plan) => plan.parcelId === parcel.id && plan.buildings.length > 0));
  const kept = model.buildings.filter((building) => {
    const c = centroidOf(building.ring);
    return !planned.some((parcel) => pointInPolygon(c, parcel.ring));
  });
  const proposed: BuildingFeat[] = [];
  const green: AreaFeat[] = [];
  let next = PROPOSED_ID_BASE;
  for (const plan of plans) {
    for (const b of plan.buildings) {
      proposed.push({
        id: next++,
        ring: b.ring,
        holes: b.holes,
        height: b.heightM,
        use: "residential",
        source: "none",
        numFloors: b.storeys,
        proposed: { parcelId: plan.parcelId, role: b.role },
      });
    }
    for (const g of plan.green) {
      green.push({ id: next++, ring: g.ring, holes: g.holes, kind: "green" });
    }
  }
  const trees = model.trees?.filter((tree) => !planned.some((parcel) => pointInPolygon(tree.at, parcel.ring)));
  return { ...model, buildings: [...kept, ...proposed], areas: [...model.areas, ...green], ...(trees ? { trees } : {}) };
}
