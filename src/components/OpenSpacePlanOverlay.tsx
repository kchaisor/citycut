import { memo } from "react";
import { getColour, type ColourKey } from "../lib/colours";
import { screenPx } from "../lib/lineweights";
import { svgPolyline } from "../lib/svgPlan";
import type { Isovist, OpenSpaceResult } from "../lib/openSpace";

export const OPEN_BAND_KEYS: readonly ColourKey[] = ["--open-band-0", "--open-band-1", "--open-band-2", "--open-band-3", "--open-band-4"];

const HEAT_OPACITY = 0.62;
const SPOT_R_M = 2.5;
const SPOT_FILL_OPACITY = 0.08;

export const OpenSpaceHeat = memo(function OpenSpaceHeat({ result }: { result: OpenSpaceResult }) {
  const s = result.stepM;
  const paths = OPEN_BAND_KEYS.map(() => [] as string[]);
  result.points.forEach((p, i) => {
    paths[result.bandOf[i]!]!.push(`M${(p[0] - s / 2).toFixed(1)} ${(-p[1] - s / 2).toFixed(1)}h${s}v${s}h${-s}z`);
  });
  return (
    <g data-open-space="heat" aria-hidden="true" opacity={HEAT_OPACITY}>
      {paths.map((d, band) =>
        d.length > 0 ? <path key={band} data-open-band={band} d={d.join("")} fill={getColour(OPEN_BAND_KEYS[band]!)} /> : null,
      )}
    </g>
  );
});

export function OpenSpaceSpot({ spot }: { spot: Isovist }) {
  const ink = getColour("--open-spot");
  return (
    <g data-open-space="spot" aria-hidden="true">
      <path
        d={svgPolyline(spot.ends, true)}
        fill={ink}
        fillOpacity={SPOT_FILL_OPACITY}
        stroke={ink}
        strokeWidth={screenPx(0.35)}
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={spot.at[0]} cy={-spot.at[1]} r={SPOT_R_M} fill={ink} />
    </g>
  );
}
