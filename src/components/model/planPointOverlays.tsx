import type { ReactNode } from "react";
import type { Pt } from "../../types";
import { HeatStressMap, HeatStressSpot } from "../HeatStressPlanOverlay";
import { OpenSpaceHeat, OpenSpaceSpot } from "../OpenSpacePlanOverlay";
import type { HeatStress } from "./useHeatStress";
import type { OpenSpace } from "./useOpenSpace";

export type PlanPointTools = { openSpace: OpenSpace | null; heatStress: HeatStress | null };

export function planGroundOverlay({ openSpace, heatStress }: PlanPointTools): ReactNode {
  return (
    <>
      {openSpace?.result ? <OpenSpaceHeat result={openSpace.result} /> : null}
      {heatStress?.result ? <HeatStressMap result={heatStress.result} /> : null}
      {openSpace?.spot ? <OpenSpaceSpot spot={openSpace.spot} /> : null}
      {heatStress?.spot ? <HeatStressSpot spot={heatStress.spot} /> : null}
    </>
  );
}

export function planPointPick({ openSpace, heatStress }: PlanPointTools): ((at: Pt) => void) | null {
  if (openSpace?.picking) return openSpace.pickAt;
  if (heatStress?.picking) return heatStress.pickAt;
  return null;
}
