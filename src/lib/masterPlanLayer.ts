import * as THREE from "three";
import { getColour } from "./colours";
import { openRing } from "./geo";
import { groundHeightAt } from "./viewshed";
import type { CityModel, Pt } from "../types";

const OUTLINE_LIFT_M = 0.6;
const RENDER_ORDER = 940;
const HOVER_FILL_OPACITY = 0.22;

export class MasterPlanLayer {
  readonly root = new THREE.Group();
  private readonly material: THREE.LineBasicMaterial;
  private readonly selectedMaterial: THREE.LineBasicMaterial;
  private readonly dotMaterial: THREE.MeshBasicMaterial;
  private readonly dotGeometry = new THREE.SphereGeometry(1.8, 12, 8);
  private readonly hoverMaterial: THREE.MeshBasicMaterial;

  constructor(private readonly model: Pick<CityModel, "terrain" | "sideM">) {
    this.root.name = "MasterPlanParcels";
    const colour = getColour("--masterplan-parcel");
    this.material = new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: 0.55, toneMapped: false, depthTest: false });
    this.selectedMaterial = new THREE.LineBasicMaterial({ color: colour, toneMapped: false, depthTest: false });
    this.dotMaterial = new THREE.MeshBasicMaterial({ color: colour, toneMapped: false, depthTest: false });
    this.hoverMaterial = new THREE.MeshBasicMaterial({
      color: colour,
      transparent: true,
      opacity: HOVER_FILL_OPACITY,
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  private v(p: Pt): THREE.Vector3 {
    return new THREE.Vector3(p[0], groundHeightAt(this.model, p[0], p[1]) + OUTLINE_LIFT_M, -p[1]);
  }

  private clear(): void {
    for (const child of [...this.root.children]) {
      this.root.remove(child);
      if (child instanceof THREE.Line || (child instanceof THREE.Mesh && child.material === this.hoverMaterial)) child.geometry.dispose();
    }
  }

  update(parcels: readonly { id: string; ring: Pt[] }[], selectedId: string | null, draft: readonly Pt[], hover: Pt[] | null = null): void {
    this.clear();
    const hovered = hover ? openRing(hover) : [];
    if (hovered.length >= 3) {
      const shape = new THREE.Shape(hovered.map(([x, y]) => new THREE.Vector2(x, y)));
      const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape), this.hoverMaterial);
      const base = Math.max(...hovered.map(([x, y]) => groundHeightAt(this.model, x, y)));
      fill.rotation.x = -Math.PI / 2;
      fill.position.y = base + OUTLINE_LIFT_M;
      fill.renderOrder = RENDER_ORDER - 1;
      this.root.add(fill);
      const outline = new THREE.Line(new THREE.BufferGeometry().setFromPoints([...hovered, hovered[0]!].map((p) => this.v(p))), this.selectedMaterial);
      outline.renderOrder = RENDER_ORDER;
      this.root.add(outline);
    }
    for (const parcel of parcels) {
      const open = openRing(parcel.ring);
      if (open.length < 3) continue;
      const geometry = new THREE.BufferGeometry().setFromPoints([...open, open[0]!].map((p) => this.v(p)));
      const line = new THREE.Line(geometry, parcel.id === selectedId ? this.selectedMaterial : this.material);
      line.renderOrder = RENDER_ORDER;
      this.root.add(line);
    }
    if (draft.length > 0) {
      if (draft.length > 1) {
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(draft.map((p) => this.v(p))), this.selectedMaterial);
        line.renderOrder = RENDER_ORDER + 1;
        this.root.add(line);
      }
      for (const p of draft) {
        const dot = new THREE.Mesh(this.dotGeometry, this.dotMaterial);
        dot.position.copy(this.v(p));
        dot.renderOrder = RENDER_ORDER + 2;
        this.root.add(dot);
      }
    }
  }
}
