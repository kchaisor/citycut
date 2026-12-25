import { useId } from "react";
import { getColour } from "../lib/colours";
import { screenDashPx, screenPx } from "../lib/lineweights";
import { svgPolyline } from "../lib/svgPlan";
import { PEDSHED_BUFFER_M, WALK_RADIUS_M, type WalkabilityResult } from "../lib/walkability";

type Ready = Extract<WalkabilityResult, { status: "ready" }>;

const REACH_OPACITY = 0.42;
const JUNCTION_R_M = 4;

function reachedPath(result: Ready): string {
  return result.reached.map((segment) => svgPolyline(segment, false)).join(" ");
}

export function WalkPlanReach({ result }: { result: Ready }) {
  const clipId = useId();
  const [cx, cy] = [result.centre[0], -result.centre[1]];
  const d = reachedPath(result);
  return (
    <g data-walk-reach="true" aria-hidden="true">
      <clipPath id={clipId}>
        <circle cx={cx} cy={cy} r={WALK_RADIUS_M} />
      </clipPath>
      <g clipPath={`url(#${clipId})`} opacity={REACH_OPACITY}>
        <path
          d={d}
          fill="none"
          stroke={getColour("--walk-reach")}
          strokeWidth={PEDSHED_BUFFER_M * 2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </g>
  );
}

export function WalkPlanMarks({ result }: { result: Ready }) {
  const ink = getColour("--walk-circle");
  const [cx, cy] = [result.centre[0], -result.centre[1]];
  return (
    <g data-walk-marks="true" aria-hidden="true">
      <path
        d={reachedPath(result)}
        fill="none"
        stroke={getColour("--walk-street")}
        strokeWidth={screenPx(0.5)}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx={cx}
        cy={cy}
        r={WALK_RADIUS_M}
        fill="none"
        stroke={ink}
        strokeWidth={screenPx(0.35)}
        strokeDasharray={`${screenDashPx(2)} ${screenDashPx(1.5)}`}
        vectorEffect="non-scaling-stroke"
      />
      {result.junctions.map((junction, index) => (
        <circle
          key={index}
          data-walk-junction={junction.ways >= 4 ? "4" : "3"}
          cx={junction.at[0]}
          cy={-junction.at[1]}
          r={JUNCTION_R_M}
          fill={getColour(junction.ways >= 4 ? "--walk-junction-4" : "--walk-junction-3")}
          stroke={getColour("--walk-circle")}
          strokeWidth={screenPx(0.1)}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <circle cx={cx} cy={cy} r={JUNCTION_R_M * 1.6} fill={ink} />
    </g>
  );
}
