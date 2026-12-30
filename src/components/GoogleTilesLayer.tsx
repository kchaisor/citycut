import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { TilesRenderer } from "3d-tiles-renderer/three";
import { GLTFExtensionsPlugin, GoogleCloudAuthPlugin, ReorientationPlugin } from "3d-tiles-renderer/plugins";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import type { LonLat } from "../types";
import { squareClipPlanes } from "./PhotoMeshLayer";
import { getColour } from "../lib/colours";
import { googleTilesState, subscribeGoogleTiles, updateGoogleTiles } from "../lib/googleTilesStore";

const GROUND_PROBES = 9;
const MIN_GROUND_HITS = 12;
const GROUND_PERCENTILE = 0.15;
const BELOW_BASE_M = 1;
const GROUND_UNDER_TILES_M = 2;
const GROUND_FILL_SEGMENTS = 64;
const PROBE_TOP_Y = 2000;
const GOOGLE_LOGO_URL = "https://www.gstatic.com/images/branding/googlelogo/svg/googlelogo_clr_74x24px.svg";
const DRACO_DECODER_PATH = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

function groundOffset(root: THREE.Object3D, sideM: number, groundAt: (x: number, z: number) => number): number | null {
  const raycaster = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const gaps: number[] = [];
  for (let i = 0; i < GROUND_PROBES; i++) {
    for (let j = 0; j < GROUND_PROBES; j++) {
      const x = ((i + 0.5) / GROUND_PROBES - 0.5) * sideM * 0.9;
      const z = ((j + 0.5) / GROUND_PROBES - 0.5) * sideM * 0.9;
      raycaster.set(new THREE.Vector3(x, PROBE_TOP_Y, z), down);
      const hit = raycaster.intersectObject(root, true)[0];
      if (hit) gaps.push(hit.point.y - groundAt(x, z));
    }
  }
  if (gaps.length < MIN_GROUND_HITS) return null;
  gaps.sort((p, q) => p - q);
  return gaps[Math.floor(gaps.length * GROUND_PERCENTILE)]!;
}

export function withSectionCap(material: THREE.Material, capColour: THREE.Color): void {
  material.side = THREE.DoubleSide;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.sectionCap = { value: capColour };
    shader.fragmentShader = `uniform vec3 sectionCap;\n${shader.fragmentShader}`.replace(
      "#include <dithering_fragment>",
      "#include <dithering_fragment>\n  if (!gl_FrontFacing) gl_FragColor = vec4(sectionCap, 1.0);",
    );
  };
  material.customProgramCacheKey = () => "google-section-cap";
  material.needsUpdate = true;
}

function groundFill(sideM: number, groundAt: (x: number, z: number) => number, colour: string): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(sideM, sideM, GROUND_FILL_SEGMENTS, GROUND_FILL_SEGMENTS);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position!;
  for (let i = 0; i < position.count; i++) {
    position.setY(i, groundAt(position.getX(i), position.getZ(i)) - GROUND_UNDER_TILES_M);
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: colour }));
}

export function GoogleTilesLayer({
  center,
  sideM,
  groundY,
  groundAt,
  city,
}: {
  center: LonLat;
  sideM: number;
  groundY: number;
  groundAt: (x: number, z: number) => number;
  city: THREE.Object3D;
}) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const creditsKey = useRef("");
  const apiKey = useSyncExternalStore(subscribeGoogleTiles, () => googleTilesState().apiKey);
  const failed = useSyncExternalStore(subscribeGoogleTiles, () => googleTilesState().error !== null);
  const clipPlanes = useMemo(
    () => [...squareClipPlanes(sideM), new THREE.Plane(new THREE.Vector3(0, 1, 0), -(groundY - BELOW_BASE_M))],
    [sideM, groundY],
  );
  const fill = useMemo(() => groundFill(sideM, groundAt, getColour("--ground-fill")), [sideM, groundAt]);
  useEffect(
    () => () => {
      fill.geometry.dispose();
      (fill.material as THREE.Material).dispose();
    },
    [fill],
  );
  const capColour = useMemo(() => new THREE.Color(getColour("--section-knife-poche")), []);

  const tiles = useMemo(() => {
    if (!apiKey) return null;
    const renderer = new TilesRenderer();
    renderer.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: apiKey, autoRefreshToken: true, logoUrl: GOOGLE_LOGO_URL }));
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
        for (const material of materials) {
          material.clippingPlanes = clipPlanes;
          withSectionCap(material, capColour);
        }
      });
      invalidate();
    };
    const onLoadEnd = () => {
      if (aligned) return;
      const offset = groundOffset(tiles.group, sideM, groundAt);
      if (offset === null) return;
      tiles.group.position.y -= offset;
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
  }, [tiles, clipPlanes, capColour, sideM, groundAt, invalidate]);

  useFrame(() => {
    if (!tiles) return;
    tiles.setCamera(camera);
    tiles.setResolutionFromRenderer(camera, gl);
    camera.updateMatrixWorld();
    tiles.update();
    const credits = tiles.getAttributions().map(({ type, value }) => ({ type, value }));
    const key = JSON.stringify(credits);
    if (key !== creditsKey.current) {
      creditsKey.current = key;
      updateGoogleTiles({ credits });
    }
  });

  return (
    <>
      {tiles && !failed ? <primitive object={tiles.group} /> : null}
      {tiles && !failed ? <primitive object={fill} /> : null}
    </>
  );
}
