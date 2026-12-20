// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { TerrainInspectHud, TreeInspectHud } from "./SceneInspectHud";
import { attachSceneInspectPick, type SceneSelection } from "../lib/sceneInspectPick";
import { SHIFT_PICK_CLASS, attachShiftPickPass } from "../lib/shiftPickPass";
import type { CityModel, TreeFeat } from "../types";

const A = 11;
const B = 22;
const BUILDING_B = { clientX: 150, clientY: 100 };
const TREE_1 = { clientX: 105, clientY: 100 };
const TREE_2 = { clientX: 100, clientY: 67 };
const GROUND = { clientX: 150, clientY: 164 };
const SKY = { clientX: 150, clientY: 60 };

const trees = [
  { id: 1, at: [0, -0.5], height_m: 8, crown_diameter_m: 4, trunk_diameter_m: 0.3, sizeSource: "osm" },
  { id: 2, at: [0, 3], height_m: 8, crown_diameter_m: 4, trunk_diameter_m: 0.3, sizeSource: "osm" },
] as TreeFeat[];
const model = { sideM: 400, terrain: null } as unknown as CityModel;

function box(size: number, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshBasicMaterial());
  mesh.position.set(x, y, z);
  return mesh;
}

function press(target: Element, at: { clientX: number; clientY: number }, shiftKey = false) {
  for (const type of ["pointerdown", "pointerup"]) {
    target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, shiftKey, ...at }));
  }
}

function setup(card: "tree" | "terrain" = "tree") {
  const canvas = document.createElement("canvas");
  document.body.appendChild(canvas);
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 }) as DOMRect;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 10);
  camera.updateMatrixWorld(true);
  const root = new THREE.Group();
  const buildingA = box(2, -2.3, 0, 0);
  buildingA.userData.buildingId = A;
  const buildingB = box(2, 2.3, 0, 0);
  buildingB.userData.buildingId = B;
  const treeGroup = new THREE.Group();
  treeGroup.name = "Trees";
  treeGroup.add(box(1, 0, 0, 0), box(1, 0, 2, -3));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 5), new THREE.MeshBasicMaterial());
  ground.name = "Terrain";
  ground.position.set(0, -4.5, -5);
  root.add(buildingA, buildingB, treeGroup, ground);
  root.updateMatrixWorld(true);

  const onPick = vi.fn<(selection: SceneSelection) => void>();
  const onClear = vi.fn();
  const onClose = vi.fn();
  const detachPick = attachSceneInspectPick(canvas, camera, root, { trees, sideM: 400 }, { onPick, onClear });
  const detachPass = attachShiftPickPass();
  const placement = { left: 100, top: 40 };
  render(
    card === "tree" ? (
      <TreeInspectHud tree={trees[0]} model={model} screen={placement} onClose={onClose} />
    ) : (
      <TerrainInspectHud east={0} north={0} sideM={400} center={{ lat: -37.8, lon: 144.9 }} screen={placement} onClose={onClose} />
    ),
  );
  const hud = screen.getByRole("dialog");
  document.elementsFromPoint = (x: number, y: number) =>
    x >= 100 && y >= 40 ? [hud, canvas, document.body] : [canvas, document.body];
  return {
    canvas,
    hud,
    onPick,
    onClear,
    onClose,
    detach: () => {
      detachPick();
      detachPass();
    },
  };
}

let detach: (() => void) | null = null;

afterEach(() => {
  detach?.();
  detach = null;
  cleanup();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
  document.documentElement.classList.remove(SHIFT_PICK_CLASS);
});

describe("after selecting a tree, the 3D view behaves as it does after selecting a building", () => {
  it("picks another building, another tree and the ground when clicked on the canvas", () => {
    const ctx = setup();
    detach = ctx.detach;
    press(ctx.canvas, { clientX: 50, clientY: 100 });
    expect(ctx.onPick).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "building", buildingId: A }));
    press(ctx.canvas, TREE_2);
    expect(ctx.onPick).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "tree", treeId: 2 }));
    press(ctx.canvas, { clientX: 20, clientY: 164 });
    expect(ctx.onPick).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "terrain" }));
    press(ctx.canvas, { clientX: 20, clientY: 20 });
    expect(ctx.onClear).toHaveBeenCalledTimes(1);
    expect(ctx.onClose).not.toHaveBeenCalled();
  });

  it("picks the building or tree behind the card", () => {
    const ctx = setup();
    detach = ctx.detach;
    press(ctx.hud, BUILDING_B);
    expect(ctx.onPick).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "building", buildingId: B }));
    press(ctx.hud, TREE_2);
    expect(ctx.onPick).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "tree", treeId: 2 }));
    press(ctx.hud, TREE_1);
    expect(ctx.onPick).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "tree", treeId: 1 }));
    expect(ctx.onClose).not.toHaveBeenCalled();
  });

  it("picks the ground behind the card", () => {
    const ctx = setup();
    detach = ctx.detach;
    press(ctx.hud.querySelector(".building-detail-panel-body")!, GROUND);
    expect(ctx.onPick).toHaveBeenCalledTimes(1);
    expect(ctx.onPick).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "terrain" }));
    expect(ctx.onClear).not.toHaveBeenCalled();
  });

  it("clears the selection when the click through the card lands on empty sky", () => {
    const ctx = setup();
    detach = ctx.detach;
    press(ctx.hud, SKY);
    expect(ctx.onClear).toHaveBeenCalledTimes(1);
    expect(ctx.onPick).not.toHaveBeenCalled();
  });

  it("leaves the close button to close the card and not the scene", () => {
    const ctx = setup();
    detach = ctx.detach;
    press(screen.getByRole("button", { name: "Close" }), GROUND);
    expect(ctx.onPick).not.toHaveBeenCalled();
    expect(ctx.onClear).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(ctx.onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape", () => {
    const ctx = setup();
    detach = ctx.detach;
    fireEvent.keyDown(window, { key: "Escape" });
    expect(ctx.onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: "a" });
    expect(ctx.onClose).toHaveBeenCalledTimes(1);
  });
});

describe("the terrain card behaves the same way", () => {
  it("picks or clears through the card and closes on Escape", () => {
    const ctx = setup("terrain");
    detach = ctx.detach;
    press(ctx.hud, GROUND);
    expect(ctx.onPick).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "terrain" }));
    press(ctx.hud, SKY);
    expect(ctx.onClear).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(ctx.onClose).toHaveBeenCalledTimes(1);
  });
});
