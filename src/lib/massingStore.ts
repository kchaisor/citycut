import type { LonLat } from "../types";
import {
  buildingGroupingNote,
  LEGACY_SINGLE_BUILDING_NOTE,
  normaliseMassingColour,
  wholeFileBuildings,
} from "./massingBuildings";
import type {
  ImportedMassing,
  ImportedMassingBuilding,
  MassingPlacement,
  MassingPlacementMode,
  ParsedMassing,
} from "./massingImport";

const DB_NAME = "citycut-massing";
const STORE = "models";

export type StoredMassingBuildingState = {
  id: string;
  visible: boolean;
  colour?: string;
};

export type StoredMassing = {
  id: string;
  cutKey: string;
  name: string;
  bytes: ArrayBuffer;
  mode: MassingPlacementMode;
  placement: MassingPlacement;
  visible: boolean;
  colour?: string;
  buildings?: StoredMassingBuildingState[];
  addedAt: string;
};

export function storedBuildingState(buildings: ImportedMassingBuilding[]): StoredMassingBuildingState[] {
  return buildings.map(({ id, visible, colour }) => ({ id, visible, ...(colour ? { colour } : {}) }));
}

function storedBuildings(
  parsed: ParsedMassing,
  row: Pick<StoredMassing, "name" | "buildings">,
): Pick<ImportedMassing, "buildings" | "notes"> {
  if (!Array.isArray(row.buildings)) {
    const groupingNote = buildingGroupingNote(parsed.buildings);
    return {
      buildings: wholeFileBuildings(parsed, row.name),
      notes: [...parsed.notes.filter((note) => note !== groupingNote), LEGACY_SINGLE_BUILDING_NOTE],
    };
  }
  const saved = new Map(row.buildings.map((entry) => [entry.id, entry]));
  return {
    notes: parsed.notes,
    buildings: parsed.buildings.map((building) => {
      const state = saved.get(building.id);
      const colour = normaliseMassingColour(state?.colour);
      return { ...building, visible: state?.visible !== false, ...(colour ? { colour } : {}) };
    }),
  };
}

export function importedMassingFromStored(
  parsed: ParsedMassing,
  row: Omit<StoredMassing, "cutKey" | "addedAt">,
): ImportedMassing {
  const colour = normaliseMassingColour(row.colour);
  return {
    ...parsed,
    id: row.id,
    name: row.name,
    fileBytes: row.bytes.byteLength,
    mode: row.mode,
    placement: row.placement,
    visible: row.visible !== false,
    ...(colour ? { colour } : {}),
    ...storedBuildings(parsed, row),
  };
}

export function massingCutKey(center: LonLat): string {
  return `${center.lat.toFixed(5)},${center.lon.toFixed(5)}`;
}

const BYTES_STORE = "bytes";
const DB_VERSION = 2;

type StoredMassingMeta = Omit<StoredMassing, "bytes"> & { fileBytes: number };

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      const tx = request.transaction!;
      const models = event.oldVersion < 1 ? db.createObjectStore(STORE, { keyPath: "id" }) : tx.objectStore(STORE);
      if (event.oldVersion < 1) models.createIndex("cutKey", "cutKey");
      if (!db.objectStoreNames.contains(BYTES_STORE)) {
        const bytes = db.createObjectStore(BYTES_STORE, { keyPath: "id" });
        const cursorRequest = models.openCursor();
        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result;
          if (!cursor) return;
          const { bytes: data, ...meta } = cursor.value as StoredMassing;
          if (data instanceof ArrayBuffer) {
            bytes.put({ id: meta.id, bytes: data });
            cursor.update({ ...meta, fileBytes: data.byteLength });
          }
          cursor.continue();
        };
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

function done<T>(request: IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

function committed(tx: IDBTransaction): Promise<boolean> {
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
    tx.onabort = () => resolve(false);
  });
}

export async function loadStoredMassingMeta(cutKey: string): Promise<StoredMassingMeta[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const rows = await done(db.transaction(STORE).objectStore(STORE).index("cutKey").getAll(cutKey));
    return ((rows ?? []) as StoredMassingMeta[]).sort((a, b) => a.addedAt.localeCompare(b.addedAt));
  } finally {
    db.close();
  }
}

export async function loadStoredMassingBytes(id: string): Promise<ArrayBuffer | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const row = (await done(db.transaction(BYTES_STORE).objectStore(BYTES_STORE).get(id))) as
      | { bytes?: unknown }
      | null
      | undefined;
    return row?.bytes instanceof ArrayBuffer ? row.bytes : null;
  } finally {
    db.close();
  }
}

export async function saveStoredMassing(row: StoredMassing): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  try {
    const tx = db.transaction([STORE, BYTES_STORE], "readwrite");
    const ok = committed(tx);
    const { bytes, ...meta } = row;
    tx.objectStore(BYTES_STORE).put({ id: row.id, bytes });
    tx.objectStore(STORE).put({ ...meta, fileBytes: bytes.byteLength });
    return await ok;
  } catch {
    return false;
  } finally {
    db.close();
  }
}

export async function updateStoredMassing(
  id: string,
  patch: Partial<Pick<StoredMassing, "mode" | "placement" | "visible" | "colour" | "buildings">>,
): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const store = db.transaction(STORE, "readwrite").objectStore(STORE);
    const row = (await done(store.get(id))) as StoredMassingMeta | null;
    if (row) await done(store.put({ ...row, ...patch }));
  } finally {
    db.close();
  }
}

export async function deleteStoredMassing(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([STORE, BYTES_STORE], "readwrite");
    const ok = committed(tx);
    tx.objectStore(STORE).delete(id);
    tx.objectStore(BYTES_STORE).delete(id);
    await ok;
  } finally {
    db.close();
  }
}
