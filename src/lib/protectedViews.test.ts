import { describe, expect, it } from "vitest";
import type { BuildingFeat, Pt } from "../types";
import { computeProtectedView, viewConeRing, viewSiteLimit } from "./protectedViews";

const box = (id: number, cx: number, cy: number, half: number, height: number): BuildingFeat =>
  ({
    id,
    ring: [
      [cx - half, cy - half],
      [cx + half, cy - half],
      [cx + half, cy + half],
      [cx - half, cy + half],
      [cx - half, cy - half],
    ] as Pt[],
    height,
  }) as BuildingFeat;

const landmark = box(1, 0, 200, 10, 40);
const front = box(2, 0, 100, 5, 30);
const behind = box(3, 0, 400, 10, 90);
const aside = box(4, 150, 100, 5, 200);
const model = { buildings: [landmark, front, behind, aside], terrain: null, sideM: 1000 };
const viewer: Pt = [0, 0];

describe("protected views", () => {
  it("measures buildings in front and behind against the sight planes", () => {
    const view = computeProtectedView(model, viewer, landmark, "whole");
    if (view.status !== "ready") throw new Error(view.status);
    expect(view.nearM).toBeCloseTo(Math.hypot(10, 190));
    const near = view.nearM;
    const byId = new Map(view.breaks.map((b) => [b.buildingId, b]));
    expect(byId.has(4)).toBe(false);
    expect(byId.get(2)?.part).toBe("front");
    expect(byId.get(2)!.overM).toBeCloseTo(30 - 1.6 * (1 - Math.hypot(5, 105) / near), 1);
    expect(byId.get(3)?.part).toBe("behind");
    expect(byId.get(3)!.overM).toBeCloseTo(90 - (1.6 + (38.4 * 390) / near), 1);
  });

  it("never counts more breaks for a looser level", () => {
    const counts = (["whole", "half", "skyline"] as const).map((level) => {
      const view = computeProtectedView(model, viewer, landmark, level);
      return view.status === "ready" ? view.breaks.length : -1;
    });
    expect(counts[0]).toBeGreaterThanOrEqual(counts[1]!);
    expect(counts[1]).toBeGreaterThanOrEqual(counts[2]!);
    expect(counts[2]).toBe(2);
  });

  it("gives a lower max height to a site closer to the viewer", () => {
    const view = computeProtectedView(model, viewer, landmark, "half");
    if (view.status !== "ready") throw new Error(view.status);
    const near = viewSiteLimit(model, view, box(5, 0, 40, 3, 10));
    const far = viewSiteLimit(model, view, box(6, 0, 150, 3, 10));
    if (near.status !== "ready" || far.status !== "ready") throw new Error("outside");
    expect(near.maxM).toBeLessThan(far.maxM);
    expect(viewSiteLimit(model, view, aside).status).toBe("outside");
    expect(viewConeRing(view, 500)).toHaveLength(3);
  });

  it("refuses a landmark without a height", () => {
    expect(computeProtectedView(model, viewer, box(9, 0, 200, 10, 0), "whole").status).toBe("no-height");
  });
});
