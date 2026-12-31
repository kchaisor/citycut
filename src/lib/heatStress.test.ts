import { describe, expect, it } from "vitest";
import type { BuildingFeat, CityModel, Ring, TreeFeat } from "../types";
import { daylightSavingHours, heatDayLabel, heatWeatherAt, parseHeatStation, type HeatDay, type HeatWeather } from "./heatDays";
import {
  createHeatGroundJob,
  heatBandIndex,
  heatGridStep,
  heatRampPosition,
  heatSpotAt,
  meanRadiantTemperatureC,
  measureHeat,
  skyViewFactor,
  utciC,
  type HeatGround,
} from "./heatStress";
import { openSpaceScene } from "./openSpace";

function box(id: number, x0: number, y0: number, x1: number, y1: number, height = 20): BuildingFeat {
  const ring: Ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  return { id, ring, holes: [], height, use: "commercial", source: "none" };
}

function flat(value: number): number[] {
  return new Array<number>(24).fill(value);
}

const DAY: HeatDay = {
  month: 1,
  day: 20,
  maxC: 38,
  t: Array.from({ length: 24 }, (_, i) => 20 + i),
  rh: flat(20),
  ir: flat(380),
  ghi: flat(800),
  dni: flat(750),
  dhi: flat(100),
  dir: flat(350),
  ms: flat(3),
};

const HOT: HeatWeather = { airC: 38, rh: 20, skyIrWm2: 380, ghiWm2: 800, dniWm2: 750, dhiWm2: 100, windDirDeg: 350, windMs: 3 };

function ground(job: ReturnType<typeof createHeatGroundJob>): HeatGround {
  while (!job.step(Infinity));
  return job.result()!;
}

describe("UTCI", () => {
  it("matches the library hand-check: 38 °C, 20% humidity, 3 m/s, radiant equal to air", () => {
    expect(utciC(38, 38, 3, 20)).toBeCloseTo(37.2, 1);
  });

  it("bands on the Bröde et al. edges", () => {
    expect(heatBandIndex(25.9)).toBe(0);
    expect(heatBandIndex(26)).toBe(1);
    expect(heatBandIndex(32)).toBe(2);
    expect(heatBandIndex(38)).toBe(3);
    expect(heatBandIndex(46)).toBe(4);
  });

  it("keeps calm air inside UTCI's valid wind range", () => {
    expect(Number.isFinite(utciC(38, 60, 0, 20))).toBe(true);
  });
});

describe("radiant temperature", () => {
  it("is far higher in full sun than in building shade", () => {
    const sun = meanRadiantTemperatureC(HOT, 45, 1, 1);
    const shade = meanRadiantTemperatureC(HOT, 45, 1, 0);
    expect(sun - shade).toBeGreaterThan(20);
    expect(utciC(38, sun, 3, 20) - utciC(38, shade, 3, 20)).toBeGreaterThan(5);
  });

  it("lets some sun through a tree crown", () => {
    const sun = meanRadiantTemperatureC(HOT, 45, 1, 1);
    const tree = meanRadiantTemperatureC(HOT, 45, 0.3, 0.15);
    const shade = meanRadiantTemperatureC(HOT, 45, 0.3, 0);
    expect(tree).toBeLessThan(sun);
    expect(tree).toBeGreaterThan(shade);
  });
});

describe("sky view", () => {
  it("is the whole sky with nothing around", () => {
    expect(skyViewFactor(openSpaceScene([]), [0, 0])).toBeCloseTo(1, 6);
  });

  it("drops in a narrow laneway between tall walls", () => {
    const scene = openSpaceScene([box(1, -200, 3, 200, 60, 40), box(2, -200, -60, 200, -3, 40)]);
    expect(skyViewFactor(scene, [0, 0])).toBeLessThan(0.5);
  });
});

describe("measureHeat", () => {
  const tree: TreeFeat = { id: 1, at: [0, -40], height_m: 10, crown_diameter_m: 8, trunk_diameter_m: 0.4, sizeSource: "default" } as TreeFeat;
  const model = {
    buildings: [box(1, -10, 10, 10, 30, 30)],
    trees: [tree],
    sideM: 100,
    center: { lon: 144.9631, lat: -37.8136 },
  } as unknown as CityModel;

  it("eases the grid on big cuts", () => {
    expect(heatGridStep({ sideM: 500 })).toBe(2);
    expect(heatGridStep({ sideM: 1000 })).toBeGreaterThan(2);
  });

  it("colours open ground only, with shares adding up and shade reading cooler", () => {
    const g = ground(createHeatGroundJob(model));
    const result = measureHeat(model, g, DAY, 13, HOT, null);
    expect(result.points.length).toBeGreaterThan(0);
    expect(result.bands.reduce((sum, b) => sum + b.share, 0)).toBeCloseTo(1, 6);
    const south = heatSpotAt(result, [0, 7])!;
    const open = heatSpotAt(result, [40, -40])!;
    expect(south.shade).toBe(1);
    expect(open.shade).toBe(0);
    expect(south.utciC).toBeLessThan(open.utciC - 3);
    expect(heatSpotAt(result, [0, 20])).toBeNull();
    expect(result.canopyShare).toBeGreaterThan(0);
  });
});

describe("heat days", () => {
  it("shifts summer clock time back an hour to the file's standard time", () => {
    expect(daylightSavingHours(DAY, 15, 10)).toBe(1);
    const w = heatWeatherAt(DAY, 15, 10)!;
    expect(w.airC).toBeCloseTo(33.5, 6);
  });

  it("labels the day and rejects a file for another station", () => {
    expect(heatDayLabel(DAY)).toBe("20 Jan");
    const station = { version: 1, id: "948680", name: "x", sourceZip: "x", tzHours: 10, hot: DAY, summer: DAY, summerMedianMaxC: 25 };
    expect(parseHeatStation(station, "948680")).not.toBeNull();
    expect(parseHeatStation(station, "000000")).toBeNull();
  });
});

describe("heat ramp", () => {
  it("places sun and shade on a hot afternoon apart inside one band", () => {
    const shade = heatRampPosition(38.5);
    const sun = heatRampPosition(44);
    expect(shade.band).toBe(2);
    expect(sun.band).toBe(3);
    expect(heatRampPosition(10)).toEqual({ band: 0, t: 0 });
    expect(heatRampPosition(60)).toEqual({ band: 4, t: 0 });
  });
});
