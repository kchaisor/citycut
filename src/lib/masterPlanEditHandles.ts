import * as THREE from "three";
import { getColour } from "./colours";
import { openRing } from "./geo";
import { blockFrame, type BlockSide } from "./masterPlanEdit";
import type { Pt } from "../types";

export const EDIT_HANDLES = { sideRadiusM: 1.6, roofRadiusM: 2, roofHeightM: 4.5, roofLiftM: 1.5, ghostOpacity: 0.35, renderOrder: 960 };

export type BlockShape = { ring: Pt[]; heightM: number; baseM: number; storeyHeightM: number };

export type BlockDrag =
  | { kind: "move"; dx: number; dy: number }
  | { kind: "resize"; side: BlockSide; delta: number }
  | { kind: "storeys"; storeys: number };

type Target = { kind: "move" } | { kind: "roof" } | { kind: "side"; side: BlockSide; normal: Pt };

function prism(ring: Pt[], baseM: number, heightM: number): THREE.BufferGeometry {
  const open = openRing(ring);
  const shape = new THREE.Shape(open.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.1, heightM), bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, baseM, 0);
  return g;
}

export class BlockEditHandles {
  readonly root = new THREE.Group();
  private readonly handleMaterial: THREE.MeshBasicMaterial;
  private readonly ghostMaterial: THREE.MeshStandardMaterial;
  private readonly pickMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  private readonly sphere = new THREE.SphereGeometry(EDIT_HANDLES.sideRadiusM, 16, 10);
  private readonly cone = new THREE.ConeGeometry(EDIT_HANDLES.roofRadiusM, EDIT_HANDLES.roofHeightM, 16).translate(0, EDIT_HANDLES.roofHeightM / 2, 0);
  private body: THREE.Mesh | null = null;
  private ghost: THREE.Mesh | null = null;
  private pickables: { object: THREE.Object3D; target: Target }[] = [];
  shape: BlockShape | null = null;

  constructor() {
    this.root.name = "MasterPlanBlockHandles";
    this.root.userData.noScenePick = true;
    const colour = getColour("--masterplan-parcel");
    this.handleMaterial = new THREE.MeshBasicMaterial({ color: colour, toneMapped: false, depthTest: false });
    this.ghostMaterial = new THREE.MeshStandardMaterial({ color: getColour("--proposed-building"), transparent: true, opacity: EDIT_HANDLES.ghostOpacity, depthWrite: false });
  }

  private clear(): void {
    for (const child of [...this.root.children]) {
      this.root.remove(child);
      if (child instanceof THREE.Mesh && child.geometry !== this.sphere && child.geometry !== this.cone) child.geometry.dispose();
    }
    this.pickables = [];
    this.body = null;
    this.ghost = null;
  }

  set(shape: BlockShape | null): void {
    this.clear();
    this.shape = shape;
    if (!shape) return;
    const { ring, heightM, baseM } = shape;
    const f = blockFrame(ring);
    this.body = new THREE.Mesh(prism(ring, baseM, heightM), this.pickMaterial);
    this.root.add(this.body);
    this.pickables.push({ object: this.body, target: { kind: "move" } });
    const roof = new THREE.Mesh(this.cone, this.handleMaterial);
    roof.position.set(f.centre[0], baseM + heightM + EDIT_HANDLES.roofLiftM, -f.centre[1]);
    roof.renderOrder = EDIT_HANDLES.renderOrder;
    this.root.add(roof);
    this.pickables.unshift({ object: roof, target: { kind: "roof" } });
    const tm = (f.t0 + f.t1) / 2;
    const wm = (f.w0 + f.w1) / 2;
    const at = (t: number, w: number): Pt => [f.u[0] * t + f.v[0] * w, f.u[1] * t + f.v[1] * w];
    const sides: [BlockSide, Pt, Pt][] = [
      ["len+", at(f.t1, wm), f.u],
      ["len-", at(f.t0, wm), [-f.u[0], -f.u[1]]],
      ["wid+", at(tm, f.w1), f.v],
      ["wid-", at(tm, f.w0), [-f.v[0], -f.v[1]]],
    ];
    for (const [side, p, normal] of sides) {
      const dot = new THREE.Mesh(this.sphere, this.handleMaterial);
      dot.position.set(p[0], baseM + heightM / 2, -p[1]);
      dot.renderOrder = EDIT_HANDLES.renderOrder;
      this.root.add(dot);
      this.pickables.unshift({ object: dot, target: { kind: "side", side, normal } });
    }
  }

  preview(ring: Pt[] | null, heightM = 0): void {
    if (this.ghost) {
      this.root.remove(this.ghost);
      this.ghost.geometry.dispose();
      this.ghost = null;
    }
    if (!ring || !this.shape) return;
    this.ghost = new THREE.Mesh(prism(ring, this.shape.baseM, heightM), this.ghostMaterial);
    this.ghost.renderOrder = EDIT_HANDLES.renderOrder - 1;
    this.root.add(this.ghost);
  }

  hit(raycaster: THREE.Raycaster): Target | null {
    for (const p of this.pickables) if (raycaster.intersectObject(p.object, false).length > 0) return p.target;
    return null;
  }
}

export function previewShape(shape: BlockShape, drag: BlockDrag): { ring: Pt[]; heightM: number } {
  const open = openRing(shape.ring);
  if (drag.kind === "move") return { ring: open.map(([x, y]) => [x + drag.dx, y + drag.dy] as Pt), heightM: shape.heightM };
  if (drag.kind === "storeys") return { ring: open, heightM: drag.storeys * shape.storeyHeightM };
  const f = blockFrame(open);
  const plus = drag.side === "len+" || drag.side === "wid+";
  const axis = drag.side.startsWith("len") ? f.u : f.v;
  const [lo, hi] = drag.side.startsWith("len") ? [f.t0, f.t1] : [f.w0, f.w1];
  const mid = (lo + hi) / 2;
  const d = Math.max(drag.delta, 4 - (hi - lo));
  return {
    ring: open.map((p) => {
      const t = p[0] * axis[0] + p[1] * axis[1];
      if (plus ? t <= mid : t >= mid) return p;
      const s = plus ? d : -d;
      return [p[0] + axis[0] * s, p[1] + axis[1] * s] as Pt;
    }),
    heightM: shape.heightM,
  };
}

export function attachBlockDrag(
  canvas: HTMLCanvasElement,
  camera: THREE.Camera,
  handles: BlockEditHandles,
  setControlsEnabled: (on: boolean) => void,
  onCommit: (drag: BlockDrag) => void,
  onChange: () => void,
): () => void {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let active: { target: Target; start: THREE.Vector3; plane: THREE.Plane; drag: BlockDrag | null; id: number } | null = null;
  const rayAt = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
  };
  const onDown = (event: PointerEvent) => {
    const shape = handles.shape;
    if (!shape || event.button !== 0) return;
    rayAt(event);
    const target = handles.hit(raycaster);
    if (!target) return;
    event.stopImmediatePropagation();
    let plane: THREE.Plane;
    if (target.kind === "roof") {
      const f = blockFrame(shape.ring);
      const centre = new THREE.Vector3(f.centre[0], shape.baseM, -f.centre[1]);
      const toCam = new THREE.Vector3().subVectors(camera.position, centre).setY(0);
      if (toCam.lengthSq() < 1e-6) toCam.set(0, 0, 1);
      plane = new THREE.Plane().setFromNormalAndCoplanarPoint(toCam.normalize(), centre);
    } else {
      plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(shape.baseM + (target.kind === "side" ? shape.heightM / 2 : 0)));
    }
    const start = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(plane, start)) return;
    active = { target, start, plane, drag: null, id: event.pointerId };
    setControlsEnabled(false);
    canvas.setPointerCapture?.(event.pointerId);
  };
  const onMove = (event: PointerEvent) => {
    const shape = handles.shape;
    if (!active || !shape || event.pointerId !== active.id) return;
    rayAt(event);
    const p = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(active.plane, p)) return;
    const dx = p.x - active.start.x;
    const dy = -(p.z - active.start.z);
    const t = active.target;
    active.drag =
      t.kind === "move"
        ? { kind: "move", dx, dy }
        : t.kind === "side"
          ? { kind: "resize", side: t.side, delta: dx * t.normal[0] + dy * t.normal[1] }
          : { kind: "storeys", storeys: Math.max(1, Math.round((p.y - shape.baseM) / shape.storeyHeightM)) };
    const view = previewShape(shape, active.drag);
    handles.preview(view.ring, view.heightM);
    onChange();
  };
  const onUp = (event: PointerEvent) => {
    if (!active || event.pointerId !== active.id) return;
    const drag = active.drag;
    active = null;
    canvas.releasePointerCapture?.(event.pointerId);
    setControlsEnabled(true);
    handles.preview(null);
    onChange();
    if (drag) onCommit(drag);
  };
  canvas.addEventListener("pointerdown", onDown, { capture: true });
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  return () => {
    canvas.removeEventListener("pointerdown", onDown, { capture: true });
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerup", onUp);
    canvas.removeEventListener("pointercancel", onUp);
  };
}
