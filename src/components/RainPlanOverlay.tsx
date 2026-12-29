import { memo, useMemo } from "react";
import { getColour, type ColourKey } from "../lib/colours";
import { FLOW_STEPS, depthStep, flowStep, type RainResult } from "../lib/cloudburst";
import { screenPx } from "../lib/lineweights";
import { svgPolyline } from "../lib/svgPlan";

export const RAIN_FLOW_KEYS: readonly ColourKey[] = ["--rain-flow-0", "--rain-flow-1", "--rain-flow-2", "--rain-flow-3"];
export const RAIN_DEPTH_KEYS: readonly ColourKey[] = ["--rain-pool-0", "--rain-pool-1", "--rain-pool-2"];

const FLOW_PX = [0.35, 0.6, 1, 1.6];
const POOL_ALPHA = 220;

function hexRgb(hex: string): [number, number, number] {
  const v = hex.replace("#", "");
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

function poolImage(result: RainResult): string | null {
  if (typeof document === "undefined") return null;
  const { cols, rows, depth } = result;
  const canvas = document.createElement("canvas");
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const image = ctx.createImageData(cols, rows);
  const colours = RAIN_DEPTH_KEYS.map((key) => hexRgb(getColour(key)));
  let any = false;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const d = depth[r * cols + c]!;
      if (d <= 0) continue;
      any = true;
      const px = ((rows - 1 - r) * cols + c) * 4;
      const [red, green, blue] = colours[depthStep(d)]!;
      image.data[px] = red;
      image.data[px + 1] = green;
      image.data[px + 2] = blue;
      image.data[px + 3] = POOL_ALPHA;
    }
  }
  if (!any) return null;
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}

export const RainPlanOverlay = memo(function RainPlanOverlay({ result }: { result: RainResult }) {
  const href = useMemo(() => poolImage(result), [result]);
  const steps = useMemo(() => {
    const paths: string[][] = Array.from({ length: FLOW_STEPS }, () => []);
    for (const flow of result.flows) paths[flowStep(flow.areaM2, result.maxAreaM2)]!.push(svgPolyline([flow.from, flow.to], false));
    return paths.map((list) => list.join(" "));
  }, [result]);
  const half = result.spacingM / 2;
  const widthM = (result.cols - 1) * result.spacingM + result.spacingM;
  const heightM = (result.rows - 1) * result.spacingM + result.spacingM;
  return (
    <g data-rain="true" aria-hidden="true">
      {steps.map((d, step) => (
        <path
          key={step}
          data-rain-flow={step}
          d={d}
          fill="none"
          stroke={getColour(RAIN_FLOW_KEYS[step]!)}
          strokeWidth={screenPx(FLOW_PX[step]!)}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {href ? (
        <image
          data-rain-pools={result.pools.length}
          href={href}
          x={result.originE - half}
          y={-(result.originN - half + heightM)}
          width={widthM}
          height={heightM}
          preserveAspectRatio="none"
          style={{ imageRendering: "pixelated" }}
        />
      ) : null}
    </g>
  );
});
