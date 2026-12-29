import { useMemo, useState } from "react";
import type { CityModel } from "../../types";
import { useProtectedView, type ProtectedViewState } from "./useProtectedView";
import { VISTA_MIN_RUN_M, measureVistas, type VistaTerminator, type VistasResult } from "../../lib/vistas";

export type Vistas = {
  minRunM: number;
  result: VistasResult | null;
  highlight: VistaTerminator | null;
  setMinRunM: (m: number) => void;
  setHighlight: (t: VistaTerminator | null) => void;
  protect: ProtectedViewState;
};

export function useVistas(model: CityModel, on: boolean, landmarkNames: ReadonlyMap<number, string>): Vistas {
  const [minRunM, setMinRunM] = useState<number>(VISTA_MIN_RUN_M);
  const [highlight, setHighlight] = useState<VistaTerminator | null>(null);
  const result = useMemo(
    () => (on ? measureVistas(model, landmarkNames, minRunM) : null),
    [on, model, landmarkNames, minRunM],
  );
  const shown = highlight && result?.top.some((t) => t.buildingId === highlight.buildingId && t.areaId === highlight.areaId) ? highlight : null;
  const protect = useProtectedView(model, on);
  return { minRunM, result, highlight: shown, setMinRunM, setHighlight, protect };
}
