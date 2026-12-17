import { getColour } from "./colours";

export const HEIGHT_BANDS = [
  { max: 10, label: "<10", keyLabel: "0 m", token: "--height-band-1" },
  { max: 25, label: "10–25", keyLabel: "10", token: "--height-band-2" },
  { max: 50, label: "25–50", keyLabel: "25", token: "--height-band-3" },
  { max: 100, label: "50–100", keyLabel: "50", token: "--height-band-4" },
  { max: 200, label: "100–200", keyLabel: "100", token: "--height-band-5" },
  { max: Infinity, label: "200+", keyLabel: "200+", token: "--height-band-6" },
] as const;

export const HEIGHT_BAND_LAYER_PREFIX = "Buildings::Height ";

export function heightBandIndex(heightM: number): number {
  const index = HEIGHT_BANDS.findIndex((band) => heightM < band.max);
  return index < 0 ? HEIGHT_BANDS.length - 1 : index;
}

export function heightBandLayerName(index: number): string {
  return `${HEIGHT_BAND_LAYER_PREFIX}${HEIGHT_BANDS[index].label}`;
}

export function heightBandFromLayerName(name: string): number | undefined {
  if (!name.startsWith(HEIGHT_BAND_LAYER_PREFIX)) return undefined;
  const label = name.slice(HEIGHT_BAND_LAYER_PREFIX.length);
  const index = HEIGHT_BANDS.findIndex((band) => band.label === label);
  return index < 0 ? undefined : index;
}

export function heightBandColour(index: number): string {
  return getColour(HEIGHT_BANDS[index].token);
}
