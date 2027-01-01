import { memo } from "react";
import { getColour, type ColourKey } from "../lib/colours";
import { heatRampPosition, type HeatResult, type HeatSpot } from "../lib/heatStress";

export const HEAT_BAND_KEYS: readonly ColourKey[] = ["--heat-band-0", "--heat-band-1", "--heat-band-2", "--heat-band-3", "--heat-band-4"];

const MAP_OPACITY = 0.66;
const SPOT_R_M = 2.5;


export const HeatStressMap = memo(function HeatStressMap({ result }: { result: HeatResult }) {
  const s = result.stepM;
  const byDegree = new Map<number, string[]>();
  result.points.forEach((p, i) => {
    const degree = Math.round(result.utciC[i]!);
    const list = byDegree.get(degree) ?? [];
    list.push(`M${(p[0] - s / 2).toFixed(1)} ${(-p[1] - s / 2).toFixed(1)}h${s}v${s}h${-s}z`);
    byDegree.set(degree, list);
  });
  return (
    <g data-heat-stress="map" aria-hidden="true" opacity={MAP_OPACITY}>
      {[...byDegree.entries()].map(([degree, d]) => {
        const { band, t } = heatRampPosition(degree);
        const next = HEAT_BAND_KEYS[Math.min(band + 1, HEAT_BAND_KEYS.length - 1)]!;
        const shape = d.join("");
        return (
          <g key={degree} data-heat-utci={degree}>
            <path d={shape} fill={getColour(HEAT_BAND_KEYS[band]!)} />
            {t > 0 ? <path d={shape} fill={getColour(next)} fillOpacity={t} /> : null}
          </g>
        );
      })}
    </g>
  );
});

export function HeatStressSpot({ spot }: { spot: HeatSpot }) {
  return (
    <g data-heat-stress="spot" aria-hidden="true">
      <circle cx={spot.at[0]} cy={-spot.at[1]} r={SPOT_R_M} fill={getColour("--heat-spot")} />
    </g>
  );
}
