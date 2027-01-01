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

export const SCAN_ROOFS_CREDIT = "Outlines and roof types: City of Melbourne 2023 Building Footprints, squared and snapped to its 2018 aerial photos. Heights and roof colour: City of Melbourne 3D Point Cloud 2018 and 2018 Aerial Imagery. All CC BY.";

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

export type FacadeColours = { wall: THREE.Color };

export function scanRoofsMaterial(colours: FacadeColours, onTerrain: boolean, clip: THREE.Plane[]): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  material.clippingPlanes = clip;
  material.name = "ScanRoofs";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWall = { value: colours.wall };
    shader.uniforms.uGroundScale = { value: onTerrain ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 _facade;\nuniform float uGroundScale;\nvarying vec4 vFacade;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvFacade = _facade;\ntransformed.y += uGroundScale * _facade.w;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uWall;\nvarying vec4 vFacade;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nif (vFacade.z < 0.5) diffuseColor.rgb = uWall;");
  };
  return material;
}
