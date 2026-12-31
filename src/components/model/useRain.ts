import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BuildingFeat, CityModel, Ring } from "../../types";
import { fetchFloodOverlay, siteInFlood, type FloodOverlay } from "../../lib/rainFlood";
import { STORM_DEFAULT_MM, computeRain, rainAtSite, type RainInput, type RainResult, type RainSite } from "../../lib/cloudburst";

export type Rain = {
  stormMm: number;
  computing: boolean;
  noTerrain: boolean;
  result: RainResult | null;
  picking: boolean;
  site: RainSite | null;
  siteId: number | null;
  siteRing: Ring | null;
  flood: FloodOverlay | null;
  siteFlooded: boolean | null;
  setStormMm: (mm: number) => void;
  setPicking: (on: boolean) => void;
  pickBuilding: (building: BuildingFeat) => void;
};

function startWorker(): Worker | null {
  if (typeof Worker === "undefined") return null;
  try {
    return new Worker(new URL("../../lib/cloudburst.worker.ts", import.meta.url), { type: "module" });
  } catch {
    return null;
  }
}

export function useRain(model: CityModel, on: boolean): Rain {
  const [stormMm, setStormMm] = useState<number>(STORM_DEFAULT_MM);
  const [done, setDone] = useState<{ key: object; stormMm: number; result: RainResult } | null>(null);
  const [picking, setPicking] = useState(false);
  const [siteId, setSiteId] = useState<number | null>(null);
  const [flood, setFlood] = useState<{ key: CityModel; overlay: FloodOverlay } | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const field = model.terrain ?? null;

  useEffect(() => {
    setSiteId(null);
    setPicking(false);
  }, [model.center.lat, model.center.lon, model.sideM]);

  useEffect(() => {
    if (!on) setPicking(false);
  }, [on]);

  useEffect(() => {
    if (!on || flood?.key === model) return;
    const controller = new AbortController();
    fetchFloodOverlay(model, controller.signal)
      .then((overlay) => setFlood({ key: model, overlay }))
      .catch(() => {
        if (!controller.signal.aborted) setFlood({ key: model, overlay: { ok: false, label: "Flood overlay" } });
      });
    return () => controller.abort();
  }, [on, model, flood]);

  useEffect(() => {
    if (!on || !field) return;
    const half = model.sideM / 2;
    const input: RainInput = {
      grid: {
        cols: field.cols,
        rows: field.rows,
        heights: field.heights,
        spacingM: model.sideM / (field.cols - 1),
        originE: -half,
        originN: -half,
      },
      roofs: model.buildings.map((b) => b.ring),
      roads: model.roads.filter((r) => r.kind === "road" && r.name).map((r) => ({ line: r.line, name: r.name })),
      stormMm,
    };
    const worker = startWorker();
    if (!worker) {
      setDone({ key: model.buildings, stormMm, result: computeRain(input) });
      return;
    }
    workerRef.current = worker;
    let cancelled = false;
    worker.onmessage = (event: MessageEvent<RainResult>) => {
      if (cancelled) return;
      setDone({ key: model.buildings, stormMm, result: event.data });
      worker.terminate();
      workerRef.current = null;
    };
    worker.postMessage(input);
    return () => {
      cancelled = true;
      worker.terminate();
      workerRef.current = null;
    };
  }, [on, field, model.buildings, model.roads, model.sideM, stormMm]);

  const result = on && done && done.key === model.buildings && done.stormMm === stormMm ? done.result : null;
  const siteBuilding = siteId === null ? undefined : model.buildings.find((b) => b.id === siteId);
  const site = useMemo(() => (result && siteBuilding ? rainAtSite(result, siteBuilding.ring) : null), [result, siteBuilding]);

  const overlay = on && flood?.key === model ? flood.overlay : null;
  const siteFlooded = useMemo(
    () => (overlay?.ok && siteBuilding ? siteInFlood(siteBuilding.ring, overlay.polygons) : null),
    [overlay, siteBuilding],
  );

  const pickBuilding = useCallback((building: BuildingFeat) => {
    setSiteId(building.id);
    setPicking(false);
  }, []);

  return {
    stormMm,
    computing: Boolean(on && field && !result),
    noTerrain: on && !field,
    result,
    picking,
    site,
    siteId,
    siteRing: siteBuilding?.ring ?? null,
    flood: overlay,
    siteFlooded,
    setStormMm,
    setPicking,
    pickBuilding,
  };
}
