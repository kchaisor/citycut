import { useCallback, useEffect, useMemo, useState } from "react";
import type { CityModel, Pt } from "../../types";
import { OPEN_REACH_M, isovist, measureOpenSpace, openSpaceScene, type Isovist, type OpenSpaceResult } from "../../lib/openSpace";

export type OpenSpace = {
  reachM: number;
  result: OpenSpaceResult | null;
  picking: boolean;
  spot: Isovist | null;
  setReachM: (m: number) => void;
  setPicking: (on: boolean) => void;
  pickAt: (at: Pt) => void;
  reset: () => void;
};

export function useOpenSpace(model: CityModel, on: boolean): OpenSpace {
  const [reachM, setReachM] = useState<number>(OPEN_REACH_M);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Pt | null>(null);
  const scene = useMemo(() => (on ? openSpaceScene(model.buildings) : null), [on, model.buildings]);
  const result = useMemo(
    () => (scene ? measureOpenSpace(model, reachM, scene) : null),
    [scene, model.sideM, model.widthM, model.heightM, model.frameShape, reachM],
  );
  useEffect(() => {
    setPicked(null);
    setPicking(false);
  }, [scene]);
  const spot = useMemo(() => (scene && picked ? isovist(scene, picked, reachM) : null), [scene, picked, reachM]);
  const pickAt = useCallback(
    (at: Pt) => {
      if (!scene || !isovist(scene, at, reachM)) return;
      setPicked(at);
      setPicking(false);
    },
    [scene, reachM],
  );
  const reset = useCallback(() => {
    setPicked(null);
    setPicking(false);
  }, []);
  return { reachM, result, picking, spot, setReachM, setPicking, pickAt, reset };
}
