import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import drawingCss from "../drawing-style.css?raw";
import { getColour } from "./colours";
import { parseCustomProperties } from "./cssVars";
import { drawingSheetColor } from "./drawingSheet";

const DRAWING = parseCustomProperties(drawingCss);

function drawingNumber(name: string): number {
  const value = Number.parseFloat(DRAWING[name] ?? "");
  if (!Number.isFinite(value)) throw new Error(`drawing-style.css is missing ${name}`);
  return value;
}

export const SELECTION_FILL_OPACITY = drawingNumber("--selection-fill-opacity");
export const SELECTION_EDGE_PX = drawingNumber("--selection-edge-px");
export const SELECTION_TINT_MIX = 0.5;
export const SELECTION_OUTLINE_NAME = "SelectionOutline";

export function selectionFillColour(base: THREE.ColorRepresentation): THREE.Color {
  return new THREE.Color(base).lerp(new THREE.Color(getColour("--selection-fill")), SELECTION_TINT_MIX);
}

export function selectionEdgeColour(): THREE.Color {
  return new THREE.Color(drawingSheetColor("--selection-edge"));
}

export function selectionOutline(edges: THREE.EdgesGeometry, renderOrder: number): LineSegments2 {
  const geometry = new LineSegmentsGeometry().fromEdgesGeometry(edges);
  edges.dispose();
  const material = new LineMaterial({
    color: selectionEdgeColour(),
    linewidth: SELECTION_EDGE_PX,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const outline = new LineSegments2(geometry, material);
  outline.name = SELECTION_OUTLINE_NAME;
  outline.renderOrder = renderOrder;
  outline.raycast = () => undefined;
  const size = new THREE.Vector2();
  outline.onBeforeRender = (renderer) => {
    renderer.getSize(size);
    material.resolution.set(size.x, size.y);
  };
  return outline;
}
