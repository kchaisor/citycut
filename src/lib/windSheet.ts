import { COMFORT_SWATCH, windPlanSeasonLabel, windPlanTitle } from "../components/WindPlanCard";
import { getColour } from "./colours";
import type { NamedViewSnapshot } from "./namedViews";
import { WIND_DAYPARTS } from "./windDayparts";
import { findDesignWind, designWindsFor } from "./windDesignWinds";
import { formatCalmPercent, WIND_BAND_COLOUR_VARS, windSpeedBinRangeLabel } from "./windBins";
import { COMFORT_CLASSES, COMFORT_CLASS_LABELS, COMFORT_THRESHOLDS_MS } from "./windComfort";
import { comfortShareLabel, type ComfortShares } from "./windComfortShares";
import { windPlanLegendStops, windPlanSpeedTicks, type WindPlanMode } from "./windPlanField";
import type { WindPeriodId, WindPeriodStats } from "./windRose";
import { formatStationLine1, windRoseStationLines } from "./windRoseCaptions";
import {
  DEFAULT_WIND_ROSE_LAYOUT,
  WIND_ROSE_FREQUENCY_GUIDES,
  windRoseCardinalPositions,
  windRoseStackedWedges,
} from "./windRoseChart";
import type { SiteWindSelection } from "./windRoseData";
import { analyzeSiteWind } from "./windRoseStats";
import { sunStudySiteSlug } from "./sunStudyExport";
import {
  A3_SHEET_SIZES,
  composeSheet,
  containRect,
  contentBounds,
  drawSheetFooter,
  drawSheetMap,
  drawSheetTitle,
  fontSizePx,
  kicker,
  readSheetStyle,
  rule,
  sheetCropOption,
  sheetLayout,
  sheetPen,
  text,
  trimmedFrame,
  type PixelGrid,
  type Rgb,
  type SheetCapture,
  type SheetComposeOptions,
  type SheetLayout,
  type SheetPen,
  type SheetRect,
  type SheetStyle,
} from "./a3Sheet";
import type { WindPlanViewId } from "./windState";
import { windPrevailingBadge } from "../components/model/windRoseCard";

export type { PixelGrid, Rgb, SheetRect };
export { containRect, contentBounds, trimmedFrame };

export type WindSheetLayout = SheetLayout & { rose: SheetRect };

export type WindSheetKind = "normal" | "highQuality";

export const WIND_SHEET_SIZES = A3_SHEET_SIZES;

const ROSE_SHARE = 0.8;
const ROSE_EXTENT = 216;
const ROSE_FONT_CARDINAL = 11;
const ROSE_FONT_CALM = 8;
const WIND_BAND_COUNT = WIND_BAND_COLOUR_VARS.length;
const CFD_NOTE = "Indicative only, not a CFD study";
const ROSE_RINGS_KEY = `Rings ${WIND_ROSE_FREQUENCY_GUIDES.map((frac) => `${Math.round(frac * 100)}%`).join(" / ")}`;
const REGIONAL_NOTE = "Regional station, not site wind";
const COMFORT_LIMITS_MS = COMFORT_THRESHOLDS_MS.slice(0, COMFORT_CLASSES.length - 1);

export type WindSheetInput = {
  siteName: string;
  viewName: string;
  stats: WindPeriodStats;
  seasonTimeLabel: string;
  prevailing: string;
  calm: string | null;
  mode: WindPlanMode;
  planView: WindPlanViewId;
  scaleMaxMs: number | null;
  comfortShares: ComfortShares | null;
  stationLine: string;
  sourceLine: string;
};

export type WindSheetSource = {
  selection: SiteWindSelection | null;
  scaleMaxMs: number | null;
  comfortShares: ComfortShares | null;
};

export type WindSheetStyle = SheetStyle;

export type WindSheetCapture = SheetCapture;

export type WindSheetMetrics = { planLegendEnd: number; furniture: { top: number; bottom: number } | null; notesRule: number };

export function windSheetCropOption(highQuality: boolean): { aspect: number; minWidthPx: number } {
  return sheetCropOption(highQuality);
}

export function isWindSheetView(snapshot: Pick<NamedViewSnapshot, "tab" | "view" | "analyses">): boolean {
  return snapshot.tab === "3d" && snapshot.view.projection === "plan" && snapshot.analyses.wind;
}

export function windSheetLayout(width: number, height: number): WindSheetLayout {
  const base = sheetLayout(width, height);
  const roseSide = Math.round(base.column.width * ROSE_SHARE);
  const rose: SheetRect = {
    x: Math.round(base.column.x + (base.column.width - roseSide) / 2),
    y: base.column.y + base.titleHeight,
    width: roseSide,
    height: roseSide,
  };
  return { ...base, rose };
}

export function windSheetInput(
  source: WindSheetSource,
  snapshot: NamedViewSnapshot,
  siteName: string,
  viewName: string,
): WindSheetInput | null {
  const { selection } = source;
  if (!selection) return null;
  const { period, daypart } = snapshot.wind;
  const stats = analyzeSiteWind(selection, period, daypart);
  if (!stats) return null;
  const design = findDesignWind(designWindsFor(selection), snapshot.wind.designWind);
  const season = design ? `Design ${design.label}` : windPlanSeasonLabel(period);
  const badge = windPrevailingBadge(stats, true);
  return {
    siteName,
    viewName,
    stats,
    seasonTimeLabel: `${season} · ${WIND_DAYPARTS[daypart].label}`,
    prevailing: badge.prevailing,
    calm: badge.calm,
    mode: snapshot.windPlan.mode,
    planView: snapshot.windPlan.view,
    scaleMaxMs: source.scaleMaxMs,
    comfortShares: source.comfortShares,
    stationLine: formatStationLine1(selection).replace(/⁠/g, "").replace(/ /g, " "),
    sourceLine: windRoseStationLines(selection).line2,
  };
}

export function readWindSheetStyle(root: HTMLElement = document.documentElement): WindSheetStyle {
  return readSheetStyle(root);
}

type Pen = SheetPen & { layout: WindSheetLayout };

function drawRose(pen: Pen, stats: WindPeriodStats): void {
  const { ctx, layout, style } = pen;
  const rose = DEFAULT_WIND_ROSE_LAYOUT;
  const scale = layout.rose.width / ROSE_EXTENT;
  ctx.save();
  ctx.translate(layout.rose.x + layout.rose.width / 2, layout.rose.y + layout.rose.height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-rose.cx, -rose.cy);
  ctx.lineWidth = 1;
  ctx.strokeStyle = getColour("--wind-rose-ring");
  ctx.beginPath();
  ctx.arc(rose.cx, rose.cy, rose.outerR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = getColour("--wind-rose-guide");
  ctx.setLineDash([4, 3]);
  for (const frac of WIND_ROSE_FREQUENCY_GUIDES) {
    ctx.beginPath();
    ctx.arc(rose.cx, rose.cy, rose.petalMaxR * frac, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.95;
  for (const wedge of windRoseStackedWedges(stats, rose)) {
    ctx.fillStyle = wedge.fill;
    ctx.fill(new Path2D(wedge.d));
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = getColour("--wind-rose-card-surface");
  ctx.beginPath();
  ctx.arc(rose.cx, rose.cy, rose.hubR, 0, Math.PI * 2);
  ctx.fill();
  const mono = `500 ${ROSE_FONT_CALM}px ${style.mono}`;
  const marks = windRoseCardinalPositions(rose);
  const markFont = `600 ${ROSE_FONT_CARDINAL}px ${style.sans}`;
  text(pen, "N", marks.n.x, marks.n.y, markFont, getColour("--wind-rose-n-label"), "center", "middle");
  text(pen, "E", marks.e.x, marks.e.y, markFont, getColour("--wind-rose-h-label"), "center", "middle");
  text(pen, "S", marks.s.x, marks.s.y, markFont, getColour("--wind-rose-h-label"), "center", "middle");
  text(pen, "W", marks.w.x, marks.w.y, markFont, getColour("--wind-rose-h-label"), "center", "middle");
  text(pen, "Calm", rose.cx, rose.cy - 4, `500 ${ROSE_FONT_CALM}px ${style.sans}`, getColour("--wind-calm-caption"), "center", "middle");
  text(pen, formatCalmPercent(stats.calmPercent), rose.cx, rose.cy + 6, mono, getColour("--wind-calm-caption"), "center", "middle");
  ctx.restore();
}

function drawBandLegend(pen: Pen, y: number): number {
  const { layout, fonts, style } = pen;
  const cursor = kicker(pen, "Wind speed", y);
  const row = Math.round(fontSizePx(layout, 0) * 1.5);
  const swatch = Math.round(layout.unit * 2);
  let at = cursor;
  for (let band = 0; band < WIND_BAND_COUNT; band++) {
    pen.ctx.fillStyle = getColour(WIND_BAND_COLOUR_VARS[band]!);
    pen.ctx.fillRect(layout.column.x, at + Math.round((row - swatch) / 2), swatch * 2, swatch);
    text(pen, windSpeedBinRangeLabel(band), layout.column.x + swatch * 3, at + row / 2, fonts.mono(-1), style.ink, "left", "middle");
    at += row;
  }
  return at;
}

function drawPlanLegend(pen: Pen, input: WindSheetInput, y: number): number {
  const comfort = input.mode === "comfort" && input.planView !== "flow";
  const { ctx, layout, fonts, style } = pen;
  const column = layout.column;
  let cursor = kicker(pen, windPlanTitle({ mode: comfort ? "comfort" : "speed" }), y);
  const barHeight = Math.round(layout.unit * 2.5);
  const caption = comfort ? "Comfort (m/s, 5% of the time)" : "Velocity (m/s)";
  text(pen, caption, column.x, cursor + fontSizePx(layout, -1), fonts.sans(-1, 600), style.ink);
  cursor += Math.round(fontSizePx(layout, -1) * 1.6);
  if (comfort) {
    const segment = column.width / COMFORT_CLASSES.length;
    COMFORT_CLASSES.forEach((cls, k) => {
      ctx.fillStyle = getColour(COMFORT_SWATCH[cls]);
      ctx.fillRect(Math.round(column.x + k * segment), cursor, Math.ceil(segment), barHeight);
    });
    cursor += barHeight + Math.round(layout.unit);
    COMFORT_LIMITS_MS.forEach((limit, k) => {
      text(pen, String(limit), column.x + ((k + 1) / COMFORT_CLASSES.length) * column.width, cursor + fontSizePx(layout, -1), fonts.mono(-1), style.ink, "center");
    });
    cursor += Math.round(fontSizePx(layout, -1) * 1.8);
    const row = Math.round(fontSizePx(layout, 0) * 1.5);
    const swatch = Math.round(layout.unit * 1.75);
    for (const cls of COMFORT_CLASSES) {
      ctx.fillStyle = getColour(COMFORT_SWATCH[cls]);
      ctx.fillRect(column.x, cursor + Math.round((row - swatch) / 2), swatch, swatch);
      text(pen, COMFORT_CLASS_LABELS[cls], column.x + swatch * 2, cursor + row / 2, fonts.sans(-1), style.ink, "left", "middle");
      const share = input.comfortShares?.[cls];
      if (share != null) text(pen, comfortShareLabel(share), column.x + column.width, cursor + row / 2, fonts.mono(-1), style.ink, "right", "middle");
      cursor += row;
    }
    return cursor;
  }
  const gradient = ctx.createLinearGradient(column.x, 0, column.x + column.width, 0);
  for (const stop of windPlanLegendStops(input.scaleMaxMs ?? undefined)) gradient.addColorStop(stop.pct / 100, getColour(stop.token));
  ctx.fillStyle = gradient;
  ctx.fillRect(column.x, cursor, column.width, barHeight);
  cursor += barHeight + Math.round(layout.unit);
  if (input.scaleMaxMs != null) {
    const labelFont = fonts.mono(-1);
    for (const tick of windPlanSpeedTicks(input.scaleMaxMs)) {
      const fraction = tick / input.scaleMaxMs;
      ctx.font = labelFont;
      const width = ctx.measureText(String(tick)).width;
      text(pen, String(tick), column.x + fraction * column.width - fraction * width, cursor + fontSizePx(layout, -1), labelFont, style.ink);
    }
    cursor += Math.round(fontSizePx(layout, -1) * 1.8);
  }
  return cursor;
}

export function drawWindSheet(
  ctx: CanvasRenderingContext2D,
  layout: WindSheetLayout,
  capture: WindSheetCapture,
  input: WindSheetInput,
  style: WindSheetStyle,
  options: { transparent: boolean },
): WindSheetMetrics {
  const pen: Pen = { ...sheetPen(ctx, layout, style), layout };
  const { column, unit } = layout;
  const { fonts } = pen;
  const image = drawSheetMap(pen, capture, options.transparent);
  drawSheetTitle(pen, input.siteName, input.viewName);

  drawRose(pen, input.stats);

  let cursor = layout.rose.y + layout.rose.height;
  cursor += Math.round(unit);
  text(pen, ROSE_RINGS_KEY, layout.rose.x + layout.rose.width / 2, cursor + fontSizePx(layout, -1), fonts.mono(-1), style.inkMuted, "center");
  cursor += fontSizePx(layout, -1) + Math.round(unit * 2);
  text(pen, input.seasonTimeLabel, column.x, cursor + fontSizePx(layout, 1), fonts.sans(1, 600), style.ink);
  cursor += Math.round(fontSizePx(layout, 1) * 1.6);
  text(pen, input.prevailing, column.x, cursor + fontSizePx(layout, 0), fonts.mono(0, 600), style.ink);
  cursor += Math.round(fontSizePx(layout, 0) * 1.5);
  if (input.calm) {
    text(pen, input.calm, column.x, cursor + fontSizePx(layout, -1), fonts.mono(-1), style.inkMuted);
    cursor += Math.round(fontSizePx(layout, -1) * 1.6);
  }

  cursor += Math.round(unit * 2);
  rule(pen, cursor);
  cursor = drawBandLegend(pen, cursor + Math.round(unit * 2));

  cursor += Math.round(unit * 2);
  rule(pen, cursor);
  const planLegendEnd = drawPlanLegend(pen, input, cursor + Math.round(unit * 2));

  const notes = [{ text: input.stationLine }, { text: input.sourceLine }, { text: REGIONAL_NOTE }, { text: CFD_NOTE, strong: true }];
  const footer = drawSheetFooter(pen, capture, image, notes, planLegendEnd);
  return { planLegendEnd, ...footer };
}

export function windSeasonSheetFilename(placeLabel: string, center: { lat: number; lon: number }, period: WindPeriodId): string {
  return `CityCut_${sunStudySiteSlug(placeLabel, center)}_Wind_${windPlanSeasonLabel(period).replace(/\s+/g, "")}.png`;
}

export function windSeasonSheetsZipName(placeLabel: string, center: { lat: number; lon: number }): string {
  return `CityCut_${sunStudySiteSlug(placeLabel, center)}_Wind_Sheets.zip`;
}

export function windSeasonSheetViewName(mode: WindPlanMode): string {
  return `Wind Rose · ${mode === "comfort" ? "Pedestrian comfort" : "Wind speed"}`;
}

export async function composeWindSheet(capture: Blob, input: WindSheetInput, options: SheetComposeOptions): Promise<Uint8Array> {
  return composeSheet(capture, options, (ctx, layout, sheetCapture, style) => {
    drawWindSheet(ctx, windSheetLayout(layout.width, layout.height), sheetCapture, input, style, { transparent: options.transparent });
  });
}
