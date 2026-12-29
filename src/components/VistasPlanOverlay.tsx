import { getColour, type ColourKey } from "../lib/colours";
import { heliodonLabelFontMetres } from "../lib/heliodonDiagram";
import { screenDashPx, screenPx } from "../lib/lineweights";
import { svgPolyline, svgRings } from "../lib/svgPlan";
import type { Vista, VistaFrame, VistaKind, VistaTerminator, VistasResult } from "../lib/vistas";
import type { AreaFeat, BuildingFeat, Pt } from "../types";

export const VISTA_KEYS: Record<VistaKind, ColourKey> = {
  landmark: "--vista-landmark",
  building: "--vista-building",
  park: "--vista-park",
  leaves: "--vista-leaves",
};

const HEAD_M = 14;
const FILL_OPACITY = 0.7;
const WASH_OPACITY = 0.6;

function arrowHead(v: Vista): string {
  const dx = v.to[0] - v.from[0];
  const dy = v.to[1] - v.from[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const back: Pt = [v.to[0] - ux * HEAD_M, v.to[1] - uy * HEAD_M];
  const left: Pt = [back[0] - uy * HEAD_M * 0.5, back[1] + ux * HEAD_M * 0.5];
  const right: Pt = [back[0] + uy * HEAD_M * 0.5, back[1] - ux * HEAD_M * 0.5];
  return svgPolyline([left, v.to, right], false);
}

function isHighlighted(v: Vista, h: VistaTerminator | null): boolean {
  return Boolean(h && v.buildingId === h.buildingId && v.areaId === h.areaId);
}

export function VistasPlanOverlay({
  result,
  buildings,
  areas,
  highlight,
  landmarkNames,
  planScale,
  frame,
  paper,
}: {
  result: VistasResult;
  buildings: readonly BuildingFeat[];
  areas: readonly AreaFeat[];
  highlight: VistaTerminator | null;
  landmarkNames: ReadonlyMap<number, string>;
  planScale: number;
  frame: VistaFrame;
  paper: string;
}) {
  const closing = new Map<number, VistaKind>();
  const parks = new Set<number>();
  for (const v of result.vistas) {
    if (v.buildingId !== null) closing.set(v.buildingId, closing.get(v.buildingId) === "landmark" ? "landmark" : v.kind);
    if (v.areaId !== null) parks.add(v.areaId);
  }
  const byKind = new Map<VistaKind, Vista[]>();
  for (const v of result.vistas) byKind.set(v.kind, [...(byKind.get(v.kind) ?? []), v]);
  const fontSize = heliodonLabelFontMetres(planScale, 6);
  const ink = getColour("--vista-highlight");
  const dim = highlight ? 0.25 : 1;
  return (
    <g data-vistas="true" aria-hidden="true">
      {frame.shape === "circle" ? (
        <circle cx={0} cy={0} r={frame.halfW} fill={paper} fillOpacity={WASH_OPACITY} />
      ) : (
        <rect x={-frame.halfW} y={-frame.halfH} width={frame.halfW * 2} height={frame.halfH * 2} fill={paper} fillOpacity={WASH_OPACITY} />
      )}
      {buildings
        .filter((b) => closing.has(b.id))
        .map((b) => (
          <path
            key={`b${b.id}`}
            data-vista-closer={closing.get(b.id)}
            d={svgRings([b.ring, ...b.holes])}
            fill={getColour(VISTA_KEYS[closing.get(b.id)!])}
            fillOpacity={FILL_OPACITY}
            fillRule="evenodd"
            stroke={highlight?.buildingId === b.id ? ink : "none"}
            strokeWidth={screenPx(1)}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      {areas
        .filter((a) => parks.has(a.id))
        .map((a) => (
          <path
            key={`a${a.id}`}
            data-vista-park="true"
            d={svgRings([a.ring])}
            fill="none"
            stroke={highlight?.areaId === a.id ? ink : getColour("--vista-park")}
            strokeWidth={screenPx(0.5)}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      {[...byKind].map(([kind, list]) => (
        <path
          key={kind}
          data-vista-lines={kind}
          d={list.map((v) => svgPolyline([v.from, v.to], false)).join(" ")}
          fill="none"
          stroke={getColour(VISTA_KEYS[kind])}
          strokeOpacity={dim}
          strokeWidth={screenPx(0.8)}
          strokeLinecap="round"
          strokeDasharray={kind === "leaves" ? `${screenDashPx(2.4)} ${screenDashPx(1.2)}` : undefined}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <path
        data-vista-arrows="true"
        d={(byKind.get("leaves") ?? []).map(arrowHead).join(" ")}
        fill="none"
        stroke={getColour("--vista-leaves")}
        strokeOpacity={dim}
        strokeWidth={screenPx(0.8)}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      {highlight ? (
        <path
          data-vista-highlight="true"
          d={result.vistas
            .filter((v) => isHighlighted(v, highlight))
            .map((v) => svgPolyline([v.from, v.to], false))
            .join(" ")}
          fill="none"
          stroke={ink}
          strokeWidth={screenPx(1.2)}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      {buildings
        .filter((b) => closing.get(b.id) === "landmark" && landmarkNames.has(b.id))
        .map((b) => {
          const xs = b.ring.map((p) => p[0]);
          const ys = b.ring.map((p) => p[1]);
          return (
            <text
              key={`l${b.id}`}
              data-vista-label="true"
              x={(Math.min(...xs) + Math.max(...xs)) / 2}
              y={-(Math.min(...ys) + Math.max(...ys)) / 2}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={fontSize}
              fill={ink}
              fontWeight={600}
              style={{ fontFamily: "var(--sans)" }}
            >
              {landmarkNames.get(b.id)}
            </text>
          );
        })}
    </g>
  );
}
