import { describe, expect, it } from "vitest";
import { parseEpwHeatRows, parseEpwTimeZone, pickHeatDays } from "./heat-days-lib.mjs";

function epw(maxByDay) {
  const lines = ["LOCATION,Test,VIC,AUS,TMYx,948680,-37.8,144.97,10.0,31.2"];
  for (const [month, day, max] of maxByDay) {
    for (let hour = 1; hour <= 24; hour++) {
      const t = max - Math.abs(hour - 15);
      lines.push(`2010,${month},${day},${hour},0,x,${t},5,30,101000,0,0,380,800,700,100,0,0,0,0,180,3.0`);
    }
  }
  return lines.join("\n");
}

describe("pickHeatDays", () => {
  it("takes the hottest summer day and the day closest to the summer median", () => {
    const days = [];
    for (let d = 1; d <= 31; d++) days.push([1, d, 20 + (d % 10)]);
    days.push([2, 3, 41]);
    days.push([7, 1, 45]);
    const text = epw(days);
    expect(parseEpwTimeZone(text)).toBe(10);
    const picked = pickHeatDays(parseEpwHeatRows(text));
    expect(picked.hot).toMatchObject({ month: 2, day: 3, maxC: 41 });
    expect(picked.hot.t).toHaveLength(24);
    expect(picked.summer.maxC).toBe(picked.summerMedianMaxC);
  });

  it("refuses a file with too few complete summer days", () => {
    expect(pickHeatDays(parseEpwHeatRows(epw([[1, 1, 30]])))).toBeNull();
  });
});
