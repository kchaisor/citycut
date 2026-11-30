import { scaleBarLengthM, type SheetFrame } from "./sheetScale";
import { cutMarginTrim } from "./sheetFraming";

export type SheetRect = { x: number; y: number; width: number; height: number };

export type SheetLayout = {
  width: number;
  height: number;
  unit: number;
  margin: number;
  gutter: number;
  main: SheetRect;
  column: SheetRect;
  titleHeight: number;
};

export type SheetKind = "normal" | "highQuality";

export const A3_SHEET_SIZES: Record<SheetKind, { width: number; height: number }> = {
  normal: { width: 2480, height: 1754 },
  highQuality: { width: 4961, height: 3508 },
};

export type SheetStyle = {
  page: string;
  ink: string;
  inkMuted: string;
  rule: string;
  sans: string;
  mono: string;
};

export type SheetCapture = {
  source: CanvasImageSource;
  width: number;
  height: number;
  frame: SheetFrame | null;
  trim?: SheetRect | null;
};

export type SheetNote = { text: string; strong?: boolean };

export type SheetFooterMetrics = { furniture: { top: number; bottom: number } | null; notesRule: number };

export type PixelGrid = { data: ArrayLike<number>; width: number; height: number };

export type Rgb = { r: number; g: number; b: number };

export type SheetComposeOptions = { highQuality: boolean; transparent: boolean; frame: SheetFrame | null; cutMargin?: number };

const BASE_SHEET_WIDTH = 2480;
const GRID_PX = 8;
const MARGIN_UNITS = 9;
const GUTTER_UNITS = 8;
const COLUMN_SHARE = 0.25;
const TITLE_UNITS = 20;
const TYPE_RATIO = 1.25;
const BASE_FONT_PX = 22.5;
const TRIM_TOLERANCE = 4;

export function contentBounds(image: PixelGrid, background: Rgb | null, tolerance = TRIM_TOLERANCE): SheetRect | null {
  const { data, width, height } = image;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      if (data[at + 3]! === 0) continue;
      if (
        background &&
        Math.abs(data[at]! - background.r) <= tolerance &&
        Math.abs(data[at + 1]! - background.g) <= tolerance &&
        Math.abs(data[at + 2]! - background.b) <= tolerance
      )
        continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

export function trimmedFrame(frame: SheetFrame, captureWidth: number, trim: SheetRect | null): SheetFrame {
  if (!trim || !(captureWidth > 0)) return frame;
  return { ...frame, metresAcross: (frame.metresAcross * trim.width) / captureWidth };
}

export function sheetLayout(width: number, height: number): SheetLayout {
  const unit = (GRID_PX * width) / BASE_SHEET_WIDTH;
  const margin = Math.round(MARGIN_UNITS * unit);
  const gutter = Math.round(GUTTER_UNITS * unit);
  const contentWidth = width - 2 * margin;
  const contentHeight = height - 2 * margin;
  const columnWidth = Math.round((contentWidth * COLUMN_SHARE) / unit) * unit;
  const column: SheetRect = {
    x: Math.round(width - margin - columnWidth),
    y: margin,
    width: Math.round(columnWidth),
    height: contentHeight,
  };
  const main: SheetRect = {
    x: margin,
    y: margin,
    width: column.x - gutter - margin,
    height: contentHeight,
  };
  return { width, height, unit, margin, gutter, main, column, titleHeight: Math.round(TITLE_UNITS * unit) };
}

export function sheetCropOption(highQuality: boolean): { aspect: number; minWidthPx: number } {
  const size = A3_SHEET_SIZES[highQuality ? "highQuality" : "normal"];
  const { main } = sheetLayout(size.width, size.height);
  return { aspect: main.width / main.height, minWidthPx: main.width };
}

export function containRect(sourceWidth: number, sourceHeight: number, box: SheetRect): SheetRect {
  const scale = Math.min(box.width / sourceWidth, box.height / sourceHeight);
  const width = Math.round(sourceWidth * scale);
  const height = Math.round(sourceHeight * scale);
  return { x: Math.round(box.x + (box.width - width) / 2), y: Math.round(box.y + (box.height - height) / 2), width, height };
}

export function readSheetStyle(root: HTMLElement = document.documentElement): SheetStyle {
  const css = getComputedStyle(root);
  const token = (name: string) => css.getPropertyValue(name).trim();
  return {
    page: token("--bg-elev"),
    ink: token("--ink"),
    inkMuted: token("--ink-2"),
    rule: token("--ink-3"),
    sans: token("--sans"),
    mono: token("--mono"),
  };
}

export type SheetFonts = { sans: (step: number, weight?: number) => string; mono: (step: number, weight?: number) => string };

export type SheetPen = { ctx: CanvasRenderingContext2D; layout: SheetLayout; style: SheetStyle; fonts: SheetFonts };

export function fontSizePx(layout: SheetLayout, step: number): number {
  return Math.round(BASE_FONT_PX * TYPE_RATIO ** step * (layout.width / BASE_SHEET_WIDTH));
}

function fontsFor(layout: SheetLayout, style: SheetStyle): SheetFonts {
  return {
    sans: (step, weight = 500) => `${weight} ${fontSizePx(layout, step)}px ${style.sans}`,
    mono: (step, weight = 500) => `${weight} ${fontSizePx(layout, step)}px ${style.mono}`,
  };
}

export function sheetPen(ctx: CanvasRenderingContext2D, layout: SheetLayout, style: SheetStyle): SheetPen {
  return { ctx, layout, style, fonts: fontsFor(layout, style) };
}

export function wrapText(ctx: CanvasRenderingContext2D, value: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of value.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export function text(
  pen: SheetPen,
  value: string,
  x: number,
  y: number,
  font: string,
  colour: string,
  align: CanvasTextAlign = "left",
  baseline: CanvasTextBaseline = "alphabetic",
): void {
  pen.ctx.font = font;
  pen.ctx.fillStyle = colour;
  pen.ctx.textAlign = align;
  pen.ctx.textBaseline = baseline;
  pen.ctx.fillText(value, x, y);
}

export function paragraph(pen: SheetPen, value: string, x: number, y: number, maxWidth: number, font: string, colour: string, step: number): number {
  pen.ctx.font = font;
  const lineHeight = Math.round(fontSizePx(pen.layout, step) * 1.4);
  let cursor = y;
  for (const line of wrapText(pen.ctx, value, maxWidth)) {
    text(pen, line, x, cursor + fontSizePx(pen.layout, step), font, colour);
    cursor += lineHeight;
  }
  return cursor;
}

export function hairlinePx(layout: SheetLayout): number {
  return Math.max(1, Math.round(layout.width / BASE_SHEET_WIDTH));
}

export function rule(pen: SheetPen, y: number): void {
  const { ctx, layout, style } = pen;
  ctx.strokeStyle = style.rule;
  ctx.lineWidth = hairlinePx(layout);
  ctx.beginPath();
  ctx.moveTo(layout.column.x, y);
  ctx.lineTo(layout.column.x + layout.column.width, y);
  ctx.stroke();
}

export function kicker(pen: SheetPen, label: string, y: number): number {
  const size = fontSizePx(pen.layout, -1);
  text(pen, label.toUpperCase(), pen.layout.column.x, y + size, pen.fonts.sans(-1, 700), pen.style.inkMuted);
  return y + Math.round(size * 1.6);
}

export function drawSheetMap(pen: SheetPen, capture: SheetCapture, transparent: boolean): SheetRect {
  const { ctx, layout, style } = pen;
  if (!transparent) {
    ctx.fillStyle = style.page;
    ctx.fillRect(0, 0, layout.width, layout.height);
  }
  const trim = capture.trim ?? { x: 0, y: 0, width: capture.width, height: capture.height };
  const image = containRect(trim.width, trim.height, layout.main);
  ctx.drawImage(capture.source, trim.x, trim.y, trim.width, trim.height, image.x, image.y, image.width, image.height);
  ctx.strokeStyle = style.rule;
  ctx.lineWidth = hairlinePx(layout);
  ctx.strokeRect(image.x - 0.5, image.y - 0.5, image.width + 1, image.height + 1);
  return image;
}

export function drawSheetTitle(pen: SheetPen, siteName: string, subtitle: string): number {
  const { ctx, layout, style, fonts } = pen;
  const { column } = layout;
  let titleSize = fontSizePx(layout, 4);
  ctx.font = fonts.sans(4, 700);
  const titleWidth = ctx.measureText(siteName).width;
  if (titleWidth > column.width) titleSize = Math.floor((titleSize * column.width) / titleWidth);
  text(pen, siteName, column.x, column.y + titleSize, `700 ${titleSize}px ${style.sans}`, style.ink);
  return paragraph(pen, subtitle, column.x, column.y + Math.round(titleSize * 1.3), column.width, fonts.sans(1), style.inkMuted, 1);
}

function drawNorthArrow(pen: SheetPen, cx: number, cy: number, northRad: number): void {
  const { ctx, layout, style } = pen;
  const half = layout.unit * 4;
  const head = layout.unit * 2.5;
  const wing = layout.unit * 1.25;
  const labelGap = layout.unit + fontSizePx(layout, 0) / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(northRad);
  ctx.strokeStyle = style.ink;
  ctx.lineWidth = hairlinePx(layout) * 2;
  ctx.beginPath();
  ctx.moveTo(0, half);
  ctx.lineTo(0, -half + head);
  ctx.stroke();
  ctx.fillStyle = style.ink;
  ctx.beginPath();
  ctx.moveTo(0, -half);
  ctx.lineTo(wing, -half + head);
  ctx.lineTo(-wing, -half + head);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const reach = half + labelGap;
  text(pen, "N", cx + Math.sin(northRad) * reach, cy - Math.cos(northRad) * reach, pen.fonts.sans(0, 700), style.ink, "center", "middle");
}

function drawScaleBar(pen: SheetPen, x: number, centreY: number, lengthPx: number, lengthM: number): void {
  const { ctx, layout, style, fonts } = pen;
  const thickness = Math.round(layout.unit);
  const top = Math.round(centreY - thickness);
  const segments = 4;
  const segment = lengthPx / segments;
  ctx.lineWidth = hairlinePx(layout);
  ctx.strokeStyle = style.ink;
  for (let k = 0; k < segments; k++) {
    ctx.fillStyle = k % 2 === 0 ? style.ink : style.page;
    ctx.fillRect(x + k * segment, top, segment, thickness);
  }
  ctx.strokeRect(x, top, lengthPx, thickness);
  const labelY = top + thickness + Math.round(layout.unit * 0.75) + fontSizePx(layout, -1);
  text(pen, "0", x, labelY, fonts.mono(-1), style.ink, "center");
  text(pen, `${lengthM} m`, x + lengthPx, labelY, fonts.mono(-1), style.ink, "center");
}

function furnitureHeight(layout: SheetLayout): number {
  return 2 * (layout.unit * 4 + layout.unit + fontSizePx(layout, 0) / 2);
}

function drawFurniture(pen: SheetPen, image: SheetRect, frame: SheetFrame, top: number): void {
  const { layout } = pen;
  const column = layout.column;
  const height = furnitureHeight(layout);
  const centreY = top + height / 2;
  let x = column.x;
  if (frame.northRad != null) {
    drawNorthArrow(pen, column.x + height / 2, centreY, frame.northRad);
    x += height + Math.round(layout.unit * 3);
  }
  const lengthM = scaleBarLengthM(frame.metresAcross);
  const lengthPx = (lengthM / frame.metresAcross) * image.width;
  pen.ctx.font = pen.fonts.mono(-1);
  const reserve = pen.ctx.measureText(`${lengthM} m`).width / 2;
  if (lengthM > 0 && x + lengthPx + reserve <= column.x + column.width) drawScaleBar(pen, x, centreY, lengthPx, lengthM);
}

export function drawSheetFooter(pen: SheetPen, capture: SheetCapture, image: SheetRect, notes: readonly SheetNote[], contentEnd: number): SheetFooterMetrics {
  const { ctx, layout, style, fonts } = pen;
  const { column, unit } = layout;
  const noteLine = Math.round(fontSizePx(layout, -1) * 1.5);
  ctx.font = fonts.sans(-1);
  const lines = notes.flatMap((note) => wrapText(ctx, note.text, column.width).map((line) => ({ line, strong: note.strong === true })));
  const notesTop = column.y + column.height - lines.length * noteLine;
  const notesRule = notesTop - Math.round(unit * 2);
  rule(pen, notesRule);
  lines.forEach(({ line, strong }, index) => {
    text(pen, line, column.x, notesTop + index * noteLine + fontSizePx(layout, -1), fonts.sans(-1), strong ? style.ink : style.inkMuted);
  });

  const height = furnitureHeight(layout);
  const furnitureTop = notesRule - Math.round(unit * 2) - height;
  const frame = capture.frame ? trimmedFrame(capture.frame, capture.width, capture.trim ?? null) : null;
  const fits = frame != null && furnitureTop - Math.round(unit * 2) >= contentEnd + Math.round(unit);
  if (fits) {
    rule(pen, furnitureTop - Math.round(unit * 2));
    drawFurniture(pen, image, frame, furnitureTop);
  }
  return { furniture: fits ? { top: furnitureTop, bottom: furnitureTop + height } : null, notesRule };
}

async function loadSheetFonts(style: SheetStyle, layout: SheetLayout): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const fonts = fontsFor(layout, style);
  await Promise.all([fonts.sans(0, 500), fonts.sans(0, 600), fonts.sans(0, 700), fonts.mono(0, 500), fonts.mono(0, 600)].map((font) => document.fonts.load(font).catch(() => [])));
  await document.fonts.ready;
}

function measureTrim(bitmap: ImageBitmap, page: string, transparent: boolean): SheetRect | null {
  const probe = document.createElement("canvas");
  probe.width = bitmap.width;
  probe.height = bitmap.height;
  const ctx = probe.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  let background: Rgb | null = null;
  if (!transparent) {
    ctx.fillStyle = page;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    background = { r: r!, g: g!, b: b! };
    ctx.clearRect(0, 0, 1, 1);
  }
  ctx.drawImage(bitmap, 0, 0);
  return contentBounds(ctx.getImageData(0, 0, bitmap.width, bitmap.height), background);
}

export async function composeSheet(
  capture: Blob,
  options: SheetComposeOptions,
  draw: (ctx: CanvasRenderingContext2D, layout: SheetLayout, capture: SheetCapture, style: SheetStyle) => void,
): Promise<Uint8Array> {
  const size = A3_SHEET_SIZES[options.highQuality ? "highQuality" : "normal"];
  const layout = sheetLayout(size.width, size.height);
  const style = readSheetStyle();
  await loadSheetFonts(style, layout);
  const bitmap = await createImageBitmap(capture);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not prepare the sheet.");
    const cutTrim =
      options.cutMargin != null && options.frame?.cutM
        ? cutMarginTrim(bitmap, options.frame.metresAcross, options.frame.cutM, options.cutMargin)
        : null;
    const trim = cutTrim ?? measureTrim(bitmap, style.page, options.transparent);
    draw(ctx, layout, { source: bitmap, width: bitmap.width, height: bitmap.height, frame: options.frame, trim }, style);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Could not encode the sheet.");
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    bitmap.close();
  }
}
