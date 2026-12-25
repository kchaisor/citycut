import { describe, expect, it } from "vitest";
import {
  BLOCK_TYPES,
  DEFAULT_BLOCK_SETTINGS,
  generateParcelPlan,
  ringAreaM2,
  totalStats,
  type BlockType,
  type MasterPlanParcel,
} from "./masterPlan";
import type { Pt } from "../types";

function rectParcel(w: number, h: number, type: BlockType, angle = 0): MasterPlanParcel {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const pts: Pt[] = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ].map(([x, y]) => [x! * c - y! * s + 100, x! * s + y! * c - 50] as Pt);
  return { id: "p1", ring: [...pts, pts[0]!], source: "drawn", settings: { ...DEFAULT_BLOCK_SETTINGS[type] } };
}

function insideParcel(parcel: MasterPlanParcel, p: Pt): boolean {
  const ring = parcel.ring.slice(0, -1);
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

describe("generateParcelPlan", () => {
  it.each(BLOCK_TYPES)("fills a 120 x 90 m parcel with %s inside the parcel", (type) => {
    const parcel = rectParcel(120, 90, type, 0.4);
    const plan = generateParcelPlan(parcel);
    expect(plan.warning).toBeNull();
    expect(plan.buildings.length).toBeGreaterThan(0);
    for (const b of plan.buildings) {
      for (const p of b.ring) expect(insideParcel(parcel, p)).toBe(true);
    }
    expect(plan.stats.coverage).toBeGreaterThan(0);
    expect(plan.stats.coverage).toBeLessThan(1);
  });

  it("doubles floor area when storeys go from 4 to 8", () => {
    for (const type of ["townhouses", "perimeter", "slabs"] as BlockType[]) {
      const parcel = rectParcel(120, 90, type);
      const four = generateParcelPlan({ ...parcel, settings: { ...parcel.settings, storeys: 4 } });
      const eight = generateParcelPlan({ ...parcel, settings: { ...parcel.settings, storeys: 8 } });
      expect(eight.stats.gfaM2).toBeCloseTo(four.stats.gfaM2 * 2, 3);
      expect(eight.buildings[0]!.heightM).toBe(24);
    }
  });

  it("warns and draws nothing when a parcel is too thin for a perimeter block", () => {
    const plan = generateParcelPlan(rectParcel(200, 30, "perimeter"));
    expect(plan.warning).toBe("Too narrow for a perimeter block.");
    expect(plan.buildings).toHaveLength(0);
  });

  it("refuses a parcel whose edges cross", () => {
    const parcel = rectParcel(120, 90, "slabs");
    const [a, b, c, d] = parcel.ring;
    const plan = generateParcelPlan({ ...parcel, ring: [a!, c!, b!, d!, a!] });
    expect(plan.warning).toMatch(/edges cross/);
    expect(plan.buildings).toHaveLength(0);
  });

  it("leaves a green courtyard in a perimeter block", () => {
    const plan = generateParcelPlan(rectParcel(120, 90, "perimeter"));
    const courtArea = plan.green.reduce((sum, g) => sum + ringAreaM2(g.ring), 0);
    expect(courtArea).toBeGreaterThan(1000);
    expect(plan.buildings.length).toBeGreaterThan(3);
  });

  it("puts towers on a podium", () => {
    const plan = generateParcelPlan(rectParcel(120, 90, "podiumTower"));
    expect(plan.buildings.filter((b) => b.role === "podium")).toHaveLength(1);
    expect(plan.buildings.filter((b) => b.role === "tower").length).toBeGreaterThan(0);
    expect(plan.buildings.find((b) => b.role === "tower")!.heightM).toBe(60);
  });

  it("totals stats across parcels", () => {
    const a = generateParcelPlan(rectParcel(120, 90, "slabs"));
    const b = generateParcelPlan(rectParcel(60, 60, "townhouses"));
    const total = totalStats([a, b]);
    expect(total.gfaM2).toBeCloseTo(a.stats.gfaM2 + b.stats.gfaM2, 6);
    expect(total.parcelAreaM2).toBeCloseTo(120 * 90 + 60 * 60, 3);
  });
});
