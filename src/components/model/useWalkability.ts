import { useCallback, useEffect, useMemo, useState } from "react";
import type { BuildingFeat, CityModel, Pt } from "../../types";
import { useThroughMovement, type ThroughMovement, type ThroughRadius } from "./useThroughMovement";
import {
  WALK_RADIUS_M,
  clampWalkRadius,
  clampWalkSite,
  computeWalkability,
  maxWalkRadiusAt,
  ringCentroid,
  type WalkSite,
  type WalkabilityResult,
} from "../../lib/walkability";

const CENTRE: WalkSite = { kind: "centre", at: [0, 0] };

export type Walkability = {
  site: WalkSite;
  siteLabel: string;
  radiusM: number;
  maxRadiusM: number;
  picking: boolean;
  result: WalkabilityResult | null;
  setPicking: (on: boolean) => void;
  setRadiusM: (radiusM: number) => void;
  pickBuilding: (building: BuildingFeat) => void;
  moveSite: (at: Pt) => void;
  resetSite: () => void;
  throughOn: boolean;
  throughRadius: ThroughRadius;
  through: ThroughMovement;
  setThroughOn: (on: boolean) => void;
  setThroughRadius: (radius: ThroughRadius) => void;
};

export function useWalkability(model: CityModel, on: boolean): Walkability {
  const [site, setSite] = useState<WalkSite>(CENTRE);
  const [radiusM, setRadius] = useState(WALK_RADIUS_M);
  const [picking, setPicking] = useState(false);
  const [throughOn, setThroughOn] = useState(false);
  const [throughRadius, setThroughRadius] = useState<ThroughRadius>("cut");

  useEffect(() => {
    setSite(CENTRE);
    setPicking(false);
  }, [model.center.lat, model.center.lon, model.sideM]);

  useEffect(() => {
    if (!on) setPicking(false);
  }, [on]);

  const result = useMemo(() => (on ? computeWalkability(model, site, radiusM) : null), [model, on, site, radiusM]);

  const pickBuilding = useCallback((building: BuildingFeat) => {
    setSite({ kind: "building", buildingId: building.id, at: ringCentroid(building.ring), ring: building.ring });
    setPicking(false);
  }, []);

  const moveSite = useCallback(
    (at: Pt) => setSite({ kind: "centre", at: clampWalkSite(model, at, radiusM) }),
    [model, radiusM],
  );

  const setRadiusM = useCallback(
    (next: number) => {
      const r = clampWalkRadius(next);
      setRadius(r);
      setSite((current) => (current.kind === "centre" ? { ...current, at: clampWalkSite(model, current.at, r) } : current));
    },
    [model],
  );

  const resetSite = useCallback(() => {
    setSite(CENTRE);
    setPicking(false);
  }, []);

  const moved = site.at[0] !== 0 || site.at[1] !== 0;
  const siteLabel = site.kind === "building" ? "Picked building" : moved ? "Moved on plan" : "Cut centre";
  const maxRadiusM = maxWalkRadiusAt(model, site.kind === "building" ? site.at : CENTRE.at);

  const through = useThroughMovement(model, on && throughOn, throughRadius, site.at, radiusM);

  return {
    site,
    siteLabel,
    radiusM,
    maxRadiusM,
    picking,
    result,
    setPicking,
    setRadiusM,
    pickBuilding,
    moveSite,
    resetSite,
    throughOn,
    throughRadius,
    through,
    setThroughOn,
    setThroughRadius,
  };
}
