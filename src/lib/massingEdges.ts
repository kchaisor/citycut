import * as THREE from "three";
import { BUILDING_EDGE_THRESHOLD_DEG } from "./buildingEdgeThreshold";
import type { ParsedMassing } from "./massingImport";

export function buildingEdgePositions(positions: Float32Array, indices: Uint32Array): Float32Array {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  const edges = new THREE.EdgesGeometry(geometry, BUILDING_EDGE_THRESHOLD_DEG);
  const out = new Float32Array(edges.getAttribute("position").array as ArrayLike<number>);
  edges.dispose();
  geometry.dispose();
  return out;
}

export function withMassingEdges<P extends ParsedMassing>(parsed: P): P {
  const chunks: Float32Array[] = [];
  let length = 0;
  const buildings = parsed.buildings.map((building) => {
    const positions = parsed.positions.subarray(building.vertexStart * 3, building.vertexEnd * 3);
    const indices = new Uint32Array((building.triEnd - building.triStart) * 3);
    for (let i = 0; i < indices.length; i++) {
      indices[i] = parsed.indices[building.triStart * 3 + i]! - building.vertexStart;
    }
    const edges = buildingEdgePositions(positions, indices);
    chunks.push(edges);
    const edgeStart = length;
    length += edges.length;
    return { ...building, edgeStart, edgeEnd: length };
  });
  const edgePositions = new Float32Array(length);
  let at = 0;
  for (const chunk of chunks) {
    edgePositions.set(chunk, at);
    at += chunk.length;
  }
  return { ...parsed, buildings, edgePositions } as P;
}
