import { useCallback, useEffect, useMemo, useState } from "react";
import type { CityModel, Pt } from "../../types";
import {
  SKY_PICK_REACH_M,
  SKY_WINDOW_HEIGHTS_M,
  skyAllWalls,
  skyScene,
  skySection,
  type SkyAllWalls,
  type SkyScene,
  type SkySection,
} from "../../lib/skyAngle";
import { nearestPiece } from "../../lib/windowGaps";

export type SkyAngle = {
  scene: SkyScene | null;
  windowHeightM: number;
  picking: boolean;
  section: SkySection | null;
  colourAll: boolean;
  allWalls: SkyAllWalls | null;
  setPicking: (on: boolean) => void;
  setWindowHeightM: (m: number) => void;
  setColourAll: (on: boolean) => void;
  pickAt: (at: Pt) => void;
  reset: () => void;
};

export function useSkyAngle(model: CityModel, on: boolean): SkyAngle {
  const [windowHeightM, setWindowHeightM] = useState<number>(SKY_WINDOW_HEIGHTS_M[0]);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [colourAll, setColourAll] = useState(false);

  const scene = useMemo(
    () => (on ? skyScene({ buildings: model.buildings, terrain: model.terrain, sideM: model.sideM }) : null),
    [on, model.buildings, model.terrain, model.sideM],
  );

  useEffect(() => {
    setPicked(null);
    setPicking(false);
  }, [scene]);

  const section = useMemo(
    () => (scene && picked !== null && scene.pieces[picked] ? skySection(scene, picked, windowHeightM) : null),
    [scene, picked, windowHeightM],
  );
  const allWalls = useMemo(
    () => (scene && colourAll ? skyAllWalls(scene, windowHeightM) : null),
    [scene, colourAll, windowHeightM],
  );

  const pickAt = useCallback(
    (at: Pt) => {
      if (!scene) return;
      const hit = nearestPiece(scene.pieces, at, SKY_PICK_REACH_M);
      if (hit === null) return;
      setPicked(hit);
      setPicking(false);
    },
    [scene],
  );
  const reset = useCallback(() => {
    setPicked(null);
    setPicking(false);
  }, []);

  return { scene, windowHeightM, picking, section, colourAll, allWalls, setPicking, setWindowHeightM, setColourAll, pickAt, reset };
}
