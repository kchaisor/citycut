import { useId, useRef, type RefObject } from "react";
import { getColour, type ColourKey } from "../lib/colours";
import { screenDashPx, screenPx } from "../lib/lineweights";
import { clientToGround, svgPolyline } from "../lib/svgPlan";
import type { Pt } from "../types";
import {
  PEDSHED_BUFFER_M,
  WALK_DISTANCE_BANDS,
  walkDistanceBand,
  type WalkPiece,
  type WalkabilityResult,
} from "../lib/walkability";

type Ready = Extract<WalkabilityResult, { status: "ready" }>;

const REACH_OPACITY = 0.5;
const JUNCTION_R_M = 4;
const HANDLE_R_M = 9;

export const WALK_REACH_BANDS: readonly ColourKey[] = ["--walk-reach-0", "--walk-reach-1", "--walk-reach-2", "--walk-reach-3"];

export function piecesPath(pieces: readonly WalkPiece[]): string {
  return pieces.map((piece) => svgPolyline([piece.a, piece.b], false)).join(" ");
}

export function WalkPlanReach({ result }: { result: Ready }) {
  const clipId = useId();
  const [cx, cy] = [result.centre[0], -result.centre[1]];
  const bands: WalkPiece[][] = Array.from({ length: WALK_DISTANCE_BANDS }, () => []);
  for (const piece of result.reached) bands[walkDistanceBand(piece.distM, result.radiusM)]!.push(piece);
  return (
    <g data-walk-reach="true" aria-hidden="true">
      <clipPath id={clipId}>
        <circle cx={cx} cy={cy} r={result.radiusM} />
      </clipPath>
      <g clipPath={`url(#${clipId})`} opacity={REACH_OPACITY}>
        {bands
          .map((pieces, band) => ({ pieces, band }))
          .reverse()
          .map(({ pieces, band }) => (
            <path
              key={band}
              data-walk-band={band}
              d={piecesPath(pieces)}
              fill="none"
              stroke={getColour(WALK_REACH_BANDS[band]!)}
              strokeWidth={PEDSHED_BUFFER_M * 2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
      </g>
    </g>
  );
}

export function WalkPlanMarks({
  result,
  svgRef,
  onMove,
  ringOnly = false,
}: {
  result: Ready;
  svgRef: RefObject<SVGSVGElement | null>;
  onMove?: ((at: Pt) => void) | null;
  ringOnly?: boolean;
}) {
  const ink = getColour("--walk-circle");
  const [cx, cy] = [result.centre[0], -result.centre[1]];
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const frame = useRef<number | null>(null);
  const pending = useRef<Pt | null>(null);
  const flush = () => {
    frame.current = null;
    if (pending.current && onMove) onMove(pending.current);
  };
  return (
    <g data-walk-marks="true">
      {ringOnly ? null : (
        <path
          d={piecesPath(result.reached)}
          fill="none"
          stroke={getColour("--walk-street")}
          strokeWidth={screenPx(0.5)}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          aria-hidden="true"
        />
      )}
      <circle
        cx={cx}
        cy={cy}
        r={result.radiusM}
        fill="none"
        stroke={ink}
        strokeWidth={screenPx(0.35)}
        strokeDasharray={`${screenDashPx(2)} ${screenDashPx(1.5)}`}
        vectorEffect="non-scaling-stroke"
        aria-hidden="true"
      />
      {(ringOnly ? [] : result.junctions).map((junction, index) => (
        <circle
          key={index}
          data-walk-junction={junction.ways >= 4 ? "4" : "3"}
          cx={junction.at[0]}
          cy={-junction.at[1]}
          r={JUNCTION_R_M}
          fill={getColour(junction.ways >= 4 ? "--walk-junction-4" : "--walk-junction-3")}
          stroke={ink}
          strokeWidth={screenPx(0.1)}
          vectorEffect="non-scaling-stroke"
          aria-hidden="true"
        />
      ))}
      <circle
        data-walk-handle="true"
        cx={cx}
        cy={cy}
        r={HANDLE_R_M}
        fill={ink}
        stroke={getColour("--walk-street")}
        strokeWidth={screenPx(0.5)}
        vectorEffect="non-scaling-stroke"
        style={{ cursor: onMove ? "grab" : "default" }}
        role={onMove ? "slider" : undefined}
        aria-label={onMove ? "Walk centre, drag to move" : undefined}
        onPointerDown={(event) => {
          if (!onMove || !svgRef.current) return;
          event.stopPropagation();
          const at = clientToGround(svgRef.current, event.clientX, event.clientY);
          if (!at) return;
          grab.current = { dx: result.centre[0] - at[0], dy: result.centre[1] - at[1] };
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!grab.current || !svgRef.current) return;
          event.stopPropagation();
          const at = clientToGround(svgRef.current, event.clientX, event.clientY);
          if (!at) return;
          pending.current = [at[0] + grab.current.dx, at[1] + grab.current.dy];
          if (frame.current === null) frame.current = requestAnimationFrame(flush);
        }}
        onPointerUp={(event) => {
          if (!grab.current) return;
          event.stopPropagation();
          grab.current = null;
          event.currentTarget.releasePointerCapture?.(event.pointerId);
        }}
      />
    </g>
  );
}
