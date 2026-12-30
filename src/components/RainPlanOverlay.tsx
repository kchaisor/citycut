import { memo, useMemo } from "react";
import { getColour, type ColourKey } from "../lib/colours";
import { STREET_TOP, depthStep, flowStep, type RainResult, type RainSite } from "../lib/cloudburst";
import { screenPx } from "../lib/lineweights";
import { svgPolyline, svgRings } from "../lib/svgPlan";
import type { VicmapPolygon } from "../lib/vicmapWfs";
import { vistaFrame } from "../lib/vistas";
import type { CityModel, Pt, Ring } from "../types";

export const RAIN_DEPTH_KEYS: readonly ColourKey[] = ["--rain-pool-0", "--rain-pool-1", "--rain-pool-2", "--rain-pool-3"];
export type RainOnPlan = { result: RainResult; site: RainSite | null; siteRing: Ring | null; flood: VicmapPolygon[] };

const STREAM_PX = [2, 2.6, 3.4, 4.2];
const WASH_OPACITY = 0.72;
const CATCH_ALPHA = 210;
const POOL_ALPHA = 235;
const CHEVRON_M = 7;
const CHEVRON_MIN_M = 25;
const ARROW_M = 9;
const SITE_FILL_OPACITY = 0.12;
const OUTFLOW_DASH = "6 4";
const FLOOD_DASH = "3 3";
const FLOOD_FILL_OPACITY = 0.14;

function hexRgb(hex: string): [number, number, number] {
  const v = hex.replace("#", "");
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

type Paint = (r: number, c: number, i: number) => [number, number, number, number] | null;

function raster(result: RainResult, paint: Paint): string | null {
  if (typeof document === "undefined") return null;
  const { cols, rows } = result;
  const canvas = document.createElement("canvas");
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const image = ctx.createImageData(cols, rows);
  let any = false;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const colour = paint(r, c, r * cols + c);
      if (!colour) continue;
      any = true;
      image.data.set(colour, ((rows - 1 - r) * cols + c) * 4);
    }
  }
  if (!any) return null;
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}

function poolImage(result: RainResult, keep: Set<number>): string | null {
  const colours = RAIN_DEPTH_KEYS.map((key) => hexRgb(getColour(key)));
  return raster(result, (_r, _c, i) => {
    const d = result.depth[i]!;
    return d > 0 && keep.has(result.poolOf[i]!) ? [...colours[depthStep(d)]!, POOL_ALPHA] : null;
  });
}

function siteImage(result: RainResult, site: RainSite): string | null {
  const tint = hexRgb(getColour("--rain-catchment"));
  return raster(result, (_r, _c, i) => (site.upstream[i] && !result.blocked[i] ? [...tint, CATCH_ALPHA] : null));
}

function arrowHead(points: readonly Pt[]): string {
  const to = points[points.length - 1]!;
  const from = points[Math.max(0, points.length - 3)]!;
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const [ux, uy] = [(to[0] - from[0]) / len, (to[1] - from[1]) / len];
  const back: Pt = [to[0] - ux * ARROW_M, to[1] - uy * ARROW_M];
  const w = ARROW_M * 0.55;
  return svgPolyline(
    [
      [back[0] - uy * w, back[1] + ux * w],
      to,
      [back[0] + uy * w, back[1] - ux * w],
    ],
    true,
  );
}

function chevron(a: Pt, b: Pt, downhill: boolean): string {
  const [from, to] = downhill ? [a, b] : [b, a];
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const ux = (to[0] - from[0]) / len;
  const uy = (to[1] - from[1]) / len;
  const tip: Pt = [(a[0] + b[0]) / 2 + (ux * CHEVRON_M) / 2, (a[1] + b[1]) / 2 + (uy * CHEVRON_M) / 2];
  const back: Pt = [tip[0] - ux * CHEVRON_M, tip[1] - uy * CHEVRON_M];
  return svgPolyline(
    [
      [back[0] - uy * CHEVRON_M * 0.6, back[1] + ux * CHEVRON_M * 0.6],
      tip,
      [back[0] + uy * CHEVRON_M * 0.6, back[1] - ux * CHEVRON_M * 0.6],
    ],
    false,
  );
}

export const RainPlanOverlay = memo(function RainPlanOverlay({
  rain,
  model,
  paper,
}: {
  rain: RainOnPlan;
  model: CityModel;
  paper: string;
}) {
  const { result, site, siteRing, flood } = rain;
  const floodPath = useMemo(() => svgRings(flood.flatMap((poly) => [poly.outer, ...poly.holes])), [flood]);
  const keep = useMemo(
    () => new Set(site ? site.pools : result.pools.filter((p) => !p.likelyFalse).map((p) => p.id)),
    [result, site],
  );
  const poolHref = useMemo(() => poolImage(result, keep), [result, keep]);
  const siteHref = useMemo(() => (site ? siteImage(result, site) : null), [result, site]);
  const streets = useMemo(() => {
    const top = new Set(result.streets.slice(0, STREET_TOP).map((s) => s.name));
    const lines: string[] = [];
    const marks: string[] = [];
    for (const piece of result.pieces) {
      if (!top.has(piece.name)) continue;
      lines.push(svgPolyline([piece.a, piece.b], false));
      if (Math.hypot(piece.b[0] - piece.a[0], piece.b[1] - piece.a[1]) >= CHEVRON_MIN_M) marks.push(chevron(piece.a, piece.b, piece.downhill));
    }
    return { lines: lines.join(" "), chevrons: marks.join(" ") };
  }, [result]);
  const frame = vistaFrame(model);
  const half = result.spacingM / 2;
  const widthM = result.cols * result.spacingM;
  const heightM = result.rows * result.spacingM;
  const image = (href: string | null, key: string, smooth: boolean) =>
    href ? (
      <image
        key={key}
        data-rain-layer={key}
        href={href}
        x={result.originE - half}
        y={-(result.originN - half + heightM)}
        width={widthM}
        height={heightM}
        preserveAspectRatio="none"
        style={smooth ? undefined : { imageRendering: "pixelated" }}
      />
    ) : null;
  const deep = getColour("--rain-flow-3");
  return (
    <g data-rain="true" aria-hidden="true">
      {frame.shape === "circle" ? (
        <circle cx={0} cy={0} r={frame.halfW} fill={paper} fillOpacity={WASH_OPACITY} />
      ) : (
        <rect x={-frame.halfW} y={-frame.halfH} width={frame.halfW * 2} height={frame.halfH * 2} fill={paper} fillOpacity={WASH_OPACITY} />
      )}
      {floodPath ? (
        <path
          data-rain-flood="true"
          d={floodPath}
          fill={getColour("--rain-flood")}
          fillOpacity={FLOOD_FILL_OPACITY}
          fillRule="evenodd"
          stroke={getColour("--rain-flood")}
          strokeWidth={screenPx(1)}
          strokeDasharray={FLOOD_DASH}
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      {image(siteHref, "catchment", true)}
      {site ? null : (
        <g data-rain-streets="true" fill="none" stroke={getColour("--rain-flow-2")} strokeLinecap="round" strokeLinejoin="round">
          <path d={streets.lines} strokeWidth={screenPx(2)} vectorEffect="non-scaling-stroke" />
          <path d={streets.chevrons} strokeWidth={screenPx(0.8)} vectorEffect="non-scaling-stroke" />
        </g>
      )}
      {image(poolHref, "pools", false)}
      {site
        ? site.streams.map((stream, k) => (
            <g key={k} data-rain-stream={k}>
              <path
                d={svgPolyline(stream.points, false)}
                fill="none"
                stroke={deep}
                strokeWidth={screenPx(STREAM_PX[flowStep(stream.areaM2, result.maxAreaM2)]!)}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              <path d={arrowHead(stream.points)} fill={deep} stroke="none" />
            </g>
          ))
        : null}
      {site && site.outflow.length > 1 ? (
        <g data-rain-outflow="true">
          <path
            d={svgPolyline(site.outflow, false)}
            fill="none"
            stroke={getColour("--rain-flow-2")}
            strokeWidth={screenPx(2)}
            strokeDasharray={OUTFLOW_DASH}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <path d={arrowHead(site.outflow)} fill={getColour("--rain-flow-2")} stroke="none" />
        </g>
      ) : null}
      {siteRing ? (
        <path
          data-rain-site="true"
          d={svgRings([siteRing])}
          fill={getColour("--rain-site")}
          fillOpacity={SITE_FILL_OPACITY}
          stroke={getColour("--rain-site")}
          strokeWidth={screenPx(1.6)}
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      {site && site.wetEdges.length > 0 ? (
        <path
          data-rain-wet="true"
          d={site.wetEdges.map((edge) => svgPolyline([edge.a, edge.b], false)).join(" ")}
          fill="none"
          stroke={getColour("--rain-wet")}
          strokeWidth={screenPx(4)}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
    </g>
  );
});
