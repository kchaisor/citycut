import type { RefObject } from "react";
import { getColour, type ColourKey } from "../lib/colours";
import { screenPx } from "../lib/lineweights";
import { THROUGH_STEPS, type ThroughPiece, type ThroughResult } from "../lib/streetNetwork";
import { svgPolyline } from "../lib/svgPlan";
import type { WalkabilityResult } from "../lib/walkability";
import type { Pt } from "../types";
import { WalkPlanMarks } from "./WalkPlanOverlay";

export type ThroughOnPlan = { result: ThroughResult; circle: boolean };

export type WalkOnPlan = Extract<WalkabilityResult, { status: "ready" }>;

export const THROUGH_BANDS: readonly ColourKey[] = ["--through-0", "--through-1", "--through-2", "--through-3"];

const SHADE_OPACITY = 0.72;
const STEP_PX = [0.35, 0.6, 1, 1.5];

function path(pieces: readonly ThroughPiece[]): string {
  return pieces.map((piece) => svgPolyline(piece.line, false)).join(" ");
}

export function ThroughPlanOverlay({ result, framePathD }: { result: ThroughResult; framePathD: string }) {
  const steps: ThroughPiece[][] = Array.from({ length: THROUGH_STEPS }, () => []);
  const edge: ThroughPiece[] = [];
  for (const piece of result.pieces) (piece.counted ? steps[piece.step]! : edge).push(piece);
  return (
    <g data-through="true" aria-hidden="true">
      <path d={framePathD} fill={getColour("--through-shade")} opacity={SHADE_OPACITY} stroke="none" />
      <path
        data-through-edge="true"
        d={path(edge)}
        fill="none"
        stroke={getColour("--through-edge")}
        strokeWidth={screenPx(STEP_PX[0]!)}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {steps.map((pieces, step) => (
        <path
          key={step}
          data-through-step={step}
          d={path(pieces)}
          fill="none"
          stroke={getColour(THROUGH_BANDS[step]!)}
          strokeWidth={screenPx(STEP_PX[step]!)}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  );
}

export function WalkPlanTop({
  walk,
  through,
  svgRef,
  onMove,
  framePathD,
}: {
  walk: WalkOnPlan | null;
  through?: ThroughOnPlan | null;
  svgRef: RefObject<SVGSVGElement | null>;
  onMove?: ((at: Pt) => void) | null;
  framePathD: string;
}) {
  return (
    <>
      {through ? <ThroughPlanOverlay result={through.result} framePathD={framePathD} /> : null}
      {walk && (!through || through.circle) ? (
        <WalkPlanMarks result={walk} svgRef={svgRef} onMove={onMove} ringOnly={Boolean(through)} />
      ) : null}
    </>
  );
}
