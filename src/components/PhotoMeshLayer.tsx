import { useEffect, useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { M_PER_DEG_LAT, mPerDegLon } from "../lib/geo";
import type { LonLat } from "../types";

export type PhotoMeshManifest = {
  origin: [number, number];
  lon: [number, number, number];
  lat: [number, number, number];
  tiles: string[];
};

export type PhotoMeshStats = { tiles: number; triangles: number; bytes: number; loadMs: number };

const KEEP_IN_PHOTO_MODE = new Set(["BasePlinth", "GroundEdge"]);

export function photoMeshMatrix(manifest: PhotoMeshManifest, center: LonLat, groundY: number): THREE.Matrix4 {
  const mx = mPerDegLon(center.lat);
  const my = M_PER_DEG_LAT;
  const [a0, a1, a2] = manifest.lon;
  const [b0, b1, b2] = manifest.lat;
  const tx = (a0 - center.lon) * mx;
  const ty = (b0 - center.lat) * my;
  return new THREE.Matrix4().set(
    a1 * mx, 0, -a2 * mx, tx,
    0, 1, 0, -groundY,
    -b1 * my, 0, b2 * my, -ty,
    0, 0, 0, 1,
  );
}

export function squareClipPlanes(sideM: number): THREE.Plane[] {
  const half = sideM / 2;
  return [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), half),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), half),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), half),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), half),
  ];
}

export function PhotoMeshLayer({
  baseUrl,
  center,
  sideM,
  onTerrain,
  city,
}: {
  baseUrl: string;
  center: LonLat;
  sideM: number;
  onTerrain: boolean;
  city: THREE.Object3D;
}) {
  const gl = useThree((state) => state.gl);
  const [root, setRoot] = useState<THREE.Group | null>(null);
  const clipPlanes = useMemo(() => squareClipPlanes(sideM), [sideM]);

  useEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);

  useEffect(() => {
    const hidden: THREE.Object3D[] = [];
    for (const child of city.children) {
      if (KEEP_IN_PHOTO_MODE.has(child.name) || !child.visible) continue;
      child.visible = false;
      hidden.push(child);
    }
    return () => hidden.forEach((child) => (child.visible = true));
  }, [city]);

  useEffect(() => {
    let cancelled = false;
    const started = performance.now();
    const group = new THREE.Group();
    group.name = "PhotoMesh";
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const base = baseUrl.replace(/\/?$/, "/");
    (async () => {
      const manifest = (await (await fetch(`${base}manifest.json`)).json()) as PhotoMeshManifest;
      let triangles = 0;
      let bytes = 0;
      const scenes = await Promise.all(
        manifest.tiles.map(async (tile) => {
          const response = await fetch(`${base}${tile}`);
          const buffer = await response.arrayBuffer();
          bytes += buffer.byteLength;
          const gltf = await loader.parseAsync(buffer, base);
          return gltf.scene;
        }),
      );
      if (cancelled) return;
      for (const scene of scenes) {
        scene.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          triangles += (object.geometry.index?.count ?? object.geometry.getAttribute("position").count) / 3;
          const source = object.material as THREE.MeshStandardMaterial;
          const material = new THREE.MeshBasicMaterial({ map: source.map, side: THREE.DoubleSide });
          material.clippingPlanes = clipPlanes;
          object.material = material;
          object.raycast = () => {};
        });
        group.add(scene);
      }
      const bounds = new THREE.Box3().setFromObject(group);
      group.matrixAutoUpdate = false;
      group.matrix.copy(photoMeshMatrix(manifest, center, onTerrain ? 0 : bounds.min.y));
      setRoot(group);
      const stats: PhotoMeshStats = {
        tiles: scenes.length,
        triangles: Math.round(triangles),
        bytes,
        loadMs: Math.round(performance.now() - started),
      };
      console.info(`[CityCut photo mesh] ${JSON.stringify(stats)}`);
    })().catch((error: unknown) => {
      console.error(`[CityCut photo mesh] ${error instanceof Error ? error.message : String(error)}`);
    });
    return () => {
      cancelled = true;
    };
  }, [baseUrl, center, onTerrain, clipPlanes]);

  return root ? <primitive object={root} /> : null;
}
