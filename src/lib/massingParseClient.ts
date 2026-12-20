import type { ParsedMassing } from "./massingImport";
import type { MassingParseMessage, MassingParseRequest } from "./massingParse.worker";

export type MassingParseResult = { parsed: ParsedMassing; bytes: ArrayBuffer };

export class MassingParseError extends Error {
  constructor(
    message: string,
    readonly known: boolean,
    readonly bytes: ArrayBuffer,
  ) {
    super(message);
  }
}

type Pending = { resolve: (result: MassingParseResult) => void; reject: (err: unknown) => void };

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();

function startWorker(): Worker | null {
  if (typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL("./massingParse.worker.ts", import.meta.url), { type: "module" });
  } catch {
    return null;
  }
  worker.onmessage = (event: MessageEvent<MassingParseMessage>) => {
    const message = event.data;
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (message.type === "done") entry.resolve({ parsed: message.parsed, bytes: message.bytes });
    else entry.reject(new MassingParseError(message.message, message.known, message.bytes));
  };
  worker.onerror = () => {
    for (const entry of pending.values()) entry.reject(new Error("Massing parser stopped."));
    pending.clear();
    worker?.terminate();
    worker = null;
  };
  return worker;
}

async function parseOnPage(bytes: ArrayBuffer, fileName: string): Promise<MassingParseResult> {
  const [{ parseMassing3dm, MassingImportError }, { loadRhino }] = await Promise.all([
    import("./massingImport"),
    import("./rhinoLoader"),
  ]);
  try {
    return { parsed: parseMassing3dm(await loadRhino(), new Uint8Array(bytes), fileName), bytes };
  } catch (err) {
    const known = err instanceof MassingImportError;
    throw new MassingParseError(known ? (err as Error).message : "This .3dm could not be read.", known, bytes);
  }
}

export function parseMassingFile(bytes: ArrayBuffer, fileName: string): Promise<MassingParseResult> {
  const active = startWorker();
  if (!active) return parseOnPage(bytes, fileName);
  const id = nextId++;
  return new Promise<MassingParseResult>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    const request: MassingParseRequest = { id, bytes, fileName };
    active.postMessage(request, [bytes]);
  });
}
