import { useEffect, useMemo, useState } from "react";
import type { SunStudyWorkerMessage, SunStudyWorkerRequest } from "../lib/sunStudyShadows.worker";
import { SUN_STUDY_HOURS, sunStudyHourKey, sunStudyModelKey, type SunStudyDate } from "../lib/sunStudyPlan";
import type { CityModel, Ring } from "../types";

export type SunStudyLayer = { hour: number; rings: Ring[][] };

const CACHE_LIMIT = 96;
const hourCache = new Map<string, Ring[][]>();

function remember(key: string, rings: Ring[][]) {
  hourCache.delete(key);
  hourCache.set(key, rings);
  while (hourCache.size > CACHE_LIMIT) hourCache.delete(hourCache.keys().next().value!);
}

let nextId = 1;

function startWorker(): Worker | null {
  if (typeof Worker === "undefined") return null;
  try {
    return new Worker(new URL("../lib/sunStudyShadows.worker.ts", import.meta.url), { type: "module" });
  } catch {
    return null;
  }
}

type Job = { worker: Worker; keys: string[]; users: number; listeners: Set<() => void>; done: Promise<void> };
const jobs = new Map<string, Job>();

function startJob(model: CityModel, modelKey: string, date: SunStudyDate, hours: number[]): Job | null {
  const worker = startWorker();
  if (!worker) return null;
  const id = nextId++;
  const keys = hours.map((hour) => sunStudyHourKey(modelKey, date, hour));
  const listeners = new Set<() => void>();
  let finish: () => void = () => {};
  let fail: (error: Error) => void = () => {};
  const done = new Promise<void>((resolve, reject) => {
    finish = resolve;
    fail = reject;
  });
  done.catch(() => {});
  const job: Job = { worker, keys, users: 0, listeners, done };
  const end = () => {
    worker.terminate();
    for (const key of keys) if (jobs.get(key) === job) jobs.delete(key);
  };
  let left = hours.length;
  worker.onmessage = (event: MessageEvent<SunStudyWorkerMessage>) => {
    const message = event.data;
    if (message.id !== id) return;
    remember(sunStudyHourKey(modelKey, date, message.hour), message.type === "hour" ? message.rings : []);
    for (const listener of listeners) listener();
    left -= 1;
    if (left === 0) {
      end();
      finish();
    }
  };
  worker.onerror = (event) => {
    event.preventDefault();
    end();
    fail(new Error("The sun study shadows could not be computed."));
  };
  const request: SunStudyWorkerRequest = {
    id,
    model: { sideM: model.sideM, terrain: model.terrain, frameShape: model.frameShape, buildings: model.buildings },
    date: { lat: date.lat, lon: date.lon, year: date.year, month: date.month, day: date.day },
    hours,
  };
  worker.postMessage(request);
  for (const key of keys) jobs.set(key, job);
  return job;
}

function requestHours(
  model: CityModel,
  modelKey: string,
  date: SunStudyDate,
  onHour: () => void,
): { done: Promise<void>; release: () => void } {
  const missing = SUN_STUDY_HOURS.filter((hour) => !hourCache.has(sunStudyHourKey(modelKey, date, hour)));
  const used = new Set<Job>();
  const fresh: number[] = [];
  for (const hour of missing) {
    const running = jobs.get(sunStudyHourKey(modelKey, date, hour));
    if (running) used.add(running);
    else fresh.push(hour);
  }
  if (fresh.length > 0) {
    const job = startJob(model, modelKey, date, fresh);
    if (job) used.add(job);
  }
  for (const job of used) {
    job.users += 1;
    job.listeners.add(onHour);
  }
  let released = false;
  return {
    done: Promise.all([...used].map((job) => job.done)).then(() => {}),
    release: () => {
      if (released) return;
      released = true;
      for (const job of used) {
        job.listeners.delete(onHour);
        job.users -= 1;
        if (job.users === 0 && job.keys.some((key) => jobs.get(key) === job)) {
          job.worker.terminate();
          for (const key of job.keys) if (jobs.get(key) === job) jobs.delete(key);
        }
      }
    },
  };
}

export async function sunStudyLayersFor(model: CityModel, date: SunStudyDate): Promise<SunStudyLayer[]> {
  const modelKey = sunStudyModelKey(model);
  const request = requestHours(model, modelKey, date, () => {});
  try {
    await request.done;
  } finally {
    request.release();
  }
  return SUN_STUDY_HOURS.map((hour) => ({ hour, rings: hourCache.get(sunStudyHourKey(modelKey, date, hour)) ?? [] }));
}

export function useSunStudyShadows(
  model: CityModel,
  date: SunStudyDate | null,
): { layers: SunStudyLayer[]; pending: boolean } {
  const modelKey = useMemo(() => sunStudyModelKey(model), [model]);
  const dateKey = date ? `${date.lat}|${date.lon}|${date.year}|${date.month}|${date.day}` : "";
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!date) return;
    const request = requestHours(model, modelKey, date, () => setRevision((value) => value + 1));
    request.done.catch(() => {});
    return () => request.release();
    // dateKey covers date's fields; model is covered by modelKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelKey, dateKey]);

  return useMemo(() => {
    if (!date) return { layers: [], pending: false };
    const layers: SunStudyLayer[] = [];
    let pending = false;
    for (const hour of SUN_STUDY_HOURS) {
      const rings = hourCache.get(sunStudyHourKey(modelKey, date, hour));
      if (rings) layers.push({ hour, rings });
      else pending = true;
    }
    return { layers, pending };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelKey, dateKey, revision]);
}
