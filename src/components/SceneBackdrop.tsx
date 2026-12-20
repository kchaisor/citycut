import { useEffect, useLayoutEffect, useRef } from "react";
import { events as createPointerEvents, useFrame, useThree } from "@react-three/fiber";
import type { EventManager, RootState } from "@react-three/fiber";
import * as THREE from "three";
import { themeColor } from "../lib/themeColor";

export function StudioSky({ colourTick, fallback }: { colourTick: number; fallback: string }) {
  const scene = useThree((state) => state.scene);
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    const previous = scene.background;
    scene.background = null;
    gl.setClearColor(new THREE.Color(themeColor("--viewport-bg", fallback)), 0);
    return () => {
      if (scene.background === null) scene.background = previous;
    };
  }, [scene, gl, colourTick, fallback]);
  return null;
}

export function ViewInset() {
  const gl = useThree((state) => state.gl);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const inset = useRef(0);
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    const fill = canvas.closest(".fill");
    const viewport = canvas.closest(".viewport");
    const left = fill && viewport ? fill.getBoundingClientRect().left - viewport.getBoundingClientRect().left : 0;
    const p = Math.max(0, Math.round(left));
    inset.current = p;
    gl.setSize(size.width + p, size.height, true);
    canvas.style.marginLeft = p ? `${-p}px` : "";
    invalidate();
  }, [gl, size.width, size.height, invalidate]);
  useFrame(({ camera, size: s }) => {
    const p = inset.current;
    const cam = camera as THREE.PerspectiveCamera | THREE.OrthographicCamera;
    const v = cam.view;
    if (!p) {
      if (v?.enabled) cam.clearViewOffset();
      return;
    }
    if (v?.enabled && v.fullWidth === s.width && v.fullHeight === s.height && v.offsetX === -p && v.width === s.width + p) return;
    cam.setViewOffset(s.width, s.height, -p, 0, s.width + p, s.height);
  });
  return null;
}

/** Pointer events against the full-width canvas, so raycasts match the offset projection. */
function isSectionKnifeGizmoHit(object: THREE.Object3D): boolean {
  let node: THREE.Object3D | null = object;
  while (node) {
    if (node.userData.sectionKnifeGizmoHit) return true;
    node = node.parent;
  }
  return false;
}

export function insetPointerEvents(store: Parameters<typeof createPointerEvents>[0]): EventManager<HTMLElement> {
  const base = createPointerEvents(store);
  return {
    ...base,
    compute(event: { offsetX: number; offsetY: number }, state: RootState) {
      const canvas = state.gl.domElement;
      const w = canvas.clientWidth || state.size.width;
      const h = canvas.clientHeight || state.size.height;
      state.pointer.set((event.offsetX / w) * 2 - 1, -(event.offsetY / h) * 2 + 1);
      state.raycaster.setFromCamera(state.pointer, state.camera);
    },
    filter(items, state) {
      const baseFiltered = base.filter ? base.filter(items, state) : items;
      const gizmoHits = baseFiltered.filter((hit) => isSectionKnifeGizmoHit(hit.object));
      return gizmoHits.length ? gizmoHits : baseFiltered;
    },
  };
}
