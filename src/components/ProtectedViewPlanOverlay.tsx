import { useId } from "react";
import { getColour } from "../lib/colours";
import { heliodonLabelFontMetres } from "../lib/heliodonDiagram";
import { screenPx } from "../lib/lineweights";
import { viewConeRing } from "../lib/protectedViews";
import { svgPolyline, svgRings } from "../lib/svgPlan";
import { vistaFrame } from "../lib/vistas";
import type { CityModel } from "../types";
import type { Vistas } from "./model/useVistas";
import { VistasPlanOverlay } from "./VistasPlanOverlay";

const CONE_OPACITY = 0.28;
const BREAK_OPACITY = 0.85;
const VIEWER_R_M = 6;
const LABELLED = 3;
const DIM_VISTAS = 0.35;

export function ProtectedViewPlan({ vistas, model, planScale }: { vistas: Vistas; model: CityModel; planScale: number }) {
  const { view, viewer, landmarkId } = vistas.protect;
  const edge = getColour("--protect-edge");
  const ready = view?.status === "ready" ? view : null;
  const byId = new Map(model.buildings.map((b) => [b.id, b]));
  const landmark = landmarkId === null ? undefined : byId.get(landmarkId);
  const fontSize = heliodonLabelFontMetres(planScale, 6);
  const clipId = useId();
  const frame = vistaFrame(model);
  return (
    <g data-protected-view="true" aria-hidden="true">
      <clipPath id={clipId}>
        {frame.shape === "circle" ? (
          <circle cx={0} cy={0} r={frame.halfW} />
        ) : (
          <rect x={-frame.halfW} y={-frame.halfH} width={frame.halfW * 2} height={frame.halfH * 2} />
        )}
      </clipPath>
      {ready ? (
        <path
          clipPath={`url(#${clipId})`}
          data-protect-cone="true"
          d={svgPolyline(viewConeRing(ready, model.sideM * 1.5), true)}
          fill={getColour("--protect-cone")}
          fillOpacity={CONE_OPACITY}
          stroke={edge}
          strokeWidth={screenPx(0.35)}
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      {ready?.breaks.map((b) => {
        const building = byId.get(b.buildingId);
        if (!building) return null;
        return (
          <path
            key={b.buildingId}
            data-protect-break={b.part}
            d={svgRings([building.ring, ...building.holes])}
            fill={getColour(b.part === "front" ? "--protect-front" : "--protect-behind")}
            fillOpacity={BREAK_OPACITY}
            fillRule="evenodd"
            stroke="none"
          />
        );
      })}
      {landmark ? (
        <path
          data-protect-landmark="true"
          d={svgRings([landmark.ring, ...landmark.holes])}
          fill="none"
          stroke={getColour("--protect-landmark")}
          strokeWidth={screenPx(1)}
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      {ready?.breaks.slice(0, LABELLED).map((b) => (
        <text
          key={`t${b.buildingId}`}
          data-protect-label="true"
          x={b.at[0]}
          y={-b.at[1]}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={fontSize}
          fill={getColour("--protect-landmark")}
          fontWeight={600}
          style={{ fontFamily: "var(--sans)" }}
        >
          +{Math.round(b.overM)} m
        </text>
      ))}
      {viewer ? <circle data-protect-viewer="true" cx={viewer[0]} cy={-viewer[1]} r={VIEWER_R_M} fill={edge} /> : null}
    </g>
  );
}

export function VistasPlan({
  vistas,
  model,
  landmarkNames,
  planScale,
  paper,
}: {
  vistas: Vistas;
  model: CityModel;
  landmarkNames: ReadonlyMap<number, string>;
  planScale: number;
  paper: string;
}) {
  if (!vistas.result) return null;
  const set = vistas.protect.view?.status === "ready";
  return (
    <>
      <g opacity={set ? DIM_VISTAS : 1}>
        <VistasPlanOverlay
          result={vistas.result}
          buildings={model.buildings}
          areas={model.areas}
          highlight={vistas.highlight}
          landmarkNames={landmarkNames}
          planScale={planScale}
          frame={vistaFrame(model)}
          paper={paper}
        />
      </g>
      <ProtectedViewPlan vistas={vistas} model={model} planScale={planScale} />
    </>
  );
}
