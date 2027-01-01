import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { scanRoofsEnabled, scanRoofsHalfSide, scanRoofsOffset, squarePlanes, type ScanRoofsManifest } from "./scanRoofs";

const manifest: ScanRoofsManifest = {
  origin: [144.944, -37.8],
  extent: [-510, 510, -489, 489.5],
  buildings: 10,
  fitted: 9,
  tiles: ["a.glb"],
};

describe("scan roofs trial", () => {
  it("turns on only for detail=roofs", () => {
    expect(scanRoofsEnabled("?detail=roofs")).toBe(true);
    expect(scanRoofsEnabled("?detail=photo")).toBe(false);
    expect(scanRoofsEnabled("")).toBe(false);
  });

  it("uses the inscribed square", () => {
    expect(scanRoofsHalfSide(manifest)).toBe(489);
  });

  it("places the tile east and south of a centre to its north-west", () => {
    const offset = scanRoofsOffset(manifest, { lon: 144.943, lat: -37.799 });
    expect(offset.x).toBeGreaterThan(80);
    expect(offset.y).toBeGreaterThan(100);
  });

  it("keeps points inside with inward planes and clips them with outward ones", () => {
    const offset = new THREE.Vector2(10, -20);
    const inside = new THREE.Vector3(15, 0, -25);
    const outside = new THREE.Vector3(200, 0, 0);
    const keep = squarePlanes(offset, 100, "in");
    expect(keep.every((plane) => plane.distanceToPoint(inside) >= 0)).toBe(true);
    expect(keep.some((plane) => plane.distanceToPoint(outside) < 0)).toBe(true);
    const cut = squarePlanes(offset, 100, "out");
    expect(cut.every((plane) => plane.distanceToPoint(inside) < 0)).toBe(true);
    expect(cut.every((plane) => plane.distanceToPoint(outside) < 0)).toBe(false);
  });
});
