import { useCallback, useEffect, useMemo, useState } from "react";
import type { CityModel } from "../../types";
import { BIKE_EDGE_M, computeBikeLinks, type BikeLinksResult } from "../../lib/bikeLinks";
import { loadBikeData, type BikeData } from "../../lib/bikeSources";
import { squareBBox } from "../../lib/geo";
import { modelFrameSize } from "../../lib/modelFrame";
import { frameClearanceM } from "../../lib/walkability";

export type BikeLoad =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "failed"; message: string }
  | { state: "ready"; data: BikeData; result: BikeLinksResult };

export type BikeLinks = { load: BikeLoad; retry: () => void };

export function useBikeLinks(model: CityModel, on: boolean): BikeLinks {
  const [data, setData] = useState<{ state: "idle" | "loading" } | { state: "failed"; message: string } | { state: "ready"; data: BikeData }>({
    state: "idle",
  });
  const [attempt, setAttempt] = useState(0);
  const { lat, lon } = model.center;
  const shape = model.frameShape ?? "square";
  const size = modelFrameSize(model);
  const { sideM } = model;
  const { widthM, heightM } = size;

  useEffect(() => {
    if (!on) return;
    const controller = new AbortController();
    setData({ state: "loading" });
    const extent = Math.max(sideM, widthM, heightM);
    loadBikeData(
      { bounds: squareBBox({ lat, lon }, extent), origin: { lat, lon }, sideM, shape, size: { widthM, heightM } },
      controller.signal,
    )
      .then((loaded) => {
        if (!controller.signal.aborted) setData({ state: "ready", data: loaded });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setData({ state: "failed", message: error instanceof Error ? error.message : "The bike data didn't load." });
      });
    return () => controller.abort();
  }, [on, lat, lon, sideM, shape, widthM, heightM, attempt]);

  const load = useMemo<BikeLoad>(() => {
    if (data.state !== "ready") return data;
    const result = computeBikeLinks(model.roads, data.data.segs, {
      onRoadData: data.data.onRoadData,
      nearEdge: (p) => frameClearanceM(p, sideM, shape, { widthM, heightM }) <= BIKE_EDGE_M,
    });
    return { state: "ready", data: data.data, result };
  }, [data, model.roads, sideM, shape, widthM, heightM]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { load, retry };
}
