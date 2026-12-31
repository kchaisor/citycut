import * as THREE from "three";

const CLICK_MAX_PX = 5;

export function buildingIdFromIntersection(intersection: THREE.Intersection): number | null {
  const object = intersection.object as THREE.Mesh;
  if (object.userData.buildingId != null) return Number(object.userData.buildingId);
  const byGroup = object.userData.buildingIdByGroup as number[] | undefined;
  if (!byGroup?.length || intersection.faceIndex == null) return null;
  const geometry = object.geometry as THREE.BufferGeometry;
  const groups = geometry.groups;
  if (!groups?.length) return byGroup[0] ?? null;
  const faceStart = intersection.faceIndex * 3;
  for (let index = 0; index < groups.length; index++) {
    const group = groups[index]!;
    if (faceStart >= group.start && faceStart < group.start + group.count) {
      return byGroup[index] ?? null;
    }
  }
  return null;
}

function firstScenePoint(raycaster: THREE.Raycaster, root: THREE.Object3D): THREE.Vector3 | null {
  for (const hit of raycaster.intersectObject(root, true)) {
    let object: THREE.Object3D | null = hit.object;
    let skip = !(hit.object as THREE.Mesh).isMesh;
    while (object && !skip) {
      if (object.name === "ImportedMassing" || object.userData.noScenePick) skip = true;
      object = object.parent;
    }
    if (!skip) return hit.point.clone();
  }
  return null;
}

export function attachScenePointHover(
  canvas: HTMLCanvasElement,
  camera: THREE.Camera,
  root: THREE.Object3D,
  onHover: (point: THREE.Vector3 | null) => void,
): () => void {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let frame = 0;
  let last: PointerEvent | null = null;
  function run() {
    frame = 0;
    const event = last;
    if (!event) return;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    onHover(firstScenePoint(raycaster, root));
  }
  function onMove(event: PointerEvent) {
    if (event.pointerType !== "mouse" || event.buttons !== 0) return;
    last = event;
    if (!frame) frame = requestAnimationFrame(run);
  }
  function onLeave() {
    last = null;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    onHover(null);
  }
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  return () => {
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerleave", onLeave);
    if (frame) cancelAnimationFrame(frame);
  };
}

export function attachScenePointPick(
  canvas: HTMLCanvasElement,
  camera: THREE.Camera,
  root: THREE.Object3D,
  onPoint: (point: THREE.Vector3) => void,
): () => void {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downX = 0;
  let downY = 0;
  function onPointerDown(event: PointerEvent) {
    downX = event.clientX;
    downY = event.clientY;
  }
  function onPointerUp(event: PointerEvent) {
    if (event.button !== 0) return;
    if (Math.hypot(event.clientX - downX, event.clientY - downY) > CLICK_MAX_PX) return;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const point = firstScenePoint(raycaster, root);
    if (point) onPoint(point);
  }
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  return () => {
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointerup", onPointerUp);
  };
}
