import { fromLocal, openRing, toLocal } from "./geo";
import type { KeyValueStore } from "./heightOverrides";
import {
  BLOCK_TYPES,
  DEFAULT_BLOCK_SETTINGS,
  buildingOnParcel,
  closeRing,
  ringAreaM2,
  type AutoLayout,
  type BlockSettings,
  type EditedBlock,
  type HomeMix,
  type MasterPlanParcel,
  type ParcelPlan,
  type StandardRules,
} from "./masterPlan";
import { pointInPolygon } from "./useCascade";
import type { SiteContext } from "./masterPlanAuto";
import { compareProgress, comparesTypes, planParcel } from "./masterPlanCompare";
import type { AreaFeat, BuildingFeat, LonLat, Pt } from "../types";

export const MASTER_PLAN_STORAGE_KEY = "citycut.masterPlan";
export const MASTER_PLAN_VERSION = 1 as const;

export type StoredParcel = {
  id: string;
  lonLat: [number, number][];
  source: MasterPlanParcel["source"];
  settings: BlockSettings;
  blocks?: StoredBlock[];
};

export type StoredBlock = { lonLat: [number, number][]; storeys: number; role: EditedBlock["role"] };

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
    rules: validRules(l.rules),
    breakM: finite(l.breakM) ? l.breakM : null,
    courts: l.courts === "lane" || l.courts === "open" || l.courts === "both" ? l.courts : null,
    heights: l.heights === "stepped" || l.heights === "varied" || l.heights === "tuned" ? l.heights : "even",
    storeyMix: Array.isArray(l.storeyMix) && l.storeyMix.every((n) => finite(n) && n >= 1) ? l.storeyMix : null,
  };
}

function validRules(raw: unknown): StandardRules | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<StandardRules>;
  const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  if (r.clause !== 55 && r.clause !== 57 && r.clause !== 58) return null;
  if (typeof r.zone !== "string" || !finite(r.sideM) || !finite(r.frontM) || !finite(r.southM)) return null;
  return {
    clause: r.clause,
    zone: r.zone,
    maxStoreys: finite(r.maxStoreys) ? r.maxStoreys : null,
    coverageCap: finite(r.coverageCap) ? r.coverageCap : null,
    sideM: r.sideM,
    frontM: r.frontM,
    southM: r.southM,
    separationM: finite(r.separationM) ? r.separationM : null,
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
    homes: validHomes(s.homes),
    anyType: s.anyType === true,
    floorRatio: typeof s.floorRatio === "number" && Number.isFinite(s.floorRatio) && s.floorRatio > 0 ? s.floorRatio : null,
    choice: typeof s.choice === "string" ? s.choice : null,
  };
}

function validHomes(raw: unknown): HomeMix | null {
  if (!raw || typeof raw !== "object") return null;
  const h = raw as Partial<HomeMix>;
  const ok = (v: unknown): v is number[] => Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0);
  return ok(h.sizesM2) && ok(h.shares) ? { sizesM2: h.sizesM2, shares: h.shares } : null;
}

function validBlocks(raw: unknown): StoredBlock[] | null {
  if (!Array.isArray(raw)) return null;
  const out: StoredBlock[] = [];
  for (const b of raw as Partial<StoredBlock>[]) {
    if (!b || !Array.isArray(b.lonLat) || typeof b.storeys !== "number" || !Number.isFinite(b.storeys)) continue;
    const ring = b.lonLat.filter((p): p is [number, number] => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (ring.length < 3) continue;
    out.push({ lonLat: ring, storeys: Math.max(1, Math.round(b.storeys)), role: b.role === "podium" || b.role === "tower" ? b.role : "building" });
  }
  return out;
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
      const blocks = validBlocks((item as { blocks?: unknown }).blocks);
      parcels.push({
        id: item.id,
        lonLat: ring,
        source: item.source === "site" || item.source === "lot" ? item.source : "drawn",
        settings,
        ...(blocks ? { blocks } : {}),
      });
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
    ...(parcel.blocks
      ? {
          blocks: parcel.blocks.map((b) => ({
            lonLat: openRing(b.ring).map((p) => {
              const ll = fromLocal(p, origin);
              return [ll.lon, ll.lat] as [number, number];
            }),
            storeys: b.storeys,
            role: b.role,
          })),
        }
      : {}),
  };
}

export function parcelsInCut(store: MasterPlanStore, origin: LonLat, sideM: number): MasterPlanParcel[] {
  const half = sideM / 2;
  const out: MasterPlanParcel[] = [];
  for (const item of store.parcels) {
    const ring = item.lonLat.map(([lon, lat]) => toLocal(lat, lon, origin));
    const touches = ring.some(([x, y]) => Math.abs(x) <= half && Math.abs(y) <= half);
    if (!touches) continue;
    const blocks = item.blocks?.map((b) => ({
      ring: closeRing(b.lonLat.map(([lon, lat]) => toLocal(lat, lon, origin))),
      storeys: b.storeys,
      role: b.role,
    }));
    out.push({ id: item.id, ring: closeRing(ring), source: item.source, settings: item.settings, ...(blocks ? { blocks } : {}) });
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


const NO_CONTEXT = {} as SiteContext;
const planCache = new WeakMap<SiteContext, Map<string, ParcelPlan>>();
const lastPlans = new WeakMap<SiteContext, Map<string, ParcelPlan>>();

function cached<T>(caches: WeakMap<SiteContext, Map<string, T>>, ctx: SiteContext): Map<string, T> {
  const hit = caches.get(ctx) ?? new Map<string, T>();
  caches.set(ctx, hit);
  return hit;
}

function heldPlan(parcel: MasterPlanParcel, ctx: SiteContext): ParcelPlan | null {
  const { done, total } = compareProgress(parcel, ctx);
  if (done >= total) return null;
  const last = cached(lastPlans, ctx).get(parcel.id);
  const { tries: _tries, ...held } = last ?? {
    parcelId: parcel.id,
    buildings: [],
    green: [],
    stats: { parcelAreaM2: ringAreaM2(parcel.ring), footprintM2: 0, gfaM2: 0, coverage: 0, fsr: 0 },
    warning: null,
  };
  return { ...held, compare: { ratio: parcel.settings.floorRatio ?? held.compare?.ratio ?? null, options: held.compare?.options ?? [], picked: held.compare?.picked ?? null, done, total } };
}

export function planParcels(parcels: MasterPlanParcel[], ctx: SiteContext | null = null, comparePass: number | null = null): ParcelPlan[] {
  const key = ctx ?? NO_CONTEXT;
  const cache = cached(planCache, key);
  return parcels.map((parcel) => {
    const id = JSON.stringify([parcel.id, parcel.ring, parcel.settings, parcel.blocks ?? null]);
    const hit = cache.get(id);
    if (hit) {
      cached(lastPlans, key).set(parcel.id, hit);
      return hit;
    }
    const held = comparePass !== null && ctx && comparesTypes(parcel) ? heldPlan(parcel, ctx) : null;
    if (held) return held;
    const plan = planParcel(parcel, ctx);
    cache.set(id, plan);
    cached(lastPlans, key).set(parcel.id, plan);
    return plan;
  });
}

type PlanModel = { buildings: BuildingFeat[]; areas: AreaFeat[]; trees?: { at: Pt }[] };

export function plannedParcelRings(parcels: MasterPlanParcel[], plans: ParcelPlan[]): Pt[][] {
  return parcels.filter((parcel) => plans.some((plan) => plan.parcelId === parcel.id)).map((parcel) => parcel.ring);
}

export function withoutParcels<M extends PlanModel>(model: M, rings: Pt[][]): M {
  if (rings.length === 0) return model;
  const inside = (p: Pt) => rings.some((ring) => pointInPolygon(p, ring));
  const kept = model.buildings.filter((building) => !rings.some((ring) => buildingOnParcel(building.ring, ring)));
  const trees = model.trees?.filter((tree) => !inside(tree.at));
  return { ...model, buildings: kept, ...(trees ? { trees } : {}) };
}

export function proposedFeatures(plans: ParcelPlan[], searchingId: string | null = null): { buildings: BuildingFeat[]; areas: AreaFeat[] } {
  const buildings: BuildingFeat[] = [];
  const areas: AreaFeat[] = [];
  let next = PROPOSED_ID_BASE;
  for (const plan of plans) {
    const searching = plan.parcelId === searchingId;
    for (const [index, b] of (searching ? [] : plan.buildings).entries()) {
      buildings.push({
        id: next++,
        ring: b.ring,
        holes: b.holes,
        height: b.heightM,
        use: "residential",
        source: "none",
        numFloors: b.storeys,
        proposed: { parcelId: plan.parcelId, role: b.role, index },
      });
    }
    for (const [index, block] of (searching ? [] : (plan.homes?.blocks ?? [])).entries()) {
      const storeys = plan.buildings[index]?.storeys;
      for (const core of block.cores) {
        buildings.push({
          id: next++,
          ring: core,
          holes: [],
          height: block.coreHeightM,
          use: "residential",
          source: "none",
          numFloors: storeys,
          proposed: { parcelId: plan.parcelId, role: "core", index },
        });
      }
    }
    for (const g of plan.green) areas.push({ id: next++, ring: g.ring, holes: g.holes, kind: "green" });
  }
  return { buildings, areas };
}

export function withProposed<M extends PlanModel>(base: M, proposed: { buildings: BuildingFeat[]; areas: AreaFeat[] }): M & { masterPlanBase?: M } {
  if (proposed.buildings.length === 0 && proposed.areas.length === 0) return base;
  return { ...base, buildings: [...base.buildings, ...proposed.buildings], areas: [...base.areas, ...proposed.areas], masterPlanBase: base };
}

export function withMasterPlan<M extends PlanModel>(model: M, parcels: MasterPlanParcel[], plans: ParcelPlan[]): M {
  if (parcels.length === 0) return model;
  return withProposed(withoutParcels(model, plannedParcelRings(parcels, plans)), proposedFeatures(plans));
}
