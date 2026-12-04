import type { CityModel } from "../types";

export type CutExtent = { minE: number; minN: number; maxE: number; maxN: number };

export function cutExtent(model: Pick<CityModel, "sideM" | "widthM" | "heightM">): CutExtent {
  const w = model.widthM ?? model.sideM;
  const h = model.heightM ?? model.sideM;
  return { minE: -w / 2, minN: -h / 2, maxE: w / 2, maxN: h / 2 };
}
