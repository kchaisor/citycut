import { memo, useMemo } from "react";
import { getColour, type ColourKey } from "../lib/colours";
import { CATCHMENT_TINTS, FLOW_STEPS, STREET_TOP, depthStep, flowStep, type RainResult, type RainSite } from "../lib/cloudburst";
import { screenPx } from "../lib/lineweights";
import { svgPolyline, svgRings } from "../lib/svgPlan";
import { vistaFrame } from "../lib/vistas";
import type { CityModel, Pt, Ring } from "../types";

export const RAIN_FLOW_KEYS: readonly ColourKey[] = ["--rain-flow-0", "--rain-flow-1", "--rain-flow-2", "--rain-flow-3"];
export const RAIN_DEPTH_KEYS: readonly ColourKey[] = ["--rain-pool-0", "--rain-pool-1", "--rain-pool-2", "--rain-pool-3"];
export const RAIN_CATCH_KEYS: readonly ColourKey[] = [
  "--rain-catch-0",
  "--rain-catch-1",
  "--rain-catch-2",
  "--rain-catch-3",
  "--rain-catch-4",
  "--rain-catch-5",
];

export type RainOnPlan = { result: RainResult; site: RainSite | null; siteRing: Ring | null };

const FLOW_PX = [0.6, 1, 1.6, 2.4];
const WASH_OPACITY = 0.62;
const TINT_ALPHA = 120;
const POOL_ALPHA = 235;
const CHEVRON_M = 7;
const CHEVRON_MIN_M = 25;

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

function differs(result: RainResult, values: Int32Array | Uint8Array, r: number, c: number): boolean {
  const { cols, rows, blocked } = result;
  const v = values[r * cols + c];
  const other = (rr: number, cc: number) =>
    rr >= 0 && cc >= 0 && rr < rows && cc < cols && !blocked[rr * cols + cc] && values[rr * cols + cc] !== v;
  return other(r, c + 1) || other(r, c - 1) || other(r + 1, c) || other(r - 1, c);
}

function catchmentImage(result: RainResult): string | null {
  const tints = RAIN_CATCH_KEYS.map((key) => hexRgb(getColour(key)));
  const other = hexRgb(getColour("--rain-catch-other"));
  const divide = hexRgb(getColour("--rain-divide"));
  return raster(result, (r, c, i) => {
    if (result.blocked[i] || result.catchment[i]! < 0) return null;
    const tint = result.catchmentTint[i]!;
    if (tint >= 0 && differs(result, result.catchmentTint, r, c)) return [...divide, 255];
    return [...(tint >= 0 && tint < CATCHMENT_TINTS ? tints[tint]! : other), TINT_ALPHA];
  });
}

function poolImage(result: RainResult): string | null {
  const colours = RAIN_DEPTH_KEYS.map((key) => hexRgb(getColour(key)));
  const hatch = hexRgb(getColour("--rain-hatch"));
  const falsePool = new Set(result.pools.filter((p) => p.likelyFalse).map((p) => p.id));
  return raster(result, (r, c, i) => {
    const d = result.depth[i]!;
    if (d <= 0) return null;
    if (falsePool.has(result.poolOf[i]!)) return (r + c) % 3 === 0 ? [...hatch, 255] : null;
    return [...colours[depthStep(d)]!, POOL_ALPHA];
  });
}

function siteImage(result: RainResult, site: RainSite): string | null {
  const ink = hexRgb(getColour("--rain-site"));
  return raster(result, (r, c, i) => (site.upstream[i] && differs(result, site.upstream, r, c) ? [...ink, 255] : null));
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
  const { result, site, siteRing } = rain;
  const catchHref = useMemo(() => catchmentImage(result), [result]);
  const poolHref = useMemo(() => poolImage(result), [result]);
  const siteHref = useMemo(() => (site ? siteImage(result, site) : null), [result, site]);
  const { steps, chevrons } = useMemo(() => {
    const paths: string[][] = Array.from({ length: FLOW_STEPS }, () => []);
    const top = new Set(result.streets.slice(0, STREET_TOP).map((s) => s.name));
    const marks: string[] = [];
    for (const piece of result.pieces) {
      paths[flowStep(piece.areaM2, result.maxAreaM2)]!.push(svgPolyline([piece.a, piece.b], false));
      if (top.has(piece.name) && Math.hypot(piece.b[0] - piece.a[0], piece.b[1] - piece.a[1]) >= CHEVRON_MIN_M) {
        marks.push(chevron(piece.a, piece.b, piece.downhill));
      }
    }
    return { steps: paths.map((list) => list.join(" ")), chevrons: marks.join(" ") };
  }, [result]);
  const frame = vistaFrame(model);
  const half = result.spacingM / 2;
  const widthM = result.cols * result.spacingM;
  const heightM = result.rows * result.spacingM;
  const image = (href: string | null, key: string) =>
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
        style={{ imageRendering: "pixelated" }}
      />
    ) : null;
  return (
    <g data-rain="true" aria-hidden="true">
      {frame.shape === "circle" ? (
        <circle cx={0} cy={0} r={frame.halfW} fill={paper} fillOpacity={WASH_OPACITY} />
      ) : (
        <rect x={-frame.halfW} y={-frame.halfH} width={frame.halfW * 2} height={frame.halfH * 2} fill={paper} fillOpacity={WASH_OPACITY} />
      )}
      {image(catchHref, "catchments")}
      {steps.map((d, step) => (
        <path
          key={step}
          data-rain-flow={step}
          d={d}
          fill="none"
          stroke={getColour(RAIN_FLOW_KEYS[step]!)}
          strokeWidth={screenPx(FLOW_PX[step]!)}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <path
        data-rain-chevrons="true"
        d={chevrons}
        fill="none"
        stroke={getColour("--rain-flow-3")}
        strokeWidth={screenPx(0.6)}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      {image(poolHref, "pools")}
      {image(siteHref, "site")}
      {siteRing ? (
        <path
          data-rain-site="true"
          d={svgRings([siteRing])}
          fill="none"
          stroke={getColour("--rain-site")}
          strokeWidth={screenPx(1)}
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
    </g>
  );
});
