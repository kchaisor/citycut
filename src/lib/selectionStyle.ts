import * as THREE from "three";
import { getColour } from "./colours";
import { drawingSheetColor } from "./drawingSheet";

export type SelectionFillMode = "tint" | "solid";

export const SELECTION_FILL_MODE: SelectionFillMode = "tint";
export const SELECTION_TINT_MIX = 0.5;

export function selectionFillColour(base: THREE.ColorRepresentation, mode: SelectionFillMode = SELECTION_FILL_MODE): THREE.Color {
  const yellow = new THREE.Color(getColour("--selection-fill"));
  if (mode === "solid") return yellow;
  return new THREE.Color(base).lerp(yellow, SELECTION_TINT_MIX);
}

export function selectionEdgeColour(): THREE.Color {
  return new THREE.Color(drawingSheetColor("--selection-edge"));
}
