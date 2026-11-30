import {
  composeSheet,
  drawSheetFooter,
  drawSheetMap,
  drawSheetTitle,
  fontSizePx,
  kicker,
  rule,
  sheetPen,
  text,
  type SheetCapture,
  type SheetComposeOptions,
  type SheetFooterMetrics,
  type SheetLayout,
  type SheetNote,
  type SheetStyle,
} from "./a3Sheet";
import { getColour } from "./colours";
import { SUN_STUDY_DATES, daylightWindowMinutes, sunAtMelbourneLocal } from "./solar";
import { DIRECT_PALETTE_STOPS } from "./sunHoursGround";
import type { SunHoursResolution } from "./sunHoursQuality";
import { SUN_HOURS_WINDOWS, sunHoursLegendSurfacesNote, type SunHoursWindow } from "./sunHoursWindow";
import { sunStudySiteSlug } from "./sunStudyExport";
import { dockCompactTickLabels, sunHoursEasedLabel, sunHoursResolutionLabel } from "../components/SunHoursGroundLegendList";
import { solarDaylightLabel } from "../components/model/solarStudyCard";

export type SolarSheetDate = (typeof SUN_STUDY_DATES)[number];

export type SolarSheetInput = {
  siteName: string;
  subtitle: string;
  title: string;
  figures: string[];
  maxHours: number;
  ticks: string[];
  legendNotes: string[];
  notes: SheetNote[];
};

export type SolarSheetSource = {
  siteName: string;
  center: { lat: number; lon: number };
  year: number;
  date: SolarSheetDate;
  window: SunHoursWindow;
  pickedOnly: boolean;
  maxHours: number;
  resolution: SunHoursResolution | null;
};

export type SolarSheetMetrics = SheetFooterMetrics & { legendEnd: number };

export const SOLAR_SHEET_SUBTITLE = "Solar Study · Direct sun hours";

const SOURCE_NOTE = "Sun positions from SunCalc for this site, Melbourne time";
const DIRECT_NOTE = "Direct sun only, no cloud or diffuse light";

export function solarNoonAltitudeDeg(center: { lat: number; lon: number }, year: number, month: number, day: number): number | null {
  const daylight = daylightWindowMinutes(center.lat, center.lon, year, month, day);
  if (!daylight) return null;
  const noon = Math.round((daylight.sunrise + daylight.sunset) / 2);
  return sunAtMelbourneLocal(center.lat, center.lon, year, month, day, Math.floor(noon / 60), noon % 60).altitudeDeg;
}

export function solarSheetInput(source: SolarSheetSource): SolarSheetInput {
  const { center, year, date, window, pickedOnly, maxHours, resolution } = source;
  const daylight = daylightWindowMinutes(center.lat, center.lon, year, date.month, date.day);
  const altitude = solarNoonAltitudeDeg(center, year, date.month, date.day);
  const figures = [`Window ${SUN_HOURS_WINDOWS[window].label}`];
  if (altitude != null) figures.push(`Noon sun ${altitude.toFixed(1)}°`);
  if (daylight) figures.push(`Daylight ${solarDaylightLabel(daylight.sunrise, daylight.sunset)}`);
  const eased = resolution ? sunHoursEasedLabel(resolution) : null;
  const legendNotes = [
    ...(resolution ? [sunHoursResolutionLabel(resolution)] : []),
    ...(eased ? [eased] : []),
    sunHoursLegendSurfacesNote(window, pickedOnly),
  ];
  return {
    siteName: source.siteName,
    subtitle: SOLAR_SHEET_SUBTITLE,
    title: `${date.name} · ${date.label}`,
    figures,
    maxHours,
    ticks: dockCompactTickLabels(maxHours),
    legendNotes,
    notes: [{ text: SOURCE_NOTE }, { text: DIRECT_NOTE, strong: true }],
  };
}

export function solarSheetFilename(placeLabel: string, center: { lat: number; lon: number }, date: SolarSheetDate): string {
  return `CityCut_${sunStudySiteSlug(placeLabel, center)}_SunHours_${date.label.replace(/\s+/g, "")}.png`;
}

export function solarSheetsZipName(placeLabel: string, center: { lat: number; lon: number }): string {
  return `CityCut_${sunStudySiteSlug(placeLabel, center)}_SunHours_Sheets.zip`;
}

function drawLegend(pen: ReturnType<typeof sheetPen>, input: SolarSheetInput, y: number): number {
  const { ctx, layout, fonts, style } = pen;
  const { column, unit } = layout;
  let cursor = kicker(pen, "Direct sun hours", y);
  const barHeight = Math.round(unit * 2.5);
  const gradient = ctx.createLinearGradient(column.x, 0, column.x + column.width, 0);
  for (const stop of DIRECT_PALETTE_STOPS) gradient.addColorStop(stop.t, getColour(stop.key));
  ctx.fillStyle = gradient;
  ctx.fillRect(column.x, cursor, column.width, barHeight);
  cursor += barHeight + Math.round(unit);
  const last = input.ticks.length - 1;
  input.ticks.forEach((tick, index) => {
    const fraction = last > 0 ? index / last : 0;
    const align: CanvasTextAlign = index === 0 ? "left" : index === last ? "right" : "center";
    text(pen, tick, column.x + fraction * column.width, cursor + fontSizePx(layout, -1), fonts.mono(-1), style.ink, align);
  });
  cursor += Math.round(fontSizePx(layout, -1) * 2);
  for (const note of input.legendNotes) {
    text(pen, note, column.x, cursor + fontSizePx(layout, -1), fonts.sans(-1), style.inkMuted);
    cursor += Math.round(fontSizePx(layout, -1) * 1.5);
  }
  return cursor;
}

export function drawSolarSheet(
  ctx: CanvasRenderingContext2D,
  layout: SheetLayout,
  capture: SheetCapture,
  input: SolarSheetInput,
  style: SheetStyle,
  options: { transparent: boolean },
): SolarSheetMetrics {
  const pen = sheetPen(ctx, layout, style);
  const { column, unit } = layout;
  const { fonts } = pen;
  const image = drawSheetMap(pen, capture, options.transparent);
  let cursor = Math.max(drawSheetTitle(pen, input.siteName, input.subtitle), column.y + layout.titleHeight);

  cursor += Math.round(unit * 2);
  text(pen, input.title, column.x, cursor + fontSizePx(layout, 2), fonts.sans(2, 700), style.ink);
  cursor += Math.round(fontSizePx(layout, 2) * 1.7);
  for (const figure of input.figures) {
    text(pen, figure, column.x, cursor + fontSizePx(layout, 0), fonts.mono(0, 600), style.ink);
    cursor += Math.round(fontSizePx(layout, 0) * 1.6);
  }

  cursor += Math.round(unit * 2);
  rule(pen, cursor);
  const legendEnd = drawLegend(pen, input, cursor + Math.round(unit * 2));

  return { legendEnd, ...drawSheetFooter(pen, capture, image, input.notes, legendEnd) };
}

export async function composeSolarSheet(capture: Blob, input: SolarSheetInput, options: SheetComposeOptions): Promise<Uint8Array> {
  return composeSheet(capture, options, (ctx, layout, sheetCapture, style) => {
    drawSolarSheet(ctx, layout, sheetCapture, input, style, { transparent: options.transparent });
  });
}
