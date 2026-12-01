import { useCallback, useRef, useState } from "react";
import { HQ_DEFAULT_SCALE as HQ_EXPORT_SCALE } from "../../lib/captureViewportPng";
import { downloadBytes } from "../../lib/download";
import type { NamedViewSnapshot } from "../../lib/namedViews";
import { STUDY_READY_POLL_MS } from "../../lib/studyReady";
import type { ViewPngOptions } from "../../lib/viewPngOptions";
import type { WindDaypartId } from "../../lib/windDayparts";
import type { WindPeriodId } from "../../lib/windRose";
import {
  composeWindSheet,
  windSeasonSheetFilename,
  windSeasonSheetsZipName,
  windSeasonSheetViewName,
  windSheetCropOption,
  windSheetInput,
  type WindSheetSource,
} from "../../lib/windSheet";
import type { WindViewSettings } from "../../lib/windState";
import { zipStore, type ZipEntry } from "../../lib/zip";
import { windPlanSeasonLabel } from "../WindPlanCard";
import type { CityModel } from "../../types";
import type { SceneExporter } from "../Scene3D";
import { WIND_SEASON_IDS } from "./windRoseCard";

export type WindPlanSheetState = {
  period: WindPeriodId;
  daypart: WindDaypartId;
  designWind: string | null;
  mapShown: boolean;
  hasData: boolean;
  ready: boolean;
};

export type WindSheetProgress = { done: number; total: number; cancelling: boolean };

type Args = {
  model: CityModel;
  getWind: () => WindViewSettings;
  setWind: (next: WindViewSettings) => void;
  getPlan: () => WindPlanSheetState;
  getSnapshot: () => NamedViewSnapshot;
  getSource: () => WindSheetSource;
  getExporter: () => SceneExporter | null;
};

const STABLE_POLLS = 2;
const RENDER_SETTLE_FRAMES = 4;
export const WIND_SHEET_READY_CAP_MS = 300_000;
const SHEET_DAYPART: WindDaypartId = "all";

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 16);
  });
}

export function windSeasonSettings(original: WindViewSettings, period: WindPeriodId): WindViewSettings {
  return { ...original, period, daypart: SHEET_DAYPART, designWind: null };
}

export type WindPlanReadiness = "ready" | "waiting" | "no-data";

export function windPlanReadyFor(state: WindPlanSheetState, period: WindPeriodId): WindPlanReadiness {
  if (state.period !== period || state.daypart !== SHEET_DAYPART || state.designWind != null) return "waiting";
  if (!state.hasData) return "no-data";
  if (state.mapShown && !state.ready) return "waiting";
  return "ready";
}

function waitForWindPlan(read: () => WindPlanSheetState, period: WindPeriodId): Promise<WindPlanReadiness> {
  return new Promise((resolve) => {
    const started = Date.now();
    let stable = 0;
    let last: WindPlanReadiness = "waiting";
    const poll = () => {
      const now = windPlanReadyFor(read(), period);
      stable = now !== "waiting" && now === last ? stable + 1 : now === "waiting" ? 0 : 1;
      last = now;
      if (stable >= STABLE_POLLS) return resolve(now);
      if (Date.now() - started >= WIND_SHEET_READY_CAP_MS) return resolve("waiting");
      setTimeout(poll, STUDY_READY_POLL_MS);
    };
    poll();
  });
}

export function windSheetSkipWarning(noData: readonly string[], unfinished: readonly string[]): string | null {
  const parts: string[] = [];
  if (noData.length > 0) parts.push(`Skipped ${noData.join(", ")}: no wind records for this station.`);
  if (unfinished.length > 0) parts.push(`Skipped ${unfinished.join(", ")}: the wind map did not finish calculating.`);
  return parts.length > 0 ? parts.join(" ") : null;
}

export function useWindSheetExport({ model, getWind, setWind, getPlan, getSnapshot, getSource, getExporter }: Args) {
  const [progress, setProgress] = useState<WindSheetProgress | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const cancelled = useRef(false);
  const running = useRef(false);

  const exportSheets = useCallback(
    async ({ highQuality, transparent }: ViewPngOptions) => {
      if (running.current) return;
      running.current = true;
      cancelled.current = false;
      const total = WIND_SEASON_IDS.length;
      const original = getWind();
      const entries: ZipEntry[] = [];
      const noData: string[] = [];
      const unfinished: string[] = [];
      setWarning(null);
      setProgress({ done: 0, total, cancelling: false });
      try {
        for (const [index, period] of WIND_SEASON_IDS.entries()) {
          if (cancelled.current) break;
          setProgress({ done: index, total, cancelling: false });
          const settings = windSeasonSettings(original, period);
          setWind(settings);
          const readiness = await waitForWindPlan(getPlan, period);
          const label = windPlanSeasonLabel(period);
          if (readiness === "no-data") {
            noData.push(label);
            continue;
          }
          if (readiness === "waiting") {
            unfinished.push(label);
            continue;
          }
          for (let frame = 0; frame < RENDER_SETTLE_FRAMES; frame += 1) await nextFrame();
          const exporter = getExporter();
          if (!exporter) throw new Error("The 3D view is not ready.");
          const snapshot = { ...getSnapshot(), wind: settings };
          const sheet = windSheetInput(getSource(), snapshot, model.placeLabel, windSeasonSheetViewName(snapshot.windPlan.mode));
          if (!sheet) {
            noData.push(label);
            continue;
          }
          const crop = windSheetCropOption(highQuality);
          const blob = await exporter.viewportPng({ transparent, scale: highQuality ? HQ_EXPORT_SCALE : undefined, crop });
          const bytes = await composeWindSheet(blob, sheet, { highQuality, transparent, frame: exporter.sheetFrame(crop) });
          entries.push({ name: windSeasonSheetFilename(model.placeLabel, model.center, period), bytes });
        }
        if (!cancelled.current) {
          if (entries.length === 1) downloadBytes(entries[0]!.name, entries[0]!.bytes, "image/png");
          else if (entries.length > 1) downloadBytes(windSeasonSheetsZipName(model.placeLabel, model.center), zipStore(entries), "application/zip");
          setWarning(windSheetSkipWarning(noData, unfinished));
        }
      } catch {
        setWarning("The wind sheets could not be written.");
      } finally {
        setWind(original);
        setProgress(null);
        running.current = false;
      }
    },
    [getExporter, getPlan, getSnapshot, getSource, getWind, model, setWind],
  );

  const cancel = useCallback(() => {
    if (!running.current) return;
    cancelled.current = true;
    setProgress((current) => (current ? { ...current, cancelling: true } : current));
  }, []);

  return { progress, warning, exportSheets, cancel };
}
