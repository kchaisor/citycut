import { useCallback, useEffect, useMemo, useState } from "react";
import type { BuildingFeat, CityModel, Pt } from "../../types";
import {
  computeProtectedView,
  viewSiteLimit,
  type ProtectLevel,
  type ProtectedView,
  type ViewSiteLimit,
} from "../../lib/protectedViews";

export type ViewPicking = "viewer" | "landmark" | "site" | null;

export type ProtectedViewState = {
  viewer: Pt | null;
  landmarkId: number | null;
  siteId: number | null;
  picking: ViewPicking;
  level: ProtectLevel;
  view: ProtectedView | null;
  site: ViewSiteLimit | null;
  setPicking: (picking: ViewPicking) => void;
  setLevel: (level: ProtectLevel) => void;
  pick: (at: Pt, building: BuildingFeat | null) => void;
  clear: () => void;
};

export function useProtectedView(model: CityModel, on: boolean): ProtectedViewState {
  const [viewer, setViewer] = useState<Pt | null>(null);
  const [landmarkId, setLandmarkId] = useState<number | null>(null);
  const [siteId, setSiteId] = useState<number | null>(null);
  const [picking, setPicking] = useState<ViewPicking>(null);
  const [level, setLevel] = useState<ProtectLevel>("whole");

  const clear = useCallback(() => {
    setViewer(null);
    setLandmarkId(null);
    setSiteId(null);
    setPicking(null);
  }, []);

  useEffect(clear, [model.center.lat, model.center.lon, model.sideM, clear]);

  useEffect(() => {
    if (!on) setPicking(null);
  }, [on]);

  const pick = useCallback(
    (at: Pt, building: BuildingFeat | null) => {
      if (picking === "viewer") {
        setViewer(at);
        setPicking(landmarkId === null ? "landmark" : null);
      } else if (building && picking === "landmark") {
        setLandmarkId(building.id);
        setPicking(null);
      } else if (building && picking === "site") {
        setSiteId(building.id);
        setPicking(null);
      }
    },
    [picking, landmarkId],
  );

  const byId = useMemo(() => new Map(model.buildings.map((b) => [b.id, b])), [model.buildings]);
  const landmark = landmarkId === null ? undefined : byId.get(landmarkId);
  const view = useMemo(
    () => (on && viewer && landmark ? computeProtectedView(model, viewer, landmark, level) : null),
    [on, viewer, landmark, level, model],
  );
  const siteBuilding = siteId === null ? undefined : byId.get(siteId);
  const site = useMemo(
    () => (view?.status === "ready" && siteBuilding ? viewSiteLimit(model, view, siteBuilding) : null),
    [view, siteBuilding, model],
  );

  return { viewer, landmarkId, siteId, picking, level, view, site, setPicking, setLevel, pick, clear };
}
