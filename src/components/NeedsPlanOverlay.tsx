import { useId, useState } from "react";
import { getColour, type ColourKey } from "../lib/colours";
import { heliodonLabelFontMetres } from "../lib/heliodonDiagram";
import { screenPx } from "../lib/lineweights";
import { NEEDS_BAND_MINUTES, NEED_LABELS, WALK_M_PER_MIN, needsBand, type NeedId, type NeedsResult, type ReachedPlace } from "../lib/needs";
import type { WalkPiece } from "../lib/walkability";
import { piecesPath } from "./WalkPlanOverlay";

type Ready = Extract<NeedsResult, { status: "ready" }>;

const BAND_OPACITY = 0.45;
const BAND_HALF_WIDTH_M = 30;
const PLACE_R_M = 9;
export const NEEDS_PLACES_DRAWN_PER_NEED = 8;
const SITE_R_M = 11;

export const NEEDS_BAND_KEYS: readonly ColourKey[] = ["--needs-band-0", "--needs-band-1", "--needs-band-2"];

export const NEED_COLOUR_KEYS: Record<NeedId, ColourKey> = {
  food: "--needs-food",
  health: "--needs-health",
  school: "--needs-school",
  childcare: "--needs-childcare",
  park: "--needs-park",
  transport: "--needs-transport",
  shops: "--needs-shops",
};

export function NeedsPlanReach({ result, framePathD }: { result: Ready; framePathD: string }) {
  const clipId = useId();
  const bands: WalkPiece[][] = NEEDS_BAND_MINUTES.map(() => []);
  for (const piece of result.reached) {
    const band = needsBand(piece.distM / WALK_M_PER_MIN);
    if (band < bands.length) bands[band]!.push(piece);
  }
  return (
    <g data-needs-reach="true" aria-hidden="true">
      <clipPath id={clipId}>
        <path d={framePathD} />
      </clipPath>
      <g clipPath={`url(#${clipId})`} opacity={BAND_OPACITY}>
        {bands
          .map((pieces, band) => ({ pieces, band }))
          .reverse()
          .map(({ pieces, band }) => (
            <path
              key={band}
              data-needs-band={band}
              d={piecesPath(pieces)}
              fill="none"
              stroke={getColour(NEEDS_BAND_KEYS[band]!)}
              strokeWidth={BAND_HALF_WIDTH_M * 2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
      </g>
    </g>
  );
}

export function NeedsPlanMarks({
  result,
  framePathD,
  inCut,
  planScale,
}: {
  result: Ready;
  framePathD: string;
  inCut: (place: ReachedPlace) => boolean;
  planScale: number;
}) {
  const clipId = useId();
  const [open, setOpen] = useState<number | null>(null);
  const ink = getColour("--walk-circle");
  const drawn = new Map<NeedId, number>();
  const shown = result.places.filter((place) => {
    if (place.minutes > NEEDS_BAND_MINUTES[NEEDS_BAND_MINUTES.length - 1]! || !inCut(place)) return false;
    const count = drawn.get(place.need) ?? 0;
    if (count >= NEEDS_PLACES_DRAWN_PER_NEED) return false;
    drawn.set(place.need, count + 1);
    return true;
  });
  const picked = open != null ? shown[open] : null;
  return (
    <g data-needs-marks="true">
      <clipPath id={clipId}>
        <path d={framePathD} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        {shown.map((place, index) => (
          <circle
            key={index}
            data-needs-place={place.need}
            cx={place.at[0]}
            cy={-place.at[1]}
            r={PLACE_R_M}
            fill={getColour(NEED_COLOUR_KEYS[place.need])}
            stroke={ink}
            strokeWidth={screenPx(0.15)}
            vectorEffect="non-scaling-stroke"
            style={{ cursor: "pointer" }}
            role="button"
            aria-label={`${NEED_LABELS[place.need]}: ${place.name}, ${Math.round(place.minutes)} min walk`}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              setOpen(open === index ? null : index);
            }}
          >
            <title>{`${place.name} · ${Math.round(place.minutes)} min`}</title>
          </circle>
        ))}
      </g>
      <circle
        data-needs-site="true"
        cx={result.centre[0]}
        cy={-result.centre[1]}
        r={SITE_R_M}
        fill={ink}
        stroke={getColour("--needs-band-0")}
        strokeWidth={screenPx(0.5)}
        vectorEffect="non-scaling-stroke"
        aria-hidden="true"
      />
      {picked ? (
        <text
          data-needs-label="true"
          x={picked.at[0] + PLACE_R_M * 1.6}
          y={-picked.at[1]}
          fontSize={heliodonLabelFontMetres(planScale, 7)}
          fill={getColour("--landmark-label")}
          stroke={getColour("--landmark-label-halo")}
          strokeWidth={heliodonLabelFontMetres(planScale, 2)}
          strokeLinejoin="round"
          paintOrder="stroke"
          dominantBaseline="central"
        >
          {`${picked.name} · ${Math.round(picked.minutes)} min`}
        </text>
      ) : null}
    </g>
  );
}
