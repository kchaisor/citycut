import * as THREE from "three";
import { getColour } from "./colours";
import { openRing } from "./geo";
import { groundHeightAt } from "./viewshed";
import { sunHoursDirectRgb } from "./sunHoursGround";
import type { AutoTry, ProposedBuilding, SunPathStep } from "./masterPlan";
import type { CityModel, Pt } from "../types";

export const PLAYBACK = {
  moveMs: 190,
  holdMs: 40,
  settleMs: 1000,
  fadeMs: 700,
  growFromM: 0.2,
  glowLiftM: 0.15,
  shadowLiftM: 0.25,
  glowOpacity: 0.85,
  shadowOpacity: 0.42,
  cellFill: 0.86,
  maxCells: 4000,
};

export function sunAt(path: SunPathStep[], f: number): SunPathStep | null {
  if (path.length === 0) return null;
  const x = Math.min(1, Math.max(0, f)) * (path.length - 1);
  const i = Math.min(path.length - 2, Math.floor(x));
  if (i < 0) return path[0]!;
  const t = x - i;
  const a = path[i]!;
  const b = path[i + 1]!;
  const dx = a.dir[0] + (b.dir[0] - a.dir[0]) * t;
  const dy = a.dir[1] + (b.dir[1] - a.dir[1]) * t;
  const len = Math.hypot(dx, dy) || 1;
  return { dir: [dx / len, dy / len], tanAlt: a.tanAlt + (b.tanAlt - a.tanAlt) * t };
}

function hull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Pt[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (const p of pts.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

export function boxShadow(box: MassBox, sun: SunPathStep): Pt[] {
  const u: Pt = [Math.cos(box.angle), Math.sin(box.angle)];
  const v: Pt = [-u[1], u[0]];
  const corners: Pt[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => [
    box.x + (u[0] * a! * box.len) / 2 + (v[0] * b! * box.wid) / 2,
    box.y + (u[1] * a! * box.len) / 2 + (v[1] * b! * box.wid) / 2,
  ]);
  const reach = sun.tanAlt > 0.01 ? box.h / sun.tanAlt : 0;
  const tops = corners.map(([x, y]) => [x - sun.dir[0] * reach, y - sun.dir[1] * reach] as Pt);
  return hull([...corners, ...tops]);
}

export type MassBox = { x: number; y: number; angle: number; len: number; wid: number; h: number };

export function massBox(b: Pick<ProposedBuilding, "ring" | "heightM">): MassBox {
  const ring = openRing(b.ring);
  let best = 0;
  let angle = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const c = ring[(i + 1) % ring.length]!;
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (len > best) {
      best = len;
      angle = Math.atan2(c[1] - a[1], c[0] - a[0]);
    }
  }
  const u: Pt = [Math.cos(angle), Math.sin(angle)];
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const [x, y] of ring) {
    const pu = x * u[0] + y * u[1];
    const pv = -x * u[1] + y * u[0];
    minU = Math.min(minU, pu);
    maxU = Math.max(maxU, pu);
    minV = Math.min(minV, pv);
    maxV = Math.max(maxV, pv);
  }
  const cu = (minU + maxU) / 2;
  const cv = (minV + maxV) / 2;
  return { x: cu * u[0] - cv * u[1], y: cu * u[1] + cv * u[0], angle, len: maxU - minU, wid: maxV - minV, h: b.heightM };
}

export function matchBoxes(from: MassBox[], to: MassBox[]): { a: MassBox | null; b: MassBox | null }[] {
  const pairs: { a: MassBox | null; b: MassBox | null }[] = [];
  const free = new Set(from.map((_, i) => i));
  for (const b of to) {
    let pick = -1;
    let dist = Infinity;
    for (const i of free) {
      const d = Math.hypot(from[i]!.x - b.x, from[i]!.y - b.y);
      if (d < dist) [pick, dist] = [i, d];
    }
    if (pick >= 0) {
      free.delete(pick);
      pairs.push({ a: from[pick]!, b });
    } else pairs.push({ a: null, b });
  }
  for (const i of free) pairs.push({ a: from[i]!, b: null });
  return pairs;
}

function turn(a: number, b: number): number {
  let d = (b - a) % Math.PI;
  if (d > Math.PI / 2) d -= Math.PI;
  if (d < -Math.PI / 2) d += Math.PI;
  return d;
}

export function blendBox(a: MassBox | null, b: MassBox | null, t: number): MassBox {
  const from = a ?? { ...b!, h: PLAYBACK.growFromM };
  const to = b ?? { ...a!, h: PLAYBACK.growFromM };
  const mix = (p: number, q: number) => p + (q - p) * t;
  return {
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    angle: from.angle + turn(from.angle, to.angle) * t,
    len: mix(from.len, to.len),
    wid: mix(from.wid, to.wid),
    h: mix(from.h, to.h),
  };
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export type PlaybackStep = { label: string; done: boolean };

export class MasterPlanPlayback {
  readonly root = new THREE.Group();
  private readonly geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  private readonly edges = new THREE.EdgesGeometry(this.geometry);
  private readonly material: THREE.MeshStandardMaterial;
  private readonly bestMaterial: THREE.LineBasicMaterial;
  private readonly lineMaterial: THREE.LineBasicMaterial;
  private meshes: { mesh: THREE.Mesh; line: THREE.LineSegments }[] = [];
  private frames: MassBox[][] = [];
  private tries: AutoTry[] = [];
  private startMs = 0;
  private lastStep = -1;
  private bestSoFar = -1;
  private onStep: ((step: PlaybackStep | null) => void) | null = null;
  private finalLabel = "";
  private readonly cellGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private glows: THREE.InstancedMesh[] = [];
  private glowFor: number[] = [-1, -1];
  private readonly shadowGeometry = new THREE.BufferGeometry();
  private readonly shadowMaterial: THREE.MeshBasicMaterial;
  private readonly shadow: THREE.Mesh;
  active = false;

  constructor(private readonly model: Pick<CityModel, "terrain" | "sideM">) {
    this.root.name = "MasterPlanPlayback";
    this.material = new THREE.MeshStandardMaterial({ color: getColour("--proposed-building"), roughness: 0.9 });
    this.bestMaterial = new THREE.LineBasicMaterial({ color: getColour("--masterplan-parcel"), toneMapped: false });
    this.lineMaterial = new THREE.LineBasicMaterial({ color: getColour("--ground-edge"), transparent: true, opacity: 0.45 });
    for (let k = 0; k < 2; k++) {
      const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
      const glow = new THREE.InstancedMesh(this.cellGeometry, material, PLAYBACK.maxCells);
      glow.count = 0;
      glow.frustumCulled = false;
      glow.renderOrder = 2;
      glow.visible = false;
      this.glows.push(glow);
      this.root.add(glow);
    }
    this.shadowGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(0), 3));
    this.shadowMaterial = new THREE.MeshBasicMaterial({
      color: getColour("--sun-study-shadow"),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shadow = new THREE.Mesh(this.shadowGeometry, this.shadowMaterial);
    this.shadow.frustumCulled = false;
    this.shadow.renderOrder = 3;
    this.shadow.visible = false;
    this.root.add(this.shadow);
  }

  private fillGlow(k: number, step: number): void {
    const glow = this.glows[k]!;
    if (this.glowFor[k] === step) return;
    this.glowFor[k] = step;
    const tr = this.tries[step]!;
    const cells = tr.sunCells ?? [];
    const size = (tr.cellM ?? 3) * PLAYBACK.cellFill;
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    const n = Math.min(cells.length, PLAYBACK.maxCells);
    for (let i = 0; i < n; i++) {
      const [x, y, z, hours] = cells[i]!;
      const ground = z > 0 ? this.baseM + z : groundHeightAt(this.model, x, y);
      m.makeScale(size, 1, size).setPosition(x, ground + PLAYBACK.glowLiftM, -y);
      glow.setMatrixAt(i, m);
      const [r, g, b] = sunHoursDirectRgb(hours, tr.maxHours ?? 6);
      glow.setColorAt(i, c.setRGB(r, g, b, THREE.SRGBColorSpace));
    }
    glow.count = n;
    glow.instanceMatrix.needsUpdate = true;
    if (glow.instanceColor) glow.instanceColor.needsUpdate = true;
  }

  private drawShadows(boxes: MassBox[], sun: SunPathStep | null, opacity: number): void {
    if (!sun || opacity <= 0) {
      this.shadow.visible = false;
      return;
    }
    const tris: number[] = [];
    for (const box of boxes) {
      const poly = boxShadow(box, sun);
      const ys = poly.map(([x, z]) => Math.max(this.baseM, groundHeightAt(this.model, x, z)) + PLAYBACK.shadowLiftM);
      for (let i = 1; i + 1 < poly.length; i++)
        for (const k of [0, i, i + 1]) tris.push(poly[k]![0], ys[k]!, -poly[k]![1]);
    }
    this.shadowGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tris), 3));
    this.shadowGeometry.computeBoundingSphere();
    this.shadowMaterial.opacity = opacity;
    this.shadow.visible = true;
  }

  start(tries: AutoTry[], ring: Pt[], finalLabel: string, onStep: (step: PlaybackStep | null) => void): void {
    if (tries.length < 2) return;
    this.tries = tries;
    this.frames = tries.map((t) => t.buildings.map(massBox));
    this.finalLabel = finalLabel;
    this.onStep = onStep;
    this.startMs = -1;
    this.lastStep = -1;
    this.bestSoFar = -1;
    this.glowFor = [-1, -1];
    this.baseM = Math.min(...openRing(ring).map(([x, y]) => groundHeightAt(this.model, x, y)));
    this.active = true;
  }

  private baseM = 0;

  stop(): void {
    if (!this.active) return;
    this.active = false;
    for (const m of this.meshes) {
      m.mesh.visible = false;
      m.line.visible = false;
    }
    for (const g of this.glows) g.visible = false;
    this.shadow.visible = false;
    this.onStep?.(null);
    this.onStep = null;
  }

  private ensure(count: number): void {
    while (this.meshes.length < count) {
      const mesh = new THREE.Mesh(this.geometry, this.material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const line = new THREE.LineSegments(this.edges, this.lineMaterial);
      this.root.add(mesh, line);
      this.meshes.push({ mesh, line });
    }
  }

  tick(nowMs: number): boolean {
    if (!this.active) return false;
    if (this.startMs < 0) this.startMs = nowMs;
    const segMs = PLAYBACK.moveMs + PLAYBACK.holdMs;
    const elapsed = nowMs - this.startMs;
    const runMs = (this.frames.length - 1) * segMs;
    const total = runMs + PLAYBACK.settleMs + PLAYBACK.fadeMs;
    if (elapsed >= total) {
      this.stop();
      return true;
    }
    const seg = Math.min(this.frames.length - 2, Math.floor(elapsed / segMs));
    const local = Math.min(1, (elapsed - seg * segMs) / PLAYBACK.moveMs);
    const t = ease(elapsed >= (this.frames.length - 1) * segMs ? 1 : local);
    const step = t >= 1 ? seg + 1 : seg;
    if (step !== this.lastStep) {
      this.lastStep = step;
      const tr = this.tries[step]!;
      if (tr.best || this.bestSoFar < 0) this.bestSoFar = step;
      const last = step === this.tries.length - 1;
      this.onStep?.({
        label: last ? this.finalLabel : `Testing ${tr.index} of ${tr.total} · ${tr.label} · sun ${Math.round(tr.sun * 100)}%`,
        done: last,
      });
    }
    const pairs = matchBoxes(this.frames[seg]!, this.frames[seg + 1]!);
    this.ensure(pairs.length);
    const outline = step === this.tries.length - 1 && t >= 1;
    const fade = 1 - Math.min(1, Math.max(0, (elapsed - runMs - PLAYBACK.settleMs) / PLAYBACK.fadeMs));
    this.fillGlow(0, seg);
    this.fillGlow(1, seg + 1);
    const glowFrom = this.glows[0]!.material as THREE.MeshBasicMaterial;
    const glowTo = this.glows[1]!.material as THREE.MeshBasicMaterial;
    glowFrom.opacity = PLAYBACK.glowOpacity * (1 - t) * fade;
    glowTo.opacity = PLAYBACK.glowOpacity * t * fade;
    this.glows[0]!.visible = glowFrom.opacity > 0.01 && this.glows[0]!.count > 0;
    this.glows[1]!.visible = glowTo.opacity > 0.01 && this.glows[1]!.count > 0;
    const path = this.tries[0]!.sunPath ?? [];
    const sun = sunAt(path, Math.min(1, elapsed / Math.max(1, runMs + PLAYBACK.settleMs)));
    const boxes: MassBox[] = [];
    this.meshes.forEach((m, i) => {
      const pair = pairs[i];
      m.mesh.visible = Boolean(pair);
      m.line.visible = Boolean(pair);
      if (!pair) return;
      const box = blendBox(pair.a, pair.b, t);
      boxes.push(box);
      for (const o of [m.mesh, m.line]) {
        o.position.set(box.x, this.baseM, -box.y);
        o.rotation.set(0, box.angle, 0);
        o.scale.set(Math.max(0.1, box.len), Math.max(0.1, box.h), Math.max(0.1, box.wid));
      }
      m.line.material = outline ? this.bestMaterial : this.lineMaterial;
    });
    this.drawShadows(boxes, sun, PLAYBACK.shadowOpacity * fade);
    return true;
  }
}
