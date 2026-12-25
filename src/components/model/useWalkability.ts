import { useCallback, useEffect, useMemo, useState } from "react";
import type { BuildingFeat, CityModel } from "../../types";
import { computeWalkability, ringCentroid, type WalkSite, type WalkabilityResult } from "../../lib/walkability";

const CENTRE: WalkSite = { kind: "centre", at: [0, 0] };

export type Walkability = {
  site: WalkSite;
  siteLabel: string;
  picking: boolean;
  result: WalkabilityResult | null;
  setPicking: (on: boolean) => void;
  pickBuilding: (building: BuildingFeat) => void;
  resetSite: () => void;
};

export function useWalkability(model: CityModel, on: boolean): Walkability {
  const [site, setSite] = useState<WalkSite>(CENTRE);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    setSite(CENTRE);
    setPicking(false);
  }, [model.center.lat, model.center.lon, model.sideM]);

  useEffect(() => {
    if (!on) setPicking(false);
  }, [on]);

  const result = useMemo(() => (on ? computeWalkability(model, site) : null), [model, on, site]);

  const pickBuilding = useCallback((building: BuildingFeat) => {
    setSite({ kind: "building", buildingId: building.id, at: ringCentroid(building.ring), ring: building.ring });
    setPicking(false);
  }, []);

  const resetSite = useCallback(() => {
    setSite(CENTRE);
    setPicking(false);
  }, []);

  const siteLabel = site.kind === "centre" ? "Cut centre" : "Picked building";

  return { site, siteLabel, picking, result, setPicking, pickBuilding, resetSite };
}
