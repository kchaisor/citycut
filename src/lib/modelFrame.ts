import type { CityModel } from "../types";
import type { AxisRect } from "./clip";
import {
  DEFAULT_SITE_FRAME_SHAPE,
  frameGroundSize,
  frameHalfExtents,
  makeSiteFrame,
  type FrameGroundSize,
  type SiteFrame,
} from "./siteFrame";

export function modelFrameSize(model: Pick<CityModel, "sideM" | "widthM" | "heightM">): FrameGroundSize {
  return {
    widthM: model.widthM ?? model.sideM,
    heightM: model.heightM ?? model.sideM,
  };
}

export function cutFrameSize(widthM: number, heightM: number, sideM: number): FrameGroundSize {
  return frameGroundSize(sideM, widthM, heightM);
}

export function siteFrameFromModel(
  model: Pick<CityModel, "sideM" | "widthM" | "heightM" | "frameShape">,
): SiteFrame {
  return makeSiteFrame(model.sideM, model.frameShape ?? DEFAULT_SITE_FRAME_SHAPE, modelFrameSize(model));
}

export function modelFrameBounds(
  model: Pick<CityModel, "sideM" | "widthM" | "heightM" | "frameShape">,
): AxisRect {
  const frame = siteFrameFromModel(model);
  const { halfW, halfH } = frameHalfExtents(frame.sideM, frame.shape, frame);
  return { minE: -halfW, maxE: halfW, minN: -halfH, maxN: halfH };
}
