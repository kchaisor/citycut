import { useEffect, useMemo, useRef, useState } from "react";
import type { CityModel, Pt } from "../../types";
import { frameClearanceM, buildWalkGraph } from "../../lib/walkability";
import {
  buildStreetNetwork,
  countThroughRoutes,
  summariseThrough,
  throughJob,
  type ThroughCounts,
  type ThroughResult,
} from "../../lib/streetNetwork";
import type { ThroughWorkerMessage } from "../../lib/streetNetwork.worker";
import type { FrameGroundSize } from "../../lib/siteFrame";

export type ThroughRadius = "cut" | "circle";

export type ThroughMovement = {
  counting: boolean;
  progress: number;
  result: ThroughResult | null;
};

const CIRCLE_DEBOUNCE_MS = 150;

function startWorker(): Worker | null {
  if (typeof Worker === "undefined") return null;
  try {
    return new Worker(new URL("../../lib/streetNetwork.worker.ts", import.meta.url), { type: "module" });
  } catch {
    return null;
  }
}

export function useThroughMovement(
  model: CityModel,
  on: boolean,
  radius: ThroughRadius,
  centre: Pt,
  radiusM: number,
): ThroughMovement {
  const network = useMemo(() => (on ? buildStreetNetwork(buildWalkGraph(model.roads)) : null), [model.roads, on]);
  const [counts, setCounts] = useState<{ network: object; key: string; counts: ThroughCounts } | null>(null);
  const [progress, setProgress] = useState(0);
  const workerRef = useRef<Worker | null>(null);
  const cx = centre[0];
  const cy = centre[1];
  const key = radius === "cut" ? "cut" : `${cx.toFixed(1)},${cy.toFixed(1)},${radiusM}`;

  useEffect(() => {
    if (!network) return;
    const scope = radius === "cut" ? ({ kind: "cut" } as const) : ({ kind: "circle", centre: [cx, cy] as Pt, radiusM } as const);
    let cancelled = false;
    setProgress(0);
    const run = () => {
      const job = throughJob(network, scope);
      const worker = startWorker();
      if (!worker) {
        setCounts({ network, key, counts: countThroughRoutes(job) });
        return;
      }
      workerRef.current = worker;
      worker.onmessage = (event: MessageEvent<ThroughWorkerMessage>) => {
        if (cancelled) return;
        if (event.data.type === "progress") setProgress(event.data.fraction);
        else {
          setCounts({ network, key, counts: { routes: event.data.routes, pairs: event.data.pairs } });
          worker.terminate();
          workerRef.current = null;
        }
      };
      worker.postMessage(job, [job.linkA.buffer, job.linkB.buffer, job.linkLen.buffer, job.sources.buffer]);
    };
    const timer = radius === "circle" ? window.setTimeout(run, CIRCLE_DEBOUNCE_MS) : null;
    if (timer === null) run();
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [network, key, radius, cx, cy, radiusM]);

  const result = useMemo(() => {
    if (!network || !counts || counts.network !== network || counts.key !== key) return null;
    const size: FrameGroundSize = { widthM: model.widthM ?? model.sideM, heightM: model.heightM ?? model.sideM };
    return summariseThrough(network, counts.counts, (at) =>
      frameClearanceM(at, model.sideM, model.frameShape ?? "square", size),
    );
  }, [network, counts, key, model.sideM, model.widthM, model.heightM, model.frameShape]);

  const counting = Boolean(on && network && !result);
  return { counting, progress, result };
}
