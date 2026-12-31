import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { pointInPolygon } from "../lib/useCascade";
import { openRing } from "../lib/geo";
import {
  DEFAULT_BLOCK_SETTINGS,
  FLOOR_RATIO,
  closeRing,
  totalStats,
  type BlockNumberKey,
  type HomeMix,
  type BlockType,
  type EditedBlock,
  type MasterPlanParcel,
  type ParcelPlan,
  type ParcelStats,
} from "../lib/masterPlan";
import { MasterPlanLayer } from "../lib/masterPlanLayer";
import { useMasterPlanPlayback, type MasterPlanPlaybackState } from "./useMasterPlanPlayback";
import { NSW_LOTS_ATTRIBUTION, lotAtPoint, siteParcelRing } from "../lib/masterPlanPick";
import { VICMAP_PROPERTY_ATTRIBUTION } from "../lib/vicmapSiteParcel";
import { ruledSettings, type SiteContext } from "../lib/masterPlanAuto";
import { builtSettings, comparesTypes, runCompare } from "../lib/masterPlanCompare";
import { BLOCK_EDIT, blocksFromPlan, moveBlock, resizeBlock, setBlockStoreys } from "../lib/masterPlanEdit";
import { BlockEditHandles, type BlockDrag } from "../lib/masterPlanEditHandles";
import { groundHeightAt } from "../lib/viewshed";
import { sanitizeSettings } from "../lib/masterPlan";
import {
  parcelsInCut,
  planParcels,
  readMasterPlanStore,
  removeStoredParcel,
  storedParcelFromLocal,
  upsertStoredParcel,
  writeMasterPlanStore,
  type MasterPlanStore,
} from "../lib/masterPlanStore";
import type { CityModel, Pt } from "../types";

export const CLOSE_SNAP_M = 6;
const COMPARE_SLICE_MS = 12;
const HOVER_LOOKUP_MS = 250;

export type MasterPlan = {
  parcels: MasterPlanParcel[];
  plans: ParcelPlan[];
  total: ParcelStats;
  selectedId: string | null;
  drawing: boolean;
  picking: boolean;
  pickNote: string | null;
  pickCredit: string | null;
  setPicking: (on: boolean) => void;
  pickAt: (east: number, north: number) => void;
  hoverAt: (at: [number, number] | null) => void;
  draft: Pt[];
  siteRing: Pt[] | null;
  layer: MasterPlanLayer;
  select: (id: string | null) => void;
  setDrawing: (on: boolean) => void;
  addPoint: (east: number, north: number) => void;
  finishDraft: () => void;
  addSiteParcel: () => void;
  setType: (id: string, type: BlockType) => void;
  setBestType: (id: string) => void;
  setFloorRatio: (id: string, ratio: number) => void;
  pickOption: (id: string, key: string) => void;
  setSetting: (id: string, key: BlockNumberKey, value: number) => void;
  setHomes: (id: string, homes: HomeMix | null) => void;
  setAuto: (id: string, on: boolean) => void;
  remove: (id: string) => void;
  search: MasterPlanPlaybackState;
  selectedBlock: BlockRef | null;
  selectBlock: (ref: BlockRef | null) => void;
  editBlocks: (id: string, fn: (blocks: EditedBlock[], parcelRing: Pt[]) => EditedBlock[]) => void;
  undo: () => void;
  canUndo: boolean;
  resetEdits: (id: string) => void;
  handles: BlockEditHandles;
  commitDrag: (drag: BlockDrag) => void;
};

export type BlockRef = { parcelId: string; index: number };

function newId(): string {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function useMasterPlan(model: CityModel): MasterPlan {
  const [store, setStore] = useState<MasterPlanStore>(() => readMasterPlanStore(window.localStorage));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawing, setDrawingState] = useState(false);
  const [draft, setDraft] = useState<Pt[]>([]);
  const [picking, setPickingState] = useState(false);
  const [hoverRing, setHoverRing] = useState<Pt[] | null>(null);
  const [pickNote, setPickNote] = useState<string | null>(null);
  const [selectedBlock, setSelectedBlock] = useState<BlockRef | null>(null);
  const [history, setHistory] = useState<MasterPlanStore[]>([]);
  const layer = useMemo(() => new MasterPlanLayer(model), [model]);

  const parcels = useMemo(() => parcelsInCut(store, model.center, model.sideM), [store, model.center, model.sideM]);
  const siteContext = useMemo<SiteContext>(() => {
    return {
      lat: model.center.lat,
      lon: model.center.lon,
      zoned: model.buildings.flatMap((building) => (building.zoneCode ? [{ ring: building.ring, zoneCode: building.zoneCode }] : [])),
      roads: model.roads.filter((road) => road.kind === "road").map((road) => road.line),
      neighbours: model.buildings.map((building) => ({ ring: building.ring, heightM: building.height })),
    };
  }, [model.center.lat, model.center.lon, model.roads, model.buildings]);
  const plannedParcels = useDeferredValue(parcels);
  const [compared, setCompared] = useState(0);
  const plans = useMemo(() => planParcels(plannedParcels, siteContext, compared), [plannedParcels, siteContext, compared]);
  const comparing = plans.find((plan) => plan.compare && plan.compare.done < plan.compare.total) ?? null;
  const comparingId = comparing?.parcelId ?? null;
  useEffect(() => {
    const parcel = plannedParcels.find((p) => p.id === comparingId);
    if (!parcel || !comparesTypes(parcel)) return;
    let timer = 0;
    const slice = () => {
      if (runCompare(parcel, siteContext, COMPARE_SLICE_MS)) setCompared((n) => n + 1);
      else timer = window.setTimeout(slice, 0);
    };
    timer = window.setTimeout(slice, 0);
    return () => window.clearTimeout(timer);
  }, [comparingId, plannedParcels, siteContext]);
  const total = useMemo(() => totalStats(plans), [plans]);
  const playback = useMasterPlanPlayback(model, parcels, plans);
  const search = useMemo(() => (comparingId ? { ...playback, pill: "Comparing block types" } : playback), [playback, comparingId]);
  const siteRing = useMemo(() => siteParcelRing(model), [model]);
  const hasNswLots = (model.nsw?.lots?.length ?? 0) > 0;
  const pickCredit = useMemo(
    () => (parcels.some((p) => p.source === "lot") ? (hasNswLots ? NSW_LOTS_ATTRIBUTION : VICMAP_PROPERTY_ATTRIBUTION) : null),
    [parcels, hasNswLots],
  );

  const persist = useCallback((next: MasterPlanStore) => {
    setStore(next);
    writeMasterPlanStore(window.localStorage, next);
  }, []);

  const persistUndoable = useCallback(
    (next: MasterPlanStore) => {
      setHistory((prev) => [...prev.slice(-(BLOCK_EDIT.history - 1)), store]);
      persist(next);
    },
    [persist, store],
  );

  useEffect(() => {
    setDrawingState(false);
    setDraft([]);
    setPickingState(false);
    setPickNote(null);
  }, [model]);

  useEffect(() => {
    layer.update(parcels, selectedId, drawing ? draft : [], picking ? hoverRing : null);
  }, [layer, parcels, selectedId, drawing, draft, picking, hoverRing]);

  const savePolygon = useCallback(
    (ring: Pt[], source: MasterPlanParcel["source"]) => {
      const parcel: MasterPlanParcel = {
        id: newId(),
        ring: closeRing(ring),
        source,
        settings: { ...DEFAULT_BLOCK_SETTINGS.perimeter, anyType: true },
      };
      const stored = storedParcelFromLocal(parcel, model.center);
      setStore((prev) => {
        const next = upsertStoredParcel(prev, stored);
        writeMasterPlanStore(window.localStorage, next);
        return next;
      });
      setSelectedId(parcel.id);
    },
    [model.center],
  );

  const finishDraft = useCallback(() => {
    if (draft.length >= 3) savePolygon(draft, "drawn");
    setDraft([]);
    setDrawingState(false);
  }, [draft, savePolygon]);

  const addPoint = useCallback(
    (east: number, north: number) => {
      const half = model.sideM / 2;
      if (Math.abs(east) > half || Math.abs(north) > half) return;
      const first = draft[0];
      if (first && draft.length >= 3 && Math.hypot(first[0] - east, first[1] - north) <= CLOSE_SNAP_M) {
        finishDraft();
        return;
      }
      setDraft((prev) => [...prev, [east, north]]);
    },
    [model.sideM, draft, finishDraft],
  );

  const setDrawing = useCallback((on: boolean) => {
    setDrawingState(on);
    setDraft([]);
    if (on) setPickingState(false);
  }, []);

  const setPicking = useCallback((on: boolean) => {
    setPickingState(on);
    setPickNote(null);
    if (on) {
      setDrawingState(false);
      setDraft([]);
    }
  }, []);

  const pickAt = useCallback(
    (east: number, north: number) => {
      const half = model.sideM / 2;
      if (Math.abs(east) > half || Math.abs(north) > half) return;
      setPickNote("Finding the lot…");
      void lotAtPoint(model, [east, north]).then((lot) => {
        if (lot.ring === null) {
          setPickNote(lot.note);
          return;
        }
        setPickNote(null);
        savePolygon(openRing(lot.ring), "lot");
      });
    },
    [model, savePolygon],
  );

  const hoverTimer = useRef<number | null>(null);
  const hoverAbort = useRef<AbortController | null>(null);
  const knownLots = useRef<Pt[][]>([]);
  useEffect(() => {
    knownLots.current = (model.nsw?.lots ?? []).map((lot) => closeRing(lot.outer));
  }, [model]);
  const hoverAt = useCallback(
    (at: [number, number] | null) => {
      if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
      if (!at) {
        setHoverRing(null);
        return;
      }
      const known = knownLots.current.find((ring) => pointInPolygon(at, ring, []));
      if (known) {
        setHoverRing((prev) => (prev === known ? prev : known));
        return;
      }
      setHoverRing(null);
      const half = model.sideM / 2;
      if (Math.abs(at[0]) > half || Math.abs(at[1]) > half) return;
      hoverTimer.current = window.setTimeout(() => {
        hoverAbort.current?.abort();
        const abort = new AbortController();
        hoverAbort.current = abort;
        void lotAtPoint(model, at, { signal: abort.signal })
          .then((lot) => {
            if (abort.signal.aborted || lot.ring === null) return;
            const ring = closeRing(openRing(lot.ring));
            knownLots.current = [...knownLots.current, ring];
            setHoverRing(ring);
          })
          .catch(() => undefined);
      }, HOVER_LOOKUP_MS);
    },
    [model],
  );
  useEffect(() => {
    if (picking) return;
    if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
    hoverAbort.current?.abort();
    setHoverRing(null);
  }, [picking]);

  const addSiteParcel = useCallback(() => {
    if (siteRing) savePolygon(openRing(siteRing), "site");
  }, [siteRing, savePolygon]);

  const update = useCallback(
    (id: string, fn: (parcel: MasterPlanParcel) => MasterPlanParcel) => {
      const parcel = parcels.find((p) => p.id === id);
      if (!parcel) return;
      const next = fn(parcel);
      const save = parcel.blocks && !next.blocks ? persistUndoable : persist;
      save(upsertStoredParcel(store, storedParcelFromLocal(next, model.center)));
    },
    [parcels, persist, persistUndoable, store, model.center],
  );

  const setType = useCallback(
    (id: string, type: BlockType) =>
      update(id, (p) => ({
        ...p,
        settings: { ...DEFAULT_BLOCK_SETTINGS[type], setbackM: p.settings.setbackM, storeyHeightM: p.settings.storeyHeightM, auto: p.settings.auto },
        blocks: null,
      })),
    [update],
  );

  const setBestType = useCallback(
    (id: string) => update(id, (p) => ({ ...p, settings: { ...p.settings, auto: true, anyType: true, layout: null, choice: null }, blocks: null })),
    [update],
  );

  const setFloorRatio = useCallback(
    (id: string, ratio: number) => {
      if (!Number.isFinite(ratio) || ratio <= 0) return;
      update(id, (p) => ({ ...p, settings: { ...p.settings, floorRatio: Math.min(FLOOR_RATIO.max, Math.max(FLOOR_RATIO.min, ratio)), choice: null } }));
    },
    [update],
  );

  const pickOption = useCallback(
    (id: string, choice: string) => update(id, (p) => ({ ...p, settings: { ...p.settings, choice } })),
    [update],
  );

  const setSetting = useCallback(
    (id: string, key: BlockNumberKey, value: number) => {
      if (!Number.isFinite(value)) return;
      const current = plans.find((plan) => plan.parcelId === id) ?? null;
      const chosen = current?.layout ?? null;
      update(id, (was) => {
        const p = { ...was, settings: builtSettings(was.settings, was.settings.auto ? current : null) };
        const layout = p.settings.auto ? chosen : (p.settings.layout ?? null);
        const frozen = layout
          ? { ...layout, rules: null, ...(key === "depthM" ? { depthM: value } : {}), ...(key === "gapM" ? { gapM: value } : {}), ...(key === "storeys" ? { storeyMix: null } : {}) }
          : null;
        const fromLayout = layout ? { depthM: layout.depthM, gapM: layout.gapM, ...ruledSettings(p.settings, layout.rules) } : {};
        return { ...p, settings: { ...p.settings, ...fromLayout, [key]: value, auto: false, layout: frozen }, blocks: null };
      });
    },
    [update, plans],
  );

  const setHomes = useCallback(
    (id: string, homes: HomeMix | null) => update(id, (p) => ({ ...p, settings: { ...p.settings, homes } })),
    [update],
  );

  const setAuto = useCallback(
    (id: string, on: boolean) =>
      update(id, (p) => {
        const settings = on ? p.settings : builtSettings(p.settings, plans.find((plan) => plan.parcelId === id));
        return { ...p, settings: { ...settings, auto: on, layout: null, choice: null }, blocks: null };
      }),
    [update, plans],
  );

  const remove = useCallback(
    (id: string) => {
      persist(removeStoredParcel(store, id));
      setSelectedId((prev) => (prev === id ? null : prev));
    },
    [persist, store],
  );

  const editBlocks = useCallback(
    (id: string, fn: (blocks: EditedBlock[], parcelRing: Pt[]) => EditedBlock[]) => {
      const parcel = parcels.find((p) => p.id === id);
      const plan = plans.find((p) => p.parcelId === id);
      if (!parcel || !plan) return;
      const current = parcel.blocks ?? blocksFromPlan(plan);
      const blocks = fn(current, parcel.ring);
      if (blocks === current) return;
      const chosen = parcel.settings.auto ? (plan.layout ?? null) : (parcel.settings.layout ?? null);
      const settings = builtSettings(parcel.settings, parcel.settings.auto ? plan : null);
      const next: MasterPlanParcel = { ...parcel, settings: { ...settings, auto: false, layout: chosen }, blocks };
      persistUndoable(upsertStoredParcel(store, storedParcelFromLocal(next, model.center)));
      setSelectedBlock((prev) => (prev && prev.parcelId === id && prev.index >= blocks.length ? null : prev));
    },
    [parcels, plans, persistUndoable, store, model.center],
  );

  const undo = useCallback(() => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    persist(prev);
    setSelectedBlock(null);
  }, [history, persist]);

  const handles = useMemo(() => new BlockEditHandles(), []);
  useEffect(() => {
    const plan = selectedBlock ? plans.find((p) => p.parcelId === selectedBlock.parcelId) : undefined;
    const parcel = selectedBlock ? parcels.find((p) => p.id === selectedBlock.parcelId) : undefined;
    const b = selectedBlock ? plan?.buildings[selectedBlock.index] : undefined;
    if (!b || !parcel) {
      handles.set(null);
      return;
    }
    const ring = openRing(b.ring);
    const baseM = Math.min(...ring.map(([x, y]) => groundHeightAt(model, x, y)));
    handles.set({ ring, heightM: b.heightM, baseM, storeyHeightM: sanitizeSettings(parcel.settings).storeyHeightM });
  }, [handles, selectedBlock, plans, parcels, model]);

  const commitDrag = useCallback(
    (drag: BlockDrag) => {
      const ref = selectedBlock;
      if (!ref) return;
      editBlocks(ref.parcelId, (blocks, ring) =>
        drag.kind === "move"
          ? moveBlock(blocks, ref.index, drag.dx, drag.dy, ring)
          : drag.kind === "resize"
            ? resizeBlock(blocks, ref.index, drag.side, drag.delta, ring)
            : setBlockStoreys(blocks, ref.index, drag.storeys),
      );
    },
    [selectedBlock, editBlocks],
  );

  const resetEdits = useCallback(
    (id: string) => update(id, (p) => ({ ...p, settings: { ...p.settings, auto: true, layout: null, choice: null }, blocks: null })),
    [update],
  );

  return {
    handles,
    commitDrag,
    selectedBlock,
    selectBlock: setSelectedBlock,
    editBlocks,
    undo,
    canUndo: history.length > 0,
    resetEdits,
    parcels,
    plans,
    total,
    selectedId,
    drawing,
    picking,
    pickNote,
    pickCredit,
    setPicking,
    pickAt,
    hoverAt,
    draft,
    siteRing,
    layer,
    select: setSelectedId,
    setDrawing,
    addPoint,
    finishDraft,
    addSiteParcel,
    setType,
    setBestType,
    setFloorRatio,
    pickOption,
    setSetting,
    setHomes,
    setAuto,
    remove,
    search,
  };
}
