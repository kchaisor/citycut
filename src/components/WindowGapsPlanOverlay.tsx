import { getColour, type ColourKey } from "../lib/colours";
import { heliodonLabelFontMetres } from "../lib/heliodonDiagram";
import { screenPx } from "../lib/lineweights";
import { svgPolyline } from "../lib/svgPlan";
import { gapBandIndex, type GapPiece, type GapStandard, type WindowGapsResult } from "../lib/windowGaps";

export const GAP_BAND_KEYS: readonly ColourKey[] = ["--gap-band-0", "--gap-band-1", "--gap-band-2", "--gap-band-3", "--gap-band-4"];

const GAP_LINE_OPACITY = 0.55;

export function gapColourKey(piece: Pick<GapPiece, "gapM" | "below">, standard: GapStandard): ColourKey {
  const band = gapBandIndex(piece, standard);
  if (band === null) return "--gap-open";
  if (standard === "adg") return band === 0 ? GAP_BAND_KEYS[0]! : GAP_BAND_KEYS[GAP_BAND_KEYS.length - 1]!;
  return GAP_BAND_KEYS[band]!;
}

function segmentsPath(segments: readonly [GapPiece["a"], GapPiece["a"]][]): string {
  return segments.map(([a, b]) => svgPolyline([a, b], false)).join(" ");
}

function formatGap(m: number): string {
  return `${m.toFixed(1)} m`;
}

export function WindowGapsPlanOverlay({
  result,
  picked,
  planScale,
}: {
  result: WindowGapsResult;
  picked: number | null;
  planScale: number;
}) {
  const walls = new Map<ColourKey, [GapPiece["a"], GapPiece["a"]][]>();
  const gaps = new Map<ColourKey, [GapPiece["a"], GapPiece["a"]][]>();
  for (const piece of result.pieces) {
    const key = gapColourKey(piece, result.standard);
    if (!walls.has(key)) walls.set(key, []);
    walls.get(key)!.push([piece.a, piece.b]);
    if (piece.hit) {
      if (!gaps.has(key)) gaps.set(key, []);
      gaps.get(key)!.push([piece.mid, piece.hit]);
    }
  }
  const ink = getColour("--gap-pick");
  const fontSize = heliodonLabelFontMetres(planScale, 5);
  const pick = picked !== null ? result.pieces[picked] : null;
  const labelled = pick && pick.gapM !== null && !result.labelled.includes(pick) ? [...result.labelled, pick] : result.labelled;
  return (
    <g data-window-gaps="true" aria-hidden="true">
      <g opacity={GAP_LINE_OPACITY}>
        {[...gaps].map(([key, segments]) => (
          <path
            key={key}
            data-gap-lines={key}
            d={segmentsPath(segments)}
            fill="none"
            stroke={getColour(key)}
            strokeWidth={screenPx(0.13)}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
      {[...walls].map(([key, segments]) => (
        <path
          key={key}
          data-gap-walls={key}
          d={segmentsPath(segments)}
          fill="none"
          stroke={getColour(key)}
          strokeWidth={screenPx(key === "--gap-open" ? 0.25 : 0.7)}
          strokeLinecap="butt"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {pick ? (
        <path
          data-gap-picked="true"
          d={segmentsPath(pick.hit ? [[pick.a, pick.b], [pick.mid, pick.hit]] : [[pick.a, pick.b]])}
          fill="none"
          stroke={ink}
          strokeWidth={screenPx(0.5)}
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      {labelled.map((piece, index) => (
        <text
          key={index}
          data-gap-label="true"
          x={(piece.mid[0] + piece.hit![0]) / 2}
          y={-(piece.mid[1] + piece.hit![1]) / 2}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={fontSize}
          fill={ink}
          fontWeight={600}
          style={{ fontFamily: "var(--sans)" }}
        >
          {formatGap(piece.gapM!)}
        </text>
      ))}
    </g>
  );
}
