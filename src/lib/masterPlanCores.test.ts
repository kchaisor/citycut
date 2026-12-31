import { describe, expect, it } from "vitest";
import { CORE_RULES, placeCores, stairRule, type WingPart } from "./masterPlanCores";

const topFloor = (parts: WingPart[]) => (Math.max(...parts.map((p) => p.storeys)) - 1) * 3;

function floorsMissingStairs(parts: WingPart[], endHomeM: number): number[] {
  const cores = placeCores(parts, topFloor(parts), endHomeM);
  const rule = stairRule(Math.max(...parts.map((p) => p.storeys)), topFloor(parts));
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((sum, p) => sum + p.lengthM, 0));
  const reach = rule.doorM + endHomeM + CORE_RULES.stairCore.lengthM / 2 + 1e-6;
  const missing: number[] = [];
  for (let level = 2; level <= Math.max(...parts.map((p) => p.storeys)); level++) {
    for (let i = 0; i < parts.length; i++) {
      if (parts[i]!.storeys < level) continue;
      let j = i;
      while (j + 1 < parts.length && parts[j + 1]!.storeys >= level) j++;
      const at = cores.flatMap((c, k) => (k >= i && k <= j ? c.map((m) => starts[k]! + m) : [])).sort((a, b) => a - b);
      const ends = at.length >= rule.perFloor && at[0]! - starts[i]! <= reach && starts[j]! + parts[j]!.lengthM - at.at(-1)! <= reach;
      if (!ends || at.some((m, k) => k > 0 && m - at[k - 1]! > rule.apartM + 1e-6)) missing.push(level);
      i = j;
    }
  }
  return missing;
}

describe("stair and lift core placing", () => {
  it("uses the longer sprinklered distances only from 4 storeys up to 25 m", () => {
    expect(stairRule(3, 6)).toEqual({ doorM: 6, apartM: 45, perFloor: 1 });
    expect(stairRule(4, 9)).toEqual({ doorM: 12, apartM: 60, perFloor: 1 });
    expect(stairRule(9, 24)).toEqual({ doorM: 12, apartM: 60, perFloor: 1 });
    expect(stairRule(10, 27)).toEqual({ doorM: 6, apartM: 45, perFloor: 2 });
  });

  it("puts one core in the middle of a short block and none in a single storey", () => {
    expect(placeCores([{ lengthM: 29, storeys: 6 }], 15)).toEqual([[14.5]]);
    expect(placeCores([{ lengthM: 30, storeys: 1 }], 0)).toEqual([[]]);
  });

  it("reaches every floor of single and stepped wings", () => {
    const wings: WingPart[][] = [];
    for (const lengthM of [12, 25, 38, 47, 60, 92, 118, 150]) for (const storeys of [3, 6, 9, 10, 20]) wings.push([{ lengthM, storeys }]);
    wings.push([4, 10, 4, 12, 6, 12].map((storeys) => ({ lengthM: 20, storeys })));
    wings.push([4, 6, 8, 8, 6, 4].map((storeys) => ({ lengthM: 18, storeys })));
    wings.push([12, 3, 3, 3, 12].map((storeys) => ({ lengthM: 24, storeys })));
    for (const wing of wings) for (const endHomeM of [0, 5]) expect({ wing, missing: floorsMissingStairs(wing, endHomeM) }).toEqual({ wing, missing: [] });
  });
});
