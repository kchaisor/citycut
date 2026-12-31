import { useCallback, useEffect, useMemo, useState } from "react";
import type { CityModel, Pt } from "../../types";
import { heatWeatherAt, loadHeatStation, type HeatDayId, type HeatStation } from "../../lib/heatDays";
import {
  HEAT_DEFAULT_HOUR,
  createHeatGroundJob,
  heatSpotAt,
  measureHeat,
  smoothedWind,
  type HeatGround,
  type HeatResult,
  type HeatSpot,
  type HeatWind,
} from "../../lib/heatStress";
import { sectorIndex } from "../../lib/windRose";
import { createWindPlanRatioJob } from "../../lib/windPlanField";
import { runJobs } from "../useWindPlan";

export type HeatStress = {
  station: HeatStation | null;
  stationState: "idle" | "loading" | "ready" | "missing";
  dayId: HeatDayId;
  hour: number;
  result: HeatResult | null;
  busy: boolean;
  picking: boolean;
  spot: HeatSpot | null;
  setDayId: (id: HeatDayId) => void;
  setHour: (hour: number) => void;
  setPicking: (on: boolean) => void;
  pickAt: (at: Pt) => void;
  reset: () => void;
};

export function useHeatStress(model: CityModel, on: boolean, stationId: string | null): HeatStress {
  const [station, setStation] = useState<HeatStation | null>(null);
  const [stationState, setStationState] = useState<HeatStress["stationState"]>("idle");
  const [dayId, setDayId] = useState<HeatDayId>("hot");
  const [hour, setHour] = useState(HEAT_DEFAULT_HOUR);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Pt | null>(null);
  const [ground, setGround] = useState<HeatGround | null>(null);
  const [winds, setWinds] = useState<ReadonlyMap<number, HeatWind>>(new Map());

  useEffect(() => {
    if (!on || !stationId) return;
    if (station?.id === stationId) return;
    let cancelled = false;
    setStationState("loading");
    loadHeatStation(stationId).then((loaded) => {
      if (cancelled) return;
      setStation(loaded);
      setStationState(loaded ? "ready" : "missing");
    });
    return () => {
      cancelled = true;
    };
  }, [on, stationId, station?.id]);

  useEffect(() => {
    setGround(null);
    setWinds(new Map());
    setPicked(null);
    setPicking(false);
    if (!on) return;
    const job = createHeatGroundJob(model);
    return runJobs([job], () => setGround(job.result()));
  }, [on, model]);

  const day = station ? station[dayId] : null;
  const weather = useMemo(() => (day && station ? heatWeatherAt(day, hour, station.tzHours) : null), [day, station, hour]);
  const sector = weather?.windDirDeg != null && weather.windMs > 0 ? sectorIndex(weather.windDirDeg) : null;

  useEffect(() => {
    if (!on || sector === null || winds.has(sector)) return;
    const job = createWindPlanRatioJob(model, sector);
    return runJobs([job], () => {
      const done = job.result();
      if (done) setWinds((prev) => new Map(prev).set(sector, smoothedWind(done)));
    });
  }, [on, model, sector, winds]);

  const wind = sector === null ? null : (winds.get(sector) ?? null);
  const windReady = sector === null || wind !== null;
  const result = useMemo(
    () => (on && ground && day && weather && windReady ? measureHeat(model, ground, day, hour, weather, wind) : null),
    [on, ground, day, weather, windReady, wind, model, hour],
  );
  const spot = useMemo(() => (result && picked ? heatSpotAt(result, picked) : null), [result, picked]);
  const pickAt = useCallback(
    (at: Pt) => {
      if (!result || !heatSpotAt(result, at)) return;
      setPicked(at);
      setPicking(false);
    },
    [result],
  );
  const reset = useCallback(() => {
    setPicked(null);
    setPicking(false);
  }, []);
  const busy = on && stationState !== "missing" && !result;
  return { station, stationState, dayId, hour, result, busy, picking, spot, setDayId, setHour, setPicking, pickAt, reset };
}
