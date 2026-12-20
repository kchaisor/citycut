import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { track } from "../lib/analytics";
import { mgaCrs } from "../lib/crsZone";
import { disposeObject } from "../lib/buildCity";
import {
  MASSING_FILE_TOO_BIG,
  MASSING_NOT_SAVED,
  MASSING_MAX_FILE_BYTES,
  normaliseMassingColour,
  type ImportedMassing,
  type ImportedMassingBuilding,
  type MassingPlacement,
} from "../lib/massingImport";
import { massingExportParts, visibleMassingBuildings } from "../lib/massingBuildings";
import {
  deleteStoredMassing,
  importedMassingFromStored,
  loadStoredMassingBytes,
  loadStoredMassingMeta,
  massingCutKey,
  saveStoredMassing,
  storedBuildingState,
  updateStoredMassing,
} from "../lib/massingStore";
import { MassingParseError, parseMassingFile } from "../lib/massingParseClient";
import { massingContextActive, readMassingContext, writeMassingContext } from "../lib/massingContext";
import { sampleTerrain } from "../lib/terrain";
import { qaMassingFromSearch } from "../lib/qaCameraBridge";
import { qaPodiumTowerMassing } from "../lib/qaMassingFixture";
import { qaSchemeMassing } from "../lib/qaSchemeFixture";
import type { CityModel } from "../types";

type Runtime = typeof import("../lib/massingRuntime");
let runtimePromise: Promise<Runtime> | null = null;
function loadRuntime(): Promise<Runtime> {
  runtimePromise ??= import("../lib/massingRuntime");
  return runtimePromise;
}


function withoutOne(names: string[], name: string): string[] {
  const at = names.indexOf(name);
  return at < 0 ? names : [...names.slice(0, at), ...names.slice(at + 1)];
}

export function useImportedMassing(model: Pick<CityModel, "center" | "sideM" | "terrain">) {
  const zone = mgaCrs(model.center.lon).zone;
  const cutKey = massingCutKey(model.center);
  const [imported, setImported] = useState<ImportedMassing[]>([]);
  const [placingId, setPlacingId] = useState<string | null>(null);
  const [reading, setReading] = useState<string[]>([]);
  const busy = reading.length > 0;
  const [error, setError] = useState<string | null>(null);
  const [rt, setRt] = useState<Runtime | null>(null);
  const [contextRequested, setContextRequested] = useState(() =>
    readMassingContext(typeof window !== "undefined" ? window.localStorage : undefined, cutKey),
  );
  useEffect(() => {
    setContextRequested(readMassingContext(typeof window !== "undefined" ? window.localStorage : undefined, cutKey));
  }, [cutKey]);
  const setUseAsContext = useCallback(
    (on: boolean) => {
      setContextRequested(on);
      writeMassingContext(typeof window !== "undefined" ? window.localStorage : undefined, cutKey, on);
    },
    [cutKey],
  );
  const contextOnly = massingContextActive(contextRequested, imported.length);
  useEffect(() => {
    if (imported.length > 0 && !rt) void loadRuntime().then(setRt);
  }, [imported.length, rt]);

  const groundAt = useCallback(
    (east: number, north: number) =>
      model.terrain ? sampleTerrain(model.terrain, east, north, model.sideM) : 0,
    [model.terrain, model.sideM],
  );

  const qaMassing =
    typeof window !== "undefined" ? qaMassingFromSearch(window.location.search) : null;

  useEffect(() => {
    if (qaMassing === "podium" || qaMassing === "scheme") {
      let cancelled = false;
      void loadRuntime().then((runtime) => {
        if (cancelled) return;
        setRt(runtime);
        const base = model.terrain ? groundAt(0, 0) : 0;
        setImported([
          qaMassing === "scheme"
            ? qaSchemeMassing(base)
            : qaPodiumTowerMassing(model.center, zone, base),
        ]);
      });
      return () => {
        cancelled = true;
      };
    }
    let cancelled = false;
    setImported([]);
    void (async () => {
      const metas = await loadStoredMassingMeta(cutKey);
      if (metas.length === 0 || cancelled) return;
      const runtime = await loadRuntime();
      if (cancelled) return;
      setRt(runtime);
      for (const meta of metas) {
        if (cancelled) return;
        setReading((prev) => [...prev, meta.name]);
        try {
          const stored = await loadStoredMassingBytes(meta.id);
          if (!stored || cancelled) continue;
          const { parsed, bytes } = await parseMassingFile(stored, meta.name);
          if (!cancelled) setImported((prev) => [...prev, importedMassingFromStored(parsed, { ...meta, bytes })]);
        } catch {
          continue;
        } finally {
          setReading((prev) => withoutOne(prev, meta.name));
        }
      }
    })();
    return () => {
      cancelled = true;
      setReading([]);
    };
  }, [cutKey, qaMassing, model.center, model.terrain, zone, groundAt]);

  const importFile = useCallback(
    async (file: File) => {
      setError(null);
      if (!/\.3dm$/i.test(file.name)) {
        setError("Only Rhino .3dm files can be imported.");
        return;
      }
      if (file.size > MASSING_MAX_FILE_BYTES) {
        setError(MASSING_FILE_TOO_BIG);
        return;
      }
      setReading((prev) => [...prev, file.name]);
      try {
        const runtime = await loadRuntime();
        setRt(runtime);
        const { parsed, bytes } = await parseMassingFile(await file.arrayBuffer(), file.name);
        const limit = runtime.canAddMassing(imported, parsed.triangles);
        if (limit) throw new runtime.MassingImportError(limit);
        const local = runtime.looksLocal(parsed);
        const item = runtime.toImportedMassing(parsed, {
          id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          fileBytes: file.size,
          mode: local ? "click" : "mga",
          placement: local ? runtime.cutCentrePlacement(model, zone, groundAt(0, 0)) : runtime.mgaPlacement(parsed),
          visible: true,
        });
        setImported((prev) => [...prev, item]);
        if (local) setPlacingId(item.id);
        const saved = await saveStoredMassing({
          id: item.id,
          cutKey,
          name: item.name,
          bytes,
          mode: item.mode,
          placement: item.placement,
          visible: true,
          buildings: storedBuildingState(item.buildings),
          addedAt: new Date().toISOString(),
        });
        if (!saved) setError(MASSING_NOT_SAVED);
        track("import", { format: "3dm" });
      } catch (err) {
        const runtime = runtimePromise ? await runtimePromise : null;
        const known = (err instanceof MassingParseError && err.known) || (runtime && err instanceof runtime.MassingImportError);
        setError(known ? (err as Error).message : "This .3dm could not be read.");
      } finally {
        setReading((prev) => withoutOne(prev, file.name));
      }
    },
    [imported, model, zone, groundAt, cutKey],
  );

  const patch = useCallback((id: string, next: Partial<Pick<ImportedMassing, "mode" | "placement" | "visible" | "colour">>) => {
    setImported((prev) => prev.map((item) => (item.id === id ? { ...item, ...next } : item)));
    void updateStoredMassing(id, next);
  }, []);

  const setPlacement = useCallback(
    (id: string, placement: MassingPlacement) => patch(id, { placement, mode: "click" }),
    [patch],
  );

  const setMode = useCallback(
    (id: string, mode: "mga" | "click") => {
      const item = imported.find((entry) => entry.id === id);
      if (!item || !rt) return;
      if (mode === "mga") {
        setPlacingId(null);
        patch(id, { mode, placement: rt.mgaPlacement(item) });
      } else {
        setPlacingId(id);
        patch(id, { mode });
      }
    },
    [imported, patch, rt],
  );

  const snapToGround = useCallback(
    (id: string) => {
      const item = imported.find((entry) => entry.id === id);
      if (!item || !rt) return;
      const [east, north] = rt.mgaToLocal(item.placement.e, item.placement.n, model.center, zone);
      setPlacement(id, { ...item.placement, base: groundAt(east, north) });
    },
    [imported, model.center, zone, groundAt, setPlacement, rt],
  );

  const resetToMga = useCallback((id: string) => setMode(id, "mga"), [setMode]);

  const toggleVisible = useCallback(
    (id: string) => {
      const item = imported.find((entry) => entry.id === id);
      if (item) patch(id, { visible: !item.visible });
    },
    [imported, patch],
  );

  const setColour = useCallback(
    (id: string, colour: string | null) => {
      if (colour == null) {
        patch(id, { colour: undefined });
        return;
      }
      const next = normaliseMassingColour(colour);
      if (next) patch(id, { colour: next });
    },
    [patch],
  );

  const patchBuildings = useCallback(
    (id: string, update: (building: ImportedMassingBuilding) => ImportedMassingBuilding) => {
      const item = imported.find((entry) => entry.id === id);
      if (!item) return;
      const buildings = item.buildings.map(update);
      setImported((prev) => prev.map((entry) => (entry.id === id ? { ...entry, buildings } : entry)));
      void updateStoredMassing(id, { buildings: storedBuildingState(buildings) });
    },
    [imported],
  );

  const setBuildingsVisible = useCallback(
    (id: string, buildingIds: string[], visible: boolean) => {
      const ids = new Set(buildingIds);
      patchBuildings(id, (building) => (ids.has(building.id) ? { ...building, visible } : building));
    },
    [patchBuildings],
  );

  const setAllVisible = useCallback(
    (visible: boolean) => {
      for (const item of imported) if (item.visible !== visible) patch(item.id, { visible });
    },
    [imported, patch],
  );

  const remove = useCallback((id: string) => {
    setImported((prev) => prev.filter((item) => item.id !== id));
    setPlacingId((current) => (current === id ? null : current));
    void deleteStoredMassing(id);
  }, []);

  const onScenePoint = useMemo(() => {
    if (!placingId || !rt) return null;
    return (east: number, north: number, up: number) => {
      const item = imported.find((entry) => entry.id === placingId);
      setPlacingId(null);
      if (!item) return;
      const [e, n] = rt.projectLocal([east, north], model.center, zone);
      setPlacement(item.id, { ...item.placement, e, n, base: up });
    };
  }, [placingId, imported, model.center, zone, setPlacement, rt]);

  const group = useMemo(
    () => (rt ? rt.buildMassingGroup(imported, model.center, zone) : null),
    [rt, imported, model.center, zone],
  );
  useLayoutEffect(() => () => {
    if (group) disposeObject(group);
  }, [group]);

  const warnings = useMemo(() => {
    const out = new Map<string, string[]>();
    if (!rt) return out;
    for (const item of imported) {
      out.set(item.id, rt.massingWarnings(item, rt.placedLocal(item, item.placement, model.center, zone), model, zone));
    }
    return out;
  }, [rt, imported, model, zone]);

  const visible = useMemo(() => visibleMassingBuildings(imported), [imported]);

  const contextGround = useMemo(() => {
    if (!rt || !contextOnly || visible.length === 0) return null;
    try {
      return rt.massingGroundField(imported, model.center, zone, model.sideM);
    } catch (err) {
      console.warn("[CityCut] imported massing ground failed", err);
      return null;
    }
  }, [rt, contextOnly, visible, imported, model.center, zone, model.sideM]);

  const extent = useMemo(() => {
    if (!rt || visible.length === 0) return null;
    try {
      return rt.massingExtent(imported, model.center, zone);
    } catch (err) {
      console.warn("[CityCut] imported massing extent failed", err);
      return null;
    }
  }, [rt, visible, imported, model.center, zone]);

  const analysisGround = useMemo(() => {
    if (!rt || !contextOnly || visible.length === 0) return null;
    try {
      const sideM = rt.massingAnalysisSide(imported, model.center, zone, model.sideM);
      if (sideM <= model.sideM) return null;
      const field = rt.massingGroundField(imported, model.center, zone, sideM);
      return field ? { sideM, field } : null;
    } catch (err) {
      console.warn("[CityCut] imported massing analysis ground failed", err);
      return null;
    }
  }, [rt, contextOnly, visible, imported, model.center, zone, model.sideM]);

  const drawingGroundAt = useMemo(() => {
    if (contextOnly) {
      return contextGround ? (east: number, north: number) => sampleTerrain(contextGround, east, north, model.sideM) : undefined;
    }
    return model.terrain ? groundAt : undefined;
  }, [contextOnly, contextGround, model.terrain, model.sideM, groundAt]);

  const drawingBuildings = useMemo(
    () => {
      if (!rt || visible.length === 0) return [];
      try {
        return rt.massingDrawingBuildings(imported, model.center, zone, drawingGroundAt);
      } catch (err) {
        console.warn("[CityCut] imported massing footprint failed", err);
        return [];
      }
    },
    [rt, visible, imported, model.center, zone, drawingGroundAt],
  );

  const drawingUpperLevels = useMemo(() => {
    if (!rt || visible.length === 0) return [];
    try {
      return rt.massingUpperLevelPlanLines(imported, model.center, zone);
    } catch (err) {
      console.warn("[CityCut] imported massing upper levels failed", err);
      return [];
    }
  }, [rt, visible, imported, model.center, zone]);

  const forExport = useMemo(() => massingExportParts(imported), [imported]);

  return {
    imported,
    contextOnly,
    contextGround,
    analysisGround,
    extent,
    contextRequested,
    setUseAsContext,
    forExport,
    drawingBuildings,
    drawingUpperLevels,
    group,
    warnings,
    placingId,
    busy,
    reading,
    error,
    importFile,
    setMode,
    setPlacement,
    snapToGround,
    resetToMga,
    toggleVisible,
    setAllVisible,
    setBuildingsVisible,
    setColour,
    remove,
    onScenePoint,
  };
}
