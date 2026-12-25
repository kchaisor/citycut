import * as THREE from "three";
import { getColour } from "./colours";
import { openRing } from "./geo";
import { groundHeightAt } from "./viewshed";
import type { AutoTry, ProposedBuilding } from "./masterPlan";
import type { CityModel, Pt } from "../types";

export const PLAYBACK = { moveMs: 190, holdMs: 40, settleMs: 450, growFromM: 0.2 };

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
  active = false;

  constructor(private readonly model: Pick<CityModel, "terrain" | "sideM">) {
    this.root.name = "MasterPlanPlayback";
    this.material = new THREE.MeshStandardMaterial({ color: getColour("--proposed-building"), roughness: 0.9 });
    this.bestMaterial = new THREE.LineBasicMaterial({ color: getColour("--masterplan-parcel"), toneMapped: false });
    this.lineMaterial = new THREE.LineBasicMaterial({ color: getColour("--ground-edge"), transparent: true, opacity: 0.45 });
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
    const total = (this.frames.length - 1) * segMs + PLAYBACK.settleMs;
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
    this.meshes.forEach((m, i) => {
      const pair = pairs[i];
      m.mesh.visible = Boolean(pair);
      m.line.visible = Boolean(pair);
      if (!pair) return;
      const box = blendBox(pair.a, pair.b, t);
      for (const o of [m.mesh, m.line]) {
        o.position.set(box.x, this.baseM, -box.y);
        o.rotation.set(0, box.angle, 0);
        o.scale.set(Math.max(0.1, box.len), Math.max(0.1, box.h), Math.max(0.1, box.wid));
      }
      m.line.material = outline ? this.bestMaterial : this.lineMaterial;
    });
    return true;
  }
}
