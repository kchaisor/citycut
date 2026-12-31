import { describe, expect, it } from "vitest";
import { DEFAULT_BLOCK_SETTINGS, type EditedBlock, type MasterPlanParcel } from "./masterPlan";
import { blockFrame, deleteBlock, editedPlan, inSetback, moveBlock, resizeBlock, setBlockSize, setBlockStoreys } from "./masterPlanEdit";
import { previewShape } from "./masterPlanEditHandles";
import { parseMasterPlanStore, parcelsInCut, planParcels, proposedFeatures, storedParcelFromLocal, upsertStoredParcel, emptyMasterPlanStore } from "./masterPlanStore";
import type { Pt } from "../types";

const rect = (x: number, y: number, w: number, d: number): Pt[] => [[x, y], [x + w, y], [x + w, y + d], [x, y + d], [x, y]];
const parcelRing = rect(-50, -50, 100, 100);
const parcel: MasterPlanParcel = { id: "p", ring: parcelRing, source: "drawn", settings: { ...DEFAULT_BLOCK_SETTINGS.slabs } };
const blocks: EditedBlock[] = [
  { ring: rect(-30, -10, 40, 12), storeys: 6, role: "building" },
  { ring: rect(-30, 20, 40, 12), storeys: 6, role: "building" },
];

describe("editing single blocks", () => {
  it("moves a block but never out of its parcel", () => {
    const moved = moveBlock(blocks, 0, 5, 3, parcelRing);
    expect(blockFrame(moved[0]!.ring).centre[0]).toBeCloseTo(-5);
    const far = moveBlock(blocks, 0, 500, 0, parcelRing);
    const f = blockFrame(far[0]!.ring);
    expect(f.t1).toBeLessThanOrEqual(50.01);
    expect(f.t1).toBeGreaterThan(49);
  });

  it("resizes one side, keeps a minimum size, and stays inside", () => {
    const longer = resizeBlock(blocks, 0, "len+", 10, parcelRing);
    const f = blockFrame(longer[0]!.ring);
    expect(f.t1 - f.t0).toBeCloseTo(50);
    const tiny = resizeBlock(blocks, 0, "wid-", -50, parcelRing);
    const g = blockFrame(tiny[0]!.ring);
    expect(g.w1 - g.w0).toBeCloseTo(4);
    const sized = setBlockSize(blocks, 0, 30, 15, parcelRing);
    const h = blockFrame(sized[0]!.ring);
    expect(h.t1 - h.t0).toBeCloseTo(30);
    expect(h.w1 - h.w0).toBeCloseTo(15);
  });

  it("changes storeys, deletes, and updates floor area", () => {
    const before = editedPlan(parcel, blocks).stats.gfaM2;
    const taller = editedPlan(parcel, setBlockStoreys(blocks, 0, 9));
    expect(taller.stats.gfaM2).toBeCloseTo(before + 40 * 12 * 3);
    const one = editedPlan(parcel, deleteBlock(blocks, 1));
    expect(one.buildings).toHaveLength(1);
    expect(one.stats.gfaM2).toBeCloseTo(before / 2);
    expect(setBlockStoreys(blocks, 0, 0)[0]!.storeys).toBe(1);
  });

  it("flags a block pushed into the setback", () => {
    expect(inSetback(parcel, blocks[0]!)).toBe(false);
    expect(inSetback(parcel, { ...blocks[0]!, ring: rect(-50, -10, 20, 12) })).toBe(true);
  });

  it("saves edits with the parcel, reloads them, and plans from them", () => {
    const origin = { lat: -37.81, lon: 144.96 };
    const edited = { ...parcel, blocks: setBlockStoreys(blocks, 0, 9) };
    const raw = JSON.stringify(upsertStoredParcel(emptyMasterPlanStore(), storedParcelFromLocal(edited, origin)));
    const [back] = parcelsInCut(parseMasterPlanStore(raw), origin, 400);
    expect(back!.blocks).toHaveLength(2);
    expect(back!.blocks![0]!.storeys).toBe(9);
    const [plan] = planParcels([back!]);
    expect(plan!.buildings.map((b) => b.storeys)).toEqual([9, 6]);
    const feats = proposedFeatures([plan!]);
    expect(feats.buildings[1]!.proposed).toEqual({ parcelId: "p", role: "building", index: 1 });
  });

  it("previews a drag the same way the edit applies it", () => {
    const shape = { ring: blocks[0]!.ring, heightM: 18, baseM: 0, storeyHeightM: 3 };
    expect(previewShape(shape, { kind: "storeys", storeys: 8 }).heightM).toBe(24);
    const view = previewShape(shape, { kind: "resize", side: "len+", delta: 10 });
    const f = blockFrame(view.ring);
    expect(f.t1 - f.t0).toBeCloseTo(50);
  });
});
