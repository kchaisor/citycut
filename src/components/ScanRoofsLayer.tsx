import { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { getColour } from "../lib/colours";
import {
  scanRoofsHalfSide,
  scanRoofsMaterial,
  scanRoofsOffset,
  squarePlanes,
  type ScanRoofsManifest,
  type ScanRoofsStats,
} from "../lib/scanRoofs";
import type { LonLat } from "../types";

function isCityBuilding(object: THREE.Object3D): boolean {
  const name = object.name;
  return name === "Buildings" || name === "BuildingEdges" || name.startsWith("Buildings::") || name.startsWith("source:");
}

function cutSquareFromCity(city: THREE.Object3D, planes: THREE.Plane[]): () => void {
  const touched: { material: THREE.Material; planes: THREE.Plane[] | null; intersection: boolean }[] = [];
  city.traverse((object) => {
    if (!isCityBuilding(object)) return;
    const materials = (object as THREE.Mesh).material;
    for (const material of Array.isArray(materials) ? materials : [materials]) {
      if (!material || touched.some((entry) => entry.material === material)) continue;
      touched.push({ material, planes: material.clippingPlanes, intersection: material.clipIntersection });
      material.clippingPlanes = planes;
      material.clipIntersection = true;
      material.needsUpdate = true;
    }
  });
  return () => {
    for (const entry of touched) {
      entry.material.clippingPlanes = entry.planes;
      entry.material.clipIntersection = entry.intersection;
      entry.material.needsUpdate = true;
    }
  };
}

export function ScanRoofsLayer({
  baseUrl,
  center,
  onTerrain,
  city,
}: {
  baseUrl: string;
  center: LonLat;
  onTerrain: boolean;
  city: THREE.Object3D;
}) {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const [root, setRoot] = useState<THREE.Group | null>(null);
  const [manifest, setManifest] = useState<ScanRoofsManifest | null>(null);

  useEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);

  useEffect(() => {
    if (!manifest) return;
    const restore = cutSquareFromCity(city, squarePlanes(scanRoofsOffset(manifest, center), scanRoofsHalfSide(manifest), "out"));
    invalidate();
    return restore;
  }, [city, manifest, center, invalidate]);

  useEffect(() => {
    let cancelled = false;
    const started = performance.now();
    const base = baseUrl.replace(/\/?$/, "/");
    const loader = new GLTFLoader();
    (async () => {
      const loaded = (await (await fetch(`${base}manifest.json`)).json()) as ScanRoofsManifest;
      const offset = scanRoofsOffset(loaded, center);
      const material = scanRoofsMaterial(
        {
          wall: new THREE.Color(getColour("--scan-roof-wall")),
          glass: new THREE.Color(getColour("--scan-roof-glass")),
          line: new THREE.Color(getColour("--scan-roof-floor-line")),
        },
        onTerrain,
        squarePlanes(offset, scanRoofsHalfSide(loaded), "in"),
      );
      const group = new THREE.Group();
      group.name = "ScanRoofs";
      group.position.set(offset.x, 0, offset.y);
      let bytes = 0;
      let triangles = 0;
      for (const tile of loaded.tiles) {
        const buffer = await (await fetch(`${base}${tile}`)).arrayBuffer();
        bytes += buffer.byteLength;
        const gltf = await loader.parseAsync(buffer, base);
        gltf.scene.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          object.geometry.computeVertexNormals();
          object.material = material;
          object.frustumCulled = false;
          object.castShadow = true;
          object.receiveShadow = true;
          triangles += (object.geometry.index?.count ?? 0) / 3;
        });
        group.add(gltf.scene);
      }
      if (cancelled) return;
      setManifest(loaded);
      setRoot(group);
      invalidate();
      const stats: ScanRoofsStats = {
        buildings: loaded.buildings,
        fitted: loaded.fitted,
        triangles: Math.round(triangles),
        bytes,
        loadMs: Math.round(performance.now() - started),
      };
      console.info(`[CityCut scan roofs] ${JSON.stringify(stats)}`);
    })().catch((error: unknown) => {
      console.error(`[CityCut scan roofs] ${error instanceof Error ? error.message : String(error)}`);
    });
    return () => {
      cancelled = true;
    };
  }, [baseUrl, center, onTerrain, invalidate]);

  return root ? <primitive object={root} /> : null;
}
