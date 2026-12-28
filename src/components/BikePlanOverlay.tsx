import { useId } from "react";
import { BIKE_TYPES, BIKE_TYPE_LABELS, type BikeType } from "../lib/bikeLinks";
import { getColour, type ColourKey } from "../lib/colours";
import { heliodonLabelFontMetres } from "../lib/heliodonDiagram";
import { screenDashPx, screenPx } from "../lib/lineweights";
import { svgPolyline } from "../lib/svgPlan";
import type { BikeLoad } from "./model/useBikeLinks";

type Ready = Extract<BikeLoad, { state: "ready" }>;

export const BIKE_COLOUR_KEYS: Record<BikeType, ColourKey> = {
  path: "--bike-path",
  protected: "--bike-protected",
  painted: "--bike-painted",
  shared: "--bike-shared",
};

const BIKE_LINE_MM: Record<BikeType, number> = { path: 0.7, protected: 0.7, painted: 0.5, shared: 0.4 };

export function BikePlanOverlay({ load, framePathD, planScale }: { load: Ready; framePathD: string; planScale: number }) {
  const clipId = useId();
  const { data, result } = load;
  const font = heliodonLabelFontMetres(planScale, 7);
  return (
    <g data-bike-links="true">
      <clipPath id={clipId}>
        <path d={framePathD} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        {result.missingRoads.map((line, index) => (
          <path
            key={`m${index}`}
            data-bike-missing="true"
            d={svgPolyline(line, false)}
            fill="none"
            stroke={getColour("--bike-road-missing")}
            strokeWidth={screenPx(0.9)}
            strokeDasharray={`${screenDashPx(2)} ${screenDashPx(1.2)}`}
            vectorEffect="non-scaling-stroke"
            aria-hidden="true"
          />
        ))}
        {BIKE_TYPES.map((type) => (
          <path
            key={type}
            data-bike-type={type}
            d={data.segs
              .filter((seg) => seg.type === type)
              .map((seg) => svgPolyline(seg.line, false))
              .join(" ")}
            fill="none"
            stroke={getColour(BIKE_COLOUR_KEYS[type])}
            strokeWidth={screenPx(BIKE_LINE_MM[type])}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            aria-label={BIKE_TYPE_LABELS[type]}
          />
        ))}
        {result.breaks.map((gap, index) => (
          <path
            key={`g${index}`}
            data-bike-break="true"
            d={svgPolyline([gap.a, gap.b], false)}
            fill="none"
            stroke={getColour("--bike-gap")}
            strokeWidth={screenPx(1)}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            aria-label={`Break of ${Math.round(gap.lengthM)} m`}
          />
        ))}
        {result.breaks.map((gap, index) => (
          <text
            key={`t${index}`}
            x={(gap.a[0] + gap.b[0]) / 2}
            y={-(gap.a[1] + gap.b[1]) / 2 - font}
            fontSize={font}
            textAnchor="middle"
            fill={getColour("--bike-gap")}
            stroke={getColour("--landmark-label-halo")}
            strokeWidth={font / 3}
            paintOrder="stroke"
            aria-hidden="true"
          >
            {`${Math.round(gap.lengthM)} m`}
          </text>
        ))}
      </g>
    </g>
  );
}
