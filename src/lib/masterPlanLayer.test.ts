import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { MasterPlanLayer } from "./masterPlanLayer";
import type { Pt } from "../types";

describe("parcel hover while picking", () => {
  it("lights the lot under the mouse and clears it again", () => {
    const layer = new MasterPlanLayer({ terrain: undefined, sideM: 400 });
    const lot: Pt[] = [[0, 0], [20, 0], [20, 30], [0, 30], [0, 0]];
    layer.update([], null, [], lot);
    expect(layer.root.children.some((c) => c instanceof THREE.Mesh)).toBe(true);
    layer.update([], null, [], null);
    expect(layer.root.children).toHaveLength(0);
  });
});
