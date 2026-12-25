import { useCallback, useEffect, useMemo, useState } from "react";
import type { BuildingFeat, CityModel } from "../../types";
import { computeNeeds, type NeedsResult } from "../../lib/needs";
import { loadNeedsData, type NeedsData } from "../../lib/needsSources";
import { detectRegion } from "../../lib/region";
import { ringCentroid, type WalkSite } from "../../lib/walkability";

const CENTRE: WalkSite = { kind: "centre", at: [0, 0] };

export type NeedsLoad =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "failed"; message: string }
  | { state: "ready"; data: NeedsData };

export type Needs = {
  site: WalkSite;
  siteLabel: string;
  inState: boolean;
  picking: boolean;
  load: NeedsLoad;
  result: NeedsResult | null;
  setPicking: (on: boolean) => void;
  pickBuilding: (building: BuildingFeat) => void;
  resetSite: () => void;
  retry: () => void;
};

export function useNeeds(model: CityModel, on: boolean): Needs {
  const [site, setSite] = useState<WalkSite>(CENTRE);
  const [picking, setPicking] = useState(false);
  const [load, setLoad] = useState<NeedsLoad>({ state: "idle" });
  const [attempt, setAttempt] = useState(0);
  const { lat, lon } = model.center;
  const region = useMemo(() => model.region ?? detectRegion({ lat, lon }).region, [model.region, lat, lon]);

  useEffect(() => {
    setSite(CENTRE);
    setPicking(false);
  }, [lat, lon, model.sideM]);

  useEffect(() => {
    if (!on) setPicking(false);
  }, [on]);

  const [sx, sy] = site.at;
  useEffect(() => {
    if (!on) return;
    const controller = new AbortController();
    setLoad({ state: "loading" });
    loadNeedsData({ lat, lon }, region, [sx, sy], controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setLoad({ state: "ready", data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoad({ state: "failed", message: error instanceof Error ? error.message : "The data didn't load." });
      });
    return () => controller.abort();
  }, [on, lat, lon, region, sx, sy, attempt]);

  const result = useMemo(
    () =>
      on && load.state === "ready"
        ? computeNeeds(load.data.roads, site, load.data.places, load.data.unavailable, load.data.notes)
        : null,
    [on, load, site],
  );

  const pickBuilding = useCallback((building: BuildingFeat) => {
    setSite({ kind: "building", buildingId: building.id, at: ringCentroid(building.ring), ring: building.ring });
    setPicking(false);
  }, []);

  const resetSite = useCallback(() => {
    setSite(CENTRE);
    setPicking(false);
  }, []);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const siteLabel = site.kind === "building" ? "Picked building" : "Cut centre";
  const inState = region !== null;

  return { site, siteLabel, inState, picking, load, result, setPicking, pickBuilding, resetSite, retry };
}
