import { defaultExplodedAxoSettings, type ExplodedAxoSettings } from "./explodedAxo";
import type { LineStyles } from "./drawingStyle";
import type { ViewStyle } from "./aiView";
import type { CameraShot } from "./cameraShot";
import { exportKind, track } from "./analytics";
import { slugifyPlace } from "./placeLabel";
import type { SitePlanExportOptions } from "./aiPlan";
import type { HeliodonDiagramExportOptions, HeliodonGroundExportOptions } from "./heliodonDiagram";
import type { PlanShadowInput } from "./buildingShadows";
import type { CityModel } from "../types";

export const EXPORT_IDS = ["png", "3dm", "ai-view", "ai-site", "ai-figure", "ai-exploded", "ai-isometric"] as const;

export type ExportId = (typeof EXPORT_IDS)[number];

export function fileStem(model: CityModel): string {
  const lat = `${Math.abs(model.center.lat).toFixed(4)}${model.center.lat < 0 ? "S" : "N"}`;
  const lon = `${Math.abs(model.center.lon).toFixed(4)}${model.center.lon < 0 ? "W" : "E"}`;
  const tail = `${lat}-${lon}-${Math.round(model.sideM)}m`;
  const slug = slugifyPlace(model.placeLabel);
  return slug ? `citycut-${slug}-${tail}` : `citycut-${tail}`;
}

export function pngFilename(model: CityModel): string {
  return `${fileStem(model)}.png`;
}

export function aiFilename(
  model: CityModel,
  kind: "view" | "site" | "figure" | "exploded" | "isometric",
  scale?: number,
): string {
  const stem = fileStem(model);
  if (kind === "view") return `${stem}-view.ai`;
  if (kind === "site") return `${stem}-site-1-${scale}.ai`;
  if (kind === "figure") return `${stem}-figure-ground-1-${scale}.ai`;
  if (kind === "isometric") return `${stem}-isometric-1-${scale}.ai`;
  return `${stem}-exploded-axo-1-${scale}.ai`;
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  track("export", { format: exportKind(filename) });
}

export function downloadBytes(filename: string, bytes: Uint8Array, type: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  downloadBlob(filename, new Blob([copy], { type }));
}

export type RhinoDownloadOptions = {
  heliodon?: HeliodonGroundExportOptions | null;
  shadows?: PlanShadowInput | null;
  castShadows?: boolean;
  uniformBuildings?: boolean;
  colourBySource?: boolean;
  wind?: { selection: import("./windRoseData").SiteWindSelection; period: import("./windRose").WindPeriodId } | null;
  windStreaks?: readonly import("./windPrevailingStreams").PrevailingStream[] | null;
  windStreaksSpreadRadiusM?: number | null;
  hideTrees?: boolean;
  importedMassing?: import("./rhinoExport").ImportedMassingExport[] | null;
  buildingsAsMesh?: boolean;
};

export async function downloadSectionDrawing(
  model: CityModel,
  knife: import("./sectionKnife/state").SectionKnifeEntry,
  applyVerticalExaggeration: boolean,
): Promise<{ svg: string; layers: string[] }> {
  const { buildSectionExportSvg, buildSectionExport3dm, sectionExportLayerNames } = await import(
    "./sectionKnife/sectionExport"
  );
  const svg = buildSectionExportSvg(model, knife.pose, { applyVerticalExaggeration, knife });
  const layers = sectionExportLayerNames(svg);
  const bytes = await buildSectionExport3dm(model, knife.pose, { applyVerticalExaggeration, knife });
  const stem = fileStem(model);
  downloadBlob(`${stem}-section-${knife.id}.svg`, new Blob([svg], { type: "image/svg+xml" }));
  downloadBytes(`${stem}-section-${knife.id}.3dm`, bytes, "application/octet-stream");
  if (typeof document !== "undefined") {
    document.body.dataset.sectionExportLayers = layers.join("|");
    document.body.dataset.sectionExportHasGround = layers.includes("Section::Ground") ? "1" : "0";
  }
  return { svg, layers };
}

export async function download3dm(
  model: CityModel,
  options?: HeliodonGroundExportOptions | RhinoDownloadOptions | null,
): Promise<void> {
  const { cityModelTo3dm } = await import("./rhinoExport");
  const bytes = await cityModelTo3dm(model, options);
  downloadBytes(`${fileStem(model)}.3dm`, bytes, "application/octet-stream");
}

export async function downloadSiteAi(
  model: CityModel,
  scale: number,
  style?: LineStyles,
  exportOptions?: SitePlanExportOptions | HeliodonDiagramExportOptions | null,
): Promise<void> {
  const { sitePlanAi } = await import("./aiPlan");
  const bytes = await sitePlanAi(model, scale, style, exportOptions);
  downloadBytes(aiFilename(model, "site", scale), bytes, "application/pdf");
}

export function svgFilename(model: CityModel, kind: "site" | "figure" | "isometric", scale: number): string {
  return aiFilename(model, kind, scale).replace(/\.ai$/, ".svg");
}

export function sitePlan3dmFilename(model: CityModel, scale: number): string {
  return aiFilename(model, "site", scale).replace(/\.ai$/, ".3dm");
}

export async function downloadSite3dm(
  model: CityModel,
  scale: number,
  style?: LineStyles,
  exportOptions?: SitePlanExportOptions | null,
): Promise<void> {
  const { sitePlanTo3dm } = await import("./planRhinoExport");
  const bytes = await sitePlanTo3dm(model, scale, style, exportOptions);
  downloadBytes(sitePlan3dmFilename(model, scale), bytes, "application/octet-stream");
}

export async function downloadSiteSvg(
  model: CityModel,
  scale: number,
  style?: LineStyles,
  exportOptions?: SitePlanExportOptions | null,
): Promise<void> {
  const { sitePlanSvg } = await import("./aiPlan");
  const text = await sitePlanSvg(model, scale, style, exportOptions);
  downloadBlob(svgFilename(model, "site", scale), new Blob([text], { type: "image/svg+xml" }));
}

export async function downloadFigureSvg(
  model: CityModel,
  scale: number,
  style?: LineStyles,
  heliodon?: HeliodonDiagramExportOptions | null,
  landmarkLabels?: readonly import("./landmarkLabels").LandmarkLabelSource[] | null,
): Promise<void> {
  const { figureGroundSvg } = await import("./aiPlan");
  const text = await figureGroundSvg(model, scale, style, heliodon, landmarkLabels);
  downloadBlob(svgFilename(model, "figure", scale), new Blob([text], { type: "image/svg+xml" }));
}

export async function downloadFigureAi(
  model: CityModel,
  scale: number,
  style?: LineStyles,
  heliodon?: HeliodonDiagramExportOptions | null,
): Promise<void> {
  const { figureGroundAi } = await import("./aiPlan");
  const bytes = await figureGroundAi(model, scale, style, heliodon);
  downloadBytes(aiFilename(model, "figure", scale), bytes, "application/pdf");
}

export async function downloadExplodedAxoAi(
  model: CityModel,
  scale: number,
  settings: ExplodedAxoSettings = defaultExplodedAxoSettings(model.sideM),
  satelliteNote?: string,
): Promise<void> {
  const { explodedAxoAi } = await import("./aiPlan");
  const bytes = await explodedAxoAi(model, scale, settings, satelliteNote);
  downloadBytes(aiFilename(model, "exploded", scale), bytes, "application/pdf");
}

export async function downloadViewAi(model: CityModel, shot: CameraShot, style: ViewStyle): Promise<void> {
  const { viewAi } = await import("./aiView");
  const bytes = await viewAi(model, shot, style);
  downloadBytes(aiFilename(model, "view"), bytes, "application/pdf");
}

export async function downloadSunStudyZip(
  model: CityModel,
  scale: number,
  style: LineStyles | undefined,
  optionsForHour: (hour: number) => SitePlanExportOptions,
  date: { year: number; month: number; day: number },
  onProgress?: (done: number, total: number) => void,
): Promise<string | null> {
  const [{ sitePlanAi }, study] = await Promise.all([import("./aiPlan"), import("./sunStudyExport")]);
  const site = study.sunStudySiteSlug(model.placeLabel, model.center);
  const result = await study.buildSunStudyZip(site, date, (hour) => sitePlanAi(model, scale, style, optionsForHour(hour)), onProgress);
  if (result.zip) downloadBytes(study.sunStudyZipName(site, date), result.zip, "application/zip");
  return study.sunStudyFailureText(result);
}

export async function downloadIsometricAi(
  model: CityModel,
  scale: number,
  options?: import("./isometricDrawingExport").IsometricExportOptions,
): Promise<void> {
  const { isometricAi } = await import("./aiPlan");
  const bytes = await isometricAi(model, scale, options);
  downloadBytes(aiFilename(model, "isometric", scale), bytes, "application/pdf");
}

export async function downloadIsometricSvg(
  model: CityModel,
  scale: number,
  options?: import("./isometricDrawingExport").IsometricExportOptions,
): Promise<void> {
  const { isometricSvg } = await import("./aiPlan");
  const text = await isometricSvg(model, scale, options);
  downloadBlob(svgFilename(model, "isometric", scale), new Blob([text], { type: "image/svg+xml" }));
}
