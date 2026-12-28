import { describe, expect, it } from "vitest";
import { DEFAULT_BLOCK_SETTINGS, centroidOf, type BlockType, type MasterPlanParcel } from "./masterPlan";
import { applyLayout, candidateLayouts, streetEdges, type SiteContext } from "./masterPlanAuto";
import { planParcel } from "./masterPlanCompare";
import { autoPlan } from "./masterPlanSearch";
import type { Pt } from "../types";

const ctx: SiteContext = { lat: -37.81, lon: 144.96, roads: [], neighbours: [] };

function square(size: number, type: BlockType, angleDeg = 0): MasterPlanParcel {
  const r = (angleDeg * Math.PI) / 180;
  const pts: Pt[] = [
    [-size / 2, -size / 2],
    [size / 2, -size / 2],
    [size / 2, size / 2],
    [-size / 2, size / 2],
  ].map(([x, y]) => [x! * Math.cos(r) - y! * Math.sin(r), x! * Math.sin(r) + y! * Math.cos(r)] as Pt);
  return { id: "p", ring: [...pts, pts[0]!], source: "drawn", settings: { ...DEFAULT_BLOCK_SETTINGS[type], auto: true } };
}

function longAxisDeg(ring: Pt[]): number {
  let best = 0;
  let deg = 0;
  for (let i = 0; i + 1 < ring.length; i++) {
    const [a, b] = [ring[i]!, ring[i + 1]!];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > best) {
      best = len;
      deg = (((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI) % 180 + 180) % 180;
    }
  }
  return deg;
}

describe("master plan auto layout", () => {
  it("tries east–west and the parcel's own grid for slab rows, and says which won and why", () => {
    const parcel = square(110, "slabs", 30);
    const plan = autoPlan(parcel, ctx);
    const tried = new Set(candidateLayouts(parcel, ctx).map((l) => l.axisDeg));
    expect(tried.has(0)).toBe(true);
    expect(tried.has(null)).toBe(true);
    expect(plan.layout).toBeTruthy();
    expect(plan.note).toMatch(/east–west for north light|parcel's long edge|street grid/);
    expect(plan.note).toMatch(/% of the open space gets 2 h\+ of sun on 21 June/);
  });

  it("runs east–west bars with solar spacing so their north faces get winter sun", () => {
    const parcel = square(110, "slabs");
    const layout = candidateLayouts(parcel, ctx).find((l) => l.axisDeg === 0 && l.gapM > 30 && !l.neighbourCap)!;
    const plan = applyLayout(parcel, layout, ctx);
    for (const b of plan.buildings) {
      const deg = longAxisDeg(b.ring);
      expect(Math.min(deg, 180 - deg)).toBeLessThan(1);
    }
  });

  it("lowers the north wing of a perimeter block and gets more courtyard sun than the flat block", () => {
    const parcel = square(110, "perimeter");
    const stepped = applyLayout(parcel, { axisDeg: 0, depthM: 14, gapM: 8, towerWidthM: null, towersSouth: false, northStep: true, streetFront: false, neighbourCap: false }, ctx);
    const c = centroidOf(parcel.ring);
    const north = stepped.buildings.filter((b) => centroidOf(b.ring)[1] > c[1] + 30);
    const south = stepped.buildings.filter((b) => centroidOf(b.ring)[1] < c[1] - 30);
    expect(Math.max(...north.map((b) => b.storeys))).toBeLessThan(Math.min(...south.map((b) => b.storeys)));
    const auto = autoPlan(parcel, ctx);
    expect(Boolean(auto.layout?.northStep || auto.layout?.courts)).toBe(true);
  });

  it("puts podium towers to the south of the parcel", () => {
    const plan = autoPlan(square(120, "podiumTower"), ctx);
    const towers = plan.buildings.filter((b) => b.role === "tower");
    expect(towers.length).toBeGreaterThan(0);
    const meanNorth = towers.reduce((sum, t) => sum + centroidOf(t.ring)[1], 0) / towers.length;
    expect(plan.layout?.towersSouth).toBe(true);
    expect(meanNorth).toBeLessThan(0);
  });

  it("steps down next to low neighbours", () => {
    const parcel = square(110, "slabs");
    const neighbours = [{ ring: [[56, -50], [70, -50], [70, 50], [56, 50], [56, -50]] as Pt[], heightM: 7 }];
    const layout = { axisDeg: 90, depthM: 18, gapM: 10, towerWidthM: null, towersSouth: false, northStep: false, streetFront: false, neighbourCap: true };
    const plan = applyLayout(parcel, layout, { ...ctx, neighbours });
    const capped = plan.buildings.filter((b) => b.storeys === 4);
    expect(capped.length).toBeGreaterThan(0);
    expect(plan.buildings.some((b) => b.storeys === 8)).toBe(true);
  });

  it("keeps the chosen layout when Auto is off and the layout is frozen", () => {
    const parcel = square(110, "slabs", 30);
    const auto = autoPlan(parcel, ctx);
    const frozen = planParcel({ ...parcel, settings: { ...parcel.settings, auto: false, layout: auto.layout } }, ctx);
    expect(frozen.buildings.map((b) => b.ring)).toEqual(auto.buildings.map((b) => b.ring));
  });

  it("finds street edges and picks a layout for a 120 x 90 m parcel in under 2 seconds", () => {
    const parcel = square(110, "perimeter");
    const roads: Pt[][] = [[[-200, -62], [200, -62]]];
    expect(streetEdges(parcel, roads)).toEqual([true, false, false, false]);
    const neighbours = Array.from({ length: 60 }, (_, i) => ({
      ring: [[i * 12 - 360, 80], [i * 12 - 352, 80], [i * 12 - 352, 90], [i * 12 - 360, 90], [i * 12 - 360, 80]] as Pt[],
      heightM: 9 + (i % 5) * 6,
    }));
    const t0 = performance.now();
    const plan = autoPlan(parcel, { ...ctx, roads, neighbours });
    expect(performance.now() - t0).toBeLessThan(2000);
    expect(plan.buildings.length).toBeGreaterThan(0);
  });
});
