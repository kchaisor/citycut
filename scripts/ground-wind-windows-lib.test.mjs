import { describe, expect, it } from "vitest";
import { groundWindMasks, groundWindWindows } from "./ground-wind-windows-lib.mjs";

const GROUND = [182, 182, 182];
const TRAIL = [30, 64, 175];
const SKY = [24, 24, 24];

function frame(width, height, paint) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = paint(x, y);
      const p = (y * width + x) * 4;
      rgba[p] = r;
      rgba[p + 1] = g;
      rgba[p + 2] = b;
      rgba[p + 3] = 255;
    }
  }
  return rgba;
}

function audit(width, height, { gap = () => false, sky = () => false }, scale = 1, opts = {}) {
  const bare = frame(width, height, (x, y) => (sky(x, y) ? SKY : GROUND));
  const on = frame(width, height, (x, y) => (sky(x, y) ? SKY : !gap(x, y) && y % 12 === 0 ? TRAIL : GROUND));
  return groundWindWindows(groundWindMasks({ bare, on }, width, height), width, height, scale, opts);
}

describe("groundWindWindows", () => {
  it("passes an evenly trailed frame", () => {
    const result = audit(1440, 900, {});
    expect(result.windows.length).toBeGreaterThan(50);
    expect(result.ok).toBe(true);
  });

  it("fails when the right strip has no drawn trails", () => {
    const result = audit(1440, 900, { gap: (x) => x >= 1158 });
    expect(result.ok).toBe(false);
    expect(result.worst.x0).toBeGreaterThanOrEqual(1100);
    expect(result.worst.ratio).toBeLessThan(0.35);
  });

  it("ignores windows that are mostly dark background", () => {
    const result = audit(1440, 900, { sky: (x, y) => x < 400 && y < 400 });
    expect(result.windows.some((w) => w.x0 === 0 && w.y0 === 0)).toBe(false);
    expect(result.ok).toBe(true);
  });

  it("does not count blocked pixels as ground", () => {
    const width = 1440;
    const bare = frame(width, 10, () => GROUND);
    const blocked = Uint8Array.from({ length: width * 10 }, (_, i) => (i % width >= 1200 ? 1 : 0));
    const masks = groundWindMasks({ bare, on: bare }, width, 10, { blocked });
    expect(masks.ground[500]).toBe(1);
    expect(masks.ground[1300]).toBe(0);
  });

  it("skips windows above minYCssPx and left of minXCssPx", () => {
    const result = audit(1440, 900, { gap: (x, y) => y < 300 || x < 400 }, 1, { minYCssPx: 300, minXCssPx: 400 });
    expect(result.windows.every((w) => w.y0 >= 300 && w.x0 >= 400)).toBe(true);
    expect(result.ok).toBe(true);
  });

  it("reports window origins in CSS pixels when the frame is scaled", () => {
    const result = audit(720, 450, { gap: (x) => x >= 579 }, 0.5);
    expect(result.ok).toBe(false);
    expect(result.worst.x0).toBeGreaterThanOrEqual(1100);
  });
});
