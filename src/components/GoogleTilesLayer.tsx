import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { TilesRenderer } from "3d-tiles-renderer/three";
import { GLTFExtensionsPlugin, GoogleCloudAuthPlugin, ReorientationPlugin } from "3d-tiles-renderer/plugins";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import type { LonLat } from "../types";
import { squareClipPlanes } from "./PhotoMeshLayer";
import { googleTilesState, subscribeGoogleTiles, updateGoogleTiles } from "../lib/googleTilesStore";

const GROUND_PROBES = 5;
const PROBE_TOP_Y = 2000;
const DRACO_DECODER_PATH = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

function lowestGroundY(root: THREE.Object3D, sideM: number): number | null {
  const raycaster = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  let lowest = Infinity;
  for (let i = 0; i < GROUND_PROBES; i++) {
    for (let j = 0; j < GROUND_PROBES; j++) {
      const x = ((i + 0.5) / GROUND_PROBES - 0.5) * sideM * 0.8;
      const z = ((j + 0.5) / GROUND_PROBES - 0.5) * sideM * 0.8;
      raycaster.set(new THREE.Vector3(x, PROBE_TOP_Y, z), down);
      const hit = raycaster.intersectObject(root, true)[0];
      if (hit) lowest = Math.min(lowest, hit.point.y);
    }
  }
  return Number.isFinite(lowest) ? lowest : null;
}

export function GoogleTilesLayer({
  center,
  sideM,
  groundY,
  city,
}: {
  center: LonLat;
  sideM: number;
  groundY: number;
  city: THREE.Object3D;
}) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const apiKey = useSyncExternalStore(subscribeGoogleTiles, () => googleTilesState().apiKey);
  const failed = useSyncExternalStore(subscribeGoogleTiles, () => googleTilesState().error !== null);
  const clipPlanes = useMemo(() => squareClipPlanes(sideM), [sideM]);

  const tiles = useMemo(() => {
    if (!apiKey) return null;
    const renderer = new TilesRenderer();
    renderer.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: apiKey, autoRefreshToken: true }));
    const draco = new DRACOLoader().setDecoderPath(DRACO_DECODER_PATH);
    renderer.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
    renderer.registerPlugin(
      new ReorientationPlugin({ lat: THREE.MathUtils.degToRad(center.lat), lon: THREE.MathUtils.degToRad(center.lon), up: "+y", recenter: true }),
    );
    return renderer;
  }, [apiKey, center.lat, center.lon]);

  useEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);

  useEffect(() => {
    if (!tiles || failed) return;
    const hidden: THREE.Object3D[] = [];
    for (const child of city.children) {
      if (child.name === "BasePlinth" || child.name === "GroundEdge" || !child.visible) continue;
      child.visible = false;
      hidden.push(child);
    }
    invalidate();
    return () => {
      hidden.forEach((child) => (child.visible = true));
      invalidate();
    };
  }, [city, tiles, failed, invalidate]);

  useEffect(() => {
    if (!tiles) return;
    let aligned = false;
    let requests = 0;
    const onModel = ({ scene }: { scene: THREE.Object3D }) => {
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.clippingPlanes = clipPlanes;
      });
      invalidate();
    };
    const onLoadEnd = () => {
      updateGoogleTiles({ credits: tiles.getAttributions().slice() });
      if (aligned) return;
      const ground = lowestGroundY(tiles.group, sideM);
      if (ground === null) return;
      tiles.group.position.y += groundY - ground;
      tiles.group.updateMatrixWorld(true);
      aligned = true;
      invalidate();
    };
    const onError = ({ error: loadError, url }: { error: Error; url: string | URL }) => {
      if (String(url).includes("root.json")) updateGoogleTiles({ error: loadError.message });
    };
    const onRoot = () => {
      requests += 1;
      console.info(`[CityCut Google 3D] root tileset requests this session: ${requests}`);
    };
    const redraw = () => invalidate();
    tiles.addEventListener("needs-update", redraw);
    tiles.addEventListener("load-model", onModel);
    tiles.addEventListener("tiles-load-end", onLoadEnd);
    tiles.addEventListener("load-error", onError);
    tiles.addEventListener("load-root-tileset", onRoot);
    return () => {
      tiles.removeEventListener("needs-update", redraw);
      tiles.removeEventListener("load-model", onModel);
      tiles.removeEventListener("tiles-load-end", onLoadEnd);
      tiles.removeEventListener("load-error", onError);
      tiles.removeEventListener("load-root-tileset", onRoot);
      tiles.dispose();
    };
  }, [tiles, clipPlanes, sideM, groundY, invalidate]);

  useFrame(() => {
    if (!tiles) return;
    tiles.setCamera(camera);
    tiles.setResolutionFromRenderer(camera, gl);
    camera.updateMatrixWorld();
    tiles.update();
  });

  return (
    <>
      {tiles && !failed ? <primitive object={tiles.group} /> : null}
    </>
  );
}
