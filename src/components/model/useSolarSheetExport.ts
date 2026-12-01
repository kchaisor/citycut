import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { sheetCropOption } from "../../lib/a3Sheet";
import { HQ_DEFAULT_SCALE as HQ_EXPORT_SCALE } from "../../lib/captureViewportPng";
import { downloadBytes } from "../../lib/download";
import { SUN_STUDY_DATES } from "../../lib/solar";
import { composeSolarSheet, solarSheetFilename, solarSheetInput, solarSheetsZipName, type SolarSheetDate } from "../../lib/solarSheet";
import { STUDY_READY_POLL_MS } from "../../lib/studyReady";
import type { SunHoursResolution } from "../../lib/sunHoursQuality";
import { DEFAULT_SUN_HOURS_WINDOW, type SunHoursStudy, type SunHoursWindow } from "../../lib/sunHoursWindow";
import type { ViewPngOptions } from "../../lib/viewPngOptions";
import { zipStore, type ZipEntry } from "../../lib/zip";
import type { SolarViewSettings } from "../SolarHeliodon";
import type { CityModel } from "../../types";
import type { SceneExporter } from "../Scene3D";

export type SunHoursSheetState = {
  hasResult: boolean;
  pending: boolean;
  pendingSurfaces: boolean;
  study: SunHoursStudy;
  scaleMaxHours: number;
  resolution: SunHoursResolution | null;
};

export type SolarSheetProgress = { done: number; total: number; cancelling: boolean };

type Args = {
  model: CityModel;
  getSolar: () => SolarViewSettings;
  setSolar: Dispatch<SetStateAction<SolarViewSettings>>;
  getSunHours: () => SunHoursSheetState;
  getExporter: () => SceneExporter | null;
};

const STABLE_POLLS = 2;
export const SHEET_READY_CAP_MS = 300_000;
const RENDER_SETTLE_FRAMES = 4;

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 16);
  });
}

export function sunHoursReadyFor(state: SunHoursSheetState, date: SolarSheetDate, window: SunHoursWindow): boolean {
  return (
    state.hasResult &&
    !state.pending &&
    !state.pendingSurfaces &&
    state.study.month === date.month &&
    state.study.day === date.day &&
    state.study.window === window
  );
}

function waitForSunHours(read: () => SunHoursSheetState, date: SolarSheetDate, window: SunHoursWindow): Promise<boolean> {
  return new Promise((resolve) => {
    const started = Date.now();
    let stable = 0;
    const poll = () => {
      stable = sunHoursReadyFor(read(), date, window) ? stable + 1 : 0;
      if (stable >= STABLE_POLLS) return resolve(true);
      if (Date.now() - started >= SHEET_READY_CAP_MS) return resolve(false);
      setTimeout(poll, STUDY_READY_POLL_MS);
    };
    poll();
  });
}

export function solarSheetSkipWarning(skipped: readonly string[]): string | null {
  if (skipped.length === 0) return null;
  return `Skipped ${skipped.join(", ")}: sun hours did not finish calculating.`;
}

export function useSolarSheetExport({ model, getSolar, setSolar, getSunHours, getExporter }: Args) {
  const [progress, setProgress] = useState<SolarSheetProgress | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const cancelled = useRef(false);
  const running = useRef(false);

  const exportSheets = useCallback(
    async ({ highQuality, transparent }: ViewPngOptions) => {
      if (running.current) return;
      running.current = true;
      cancelled.current = false;
      const total = SUN_STUDY_DATES.length;
      const original = getSolar();
      const window = original.sunHoursWindow ?? DEFAULT_SUN_HOURS_WINDOW;
      const entries: ZipEntry[] = [];
      const skipped: string[] = [];
      setWarning(null);
      setProgress({ done: 0, total, cancelling: false });
      try {
        for (const [index, date] of SUN_STUDY_DATES.entries()) {
          if (cancelled.current) break;
          setProgress({ done: index, total, cancelling: false });
          setSolar((prev) => ({ ...prev, month: date.month, day: date.day, sunHours: true }));
          if (!(await waitForSunHours(getSunHours, date, window))) {
            skipped.push(date.label);
            continue;
          }
          for (let frame = 0; frame < RENDER_SETTLE_FRAMES; frame += 1) await nextFrame();
          const exporter = getExporter();
          if (!exporter) throw new Error("The 3D view is not ready.");
          const crop = sheetCropOption(highQuality);
          const blob = await exporter.viewportPng({ transparent, scale: highQuality ? HQ_EXPORT_SCALE : undefined, crop });
          const sun = getSunHours();
          const input = solarSheetInput({
            siteName: model.placeLabel,
            center: model.center,
            year: original.year,
            date,
            window,
            pickedOnly: Boolean(original.sunHoursPickedOnly),
            maxHours: sun.scaleMaxHours,
            resolution: sun.resolution,
          });
          const bytes = await composeSolarSheet(blob, input, { highQuality, transparent, frame: exporter.sheetFrame(crop) });
          entries.push({ name: solarSheetFilename(model.placeLabel, model.center, date), bytes });
        }
        if (!cancelled.current) {
          if (entries.length === 1) downloadBytes(entries[0]!.name, entries[0]!.bytes, "image/png");
          else if (entries.length > 1) downloadBytes(solarSheetsZipName(model.placeLabel, model.center), zipStore(entries), "application/zip");
          setWarning(solarSheetSkipWarning(skipped));
        }
      } catch {
        setWarning("The solar sheets could not be written.");
      } finally {
        setSolar(original);
        setProgress(null);
        running.current = false;
      }
    },
    [getExporter, getSolar, getSunHours, model, setSolar],
  );

  const cancel = useCallback(() => {
    if (!running.current) return;
    cancelled.current = true;
    setProgress((current) => (current ? { ...current, cancelling: true } : current));
  }, []);

  return { progress, warning, exportSheets, cancel };
}
