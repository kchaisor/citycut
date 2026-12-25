import { useCallback, useEffect, useMemo, useState } from "react";
import type { CityModel, Pt } from "../../types";
import { defaultGapStandard, measureWindowGaps, type GapStandard, type WindowGapsResult } from "../../lib/windowGaps";

const PICK_REACH_M = 4;

export type WindowGaps = {
  standard: GapStandard;
  result: WindowGapsResult | null;
  picked: number | null;
  setStandard: (standard: GapStandard) => void;
  pickAt: (at: Pt) => void;
  clearPick: () => void;
};

function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
}

export function nearestGapPiece(result: WindowGapsResult, at: Pt, reachM = PICK_REACH_M): number | null {
  let best: number | null = null;
  let bestD = reachM;
  result.pieces.forEach((piece, index) => {
    const d = distToSegment(at, piece.a, piece.b);
    if (d <= bestD) {
      bestD = d;
      best = index;
    }
  });
  return best;
}

export function useWindowGaps(model: CityModel, on: boolean): WindowGaps {
  const [standard, setStandardState] = useState<GapStandard>(() => defaultGapStandard(model.region));
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    setStandardState(defaultGapStandard(model.region));
    setPicked(null);
  }, [model.center.lat, model.center.lon, model.sideM, model.region]);

  const buildings = useMemo(
    () => model.buildings.filter((building) => !building.importedMassingShadowCaster),
    [model.buildings],
  );

  const result = useMemo(() => (on ? measureWindowGaps(buildings, standard) : null), [buildings, on, standard]);

  useEffect(() => {
    setPicked(null);
  }, [result]);

  const pickAt = useCallback((at: Pt) => setPicked(result ? nearestGapPiece(result, at) : null), [result]);
  const clearPick = useCallback(() => setPicked(null), []);
  const setStandard = useCallback((next: GapStandard) => setStandardState(next), []);

  return { standard, result, picked, setStandard, pickAt, clearPick };
}
