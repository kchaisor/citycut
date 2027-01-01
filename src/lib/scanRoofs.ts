import * as THREE from "three";
import { M_PER_DEG_LAT, mPerDegLon } from "./geo";
import type { LonLat } from "../types";

export type ScanRoofsManifest = {
  origin: [number, number];
  extent: [number, number, number, number];
  buildings: number;
  fitted: number;
  tiles: string[];
};

export type ScanRoofsStats = { buildings: number; fitted: number; triangles: number; bytes: number; loadMs: number };

export const SCAN_ROOFS_CREDIT = "Outlines and roof types: City of Melbourne 2023 Building Footprints, squared and snapped to its 2018 aerial photos. Heights and roof colour: City of Melbourne 3D Point Cloud 2018 and 2018 Aerial Imagery. All CC BY. Windows and floor lines are drawn by rule.";

function params(search: string): URLSearchParams {
  return new URLSearchParams(search);
}

export function scanRoofsEnabled(search = typeof window === "undefined" ? "" : window.location.search): boolean {
  return params(search).get("detail") === "roofs";
}

export function scanRoofsBaseUrl(search = typeof window === "undefined" ? "" : window.location.search): string {
  return params(search).get("roofs") ?? `${import.meta.env.BASE_URL}scan-roofs/`;
}

export function scanRoofsOffset(manifest: ScanRoofsManifest, center: LonLat): THREE.Vector2 {
  return new THREE.Vector2(
    (manifest.origin[0] - center.lon) * mPerDegLon(center.lat),
    -(manifest.origin[1] - center.lat) * M_PER_DEG_LAT,
  );
}

export function scanRoofsHalfSide(manifest: ScanRoofsManifest): number {
  return Math.min(...manifest.extent.map(Math.abs));
}

export function squarePlanes(offset: THREE.Vector2, half: number, facing: "in" | "out"): THREE.Plane[] {
  const sign = facing === "in" ? 1 : -1;
  return [
    new THREE.Plane(new THREE.Vector3(sign, 0, 0), sign * (half - offset.x)),
    new THREE.Plane(new THREE.Vector3(-sign, 0, 0), sign * (half + offset.x)),
    new THREE.Plane(new THREE.Vector3(0, 0, sign), sign * (half - offset.y)),
    new THREE.Plane(new THREE.Vector3(0, 0, -sign), sign * (half + offset.y)),
  ];
}

export type FacadeColours = { wall: THREE.Color; glass: THREE.Color; line: THREE.Color };

export function scanRoofsMaterial(colours: FacadeColours, onTerrain: boolean, clip: THREE.Plane[]): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  material.clippingPlanes = clip;
  material.name = "ScanRoofs";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWall = { value: colours.wall };
    shader.uniforms.uGlass = { value: colours.glass };
    shader.uniforms.uLine = { value: colours.line };
    shader.uniforms.uGroundScale = { value: onTerrain ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 _facade;\nuniform float uGroundScale;\nvarying vec4 vFacade;\nvarying vec3 vFacadeWorld;\nvarying vec3 vFacadeNormal;\nvarying float vRelH;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvRelH = transformed.y;\nvFacade = _facade;\ntransformed.y += uGroundScale * _facade.w;",
      )
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvFacadeWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvFacadeNormal = normalize(mat3(modelMatrix) * objectNormal);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uWall;\nuniform vec3 uGlass;\nuniform vec3 uLine;\nvarying vec4 vFacade;\nvarying vec3 vFacadeWorld;\nvarying vec3 vFacadeNormal;\nvarying float vRelH;\n" +
          FACADE_GLSL,
      )
      .replace("#include <color_fragment>", "#include <color_fragment>\nif (vFacade.z < 0.5) diffuseColor.rgb = facadeColour();");
  };
  return material;
}

const FACADE_GLSL = `
vec3 facadeColour() {
  vec2 along = normalize(vec2(-vFacadeNormal.z, vFacadeNormal.x) + 1e-5);
  float u = dot(vFacadeWorld.xz, along);
  float level = vRelH / vFacade.x;
  float f = fract(level);
  float ground = step(level, 1.0);
  float use = vFacade.y;
  float glass = 0.0;
  float line = 0.0;
  if (use < 0.5) {
    float bay = fract(u / 2.8);
    glass = step(0.32, bay) * step(bay, 0.68) * step(0.3, f) * step(f, 0.8);
  } else if (use < 1.5) {
    float mullion = fract(u / 1.5);
    float top = mix(0.82, 0.9, ground);
    float bottom = mix(0.34, 0.08, ground);
    glass = step(0.07, mullion) * step(bottom, f) * step(f, top);
    line = 1.0 - step(0.04, f);
  } else {
    glass = step(0.74, f) * step(f, 0.88) * ground * step(0.12, fract(u / 3.0));
  }
  glass *= step(0.4, vRelH);
  vec3 colour = mix(uWall, uGlass, glass);
  return mix(colour, uLine, line * 0.7);
}
`;
