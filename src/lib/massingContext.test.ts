import { describe, expect, it } from "vitest";
import {
  MASSING_CONTEXT_STORAGE_PREFIX,
  massingContextActive,
  readMassingContext,
  withoutMapContext,
  writeMassingContext,
} from "./massingContext";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("massing context switch", () => {
  it("is remembered per cut", () => {
    const storage = memoryStorage();
    writeMassingContext(storage, "-33.86000,151.20000", true);
    expect(readMassingContext(storage, "-33.86000,151.20000")).toBe(true);
    expect(readMassingContext(storage, "-37.98000,145.21000")).toBe(false);
    writeMassingContext(storage, "-33.86000,151.20000", false);
    expect(storage.data.has(`${MASSING_CONTEXT_STORAGE_PREFIX}-33.86000,151.20000`)).toBe(false);
  });

  it("reads off when storage is missing or throws", () => {
    expect(readMassingContext(undefined, "a")).toBe(false);
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => undefined,
    };
    expect(readMassingContext(broken, "a")).toBe(false);
    expect(() => writeMassingContext(broken, "a", true)).not.toThrow();
  });

  it("only applies with at least one imported file", () => {
    expect(massingContextActive(true, 0)).toBe(false);
    expect(massingContextActive(true, 1)).toBe(true);
    expect(massingContextActive(false, 3)).toBe(false);
  });

  it("removes every map layer from the whole cut and draws no ground", () => {
    const model = {
      buildings: [{ id: 1 }, { id: 2 }],
      trees: [{ id: 7 }],
      roads: [{ id: 3 }],
      areas: [{ id: 4 }],
      tramLines: [[[0, 0], [1, 1]]],
      carParks: [{ id: 5 }],
      blocks: [{ id: 6 }],
      contours: true,
      contourLayer: { lines: [] },
      siteBoundaryLines: [[[0, 0], [1, 0]]],
      nsw: { water: [] },
      roadKm: 12,
      terrain: { min: 20, max: 45 },
    };
    const out = withoutMapContext(model as never, true) as unknown as Record<string, unknown>;
    for (const key of ["buildings", "trees", "roads", "areas", "tramLines", "carParks", "blocks", "siteBoundaryLines"]) {
      expect(out[key]).toEqual([]);
    }
    expect(out.contours).toBe(false);
    expect(out.contourLayer).toBeNull();
    expect(out.nsw).toBeNull();
    expect(out.roadKm).toBe(0);
    expect(out.groundless).toBe(true);
    expect(out.terrain).toBe(model.terrain);
    expect(withoutMapContext(model as never, false)).toBe(model);
  });
});
