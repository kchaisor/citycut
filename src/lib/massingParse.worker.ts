import { MassingImportError, parseMassing3dm, type ParsedMassing } from "./massingImport";
import { withMassingEdges } from "./massingEdges";
import { loadRhino } from "./rhinoLoader";

export type MassingParseRequest = { id: number; bytes: ArrayBuffer; fileName: string };

export type MassingParseMessage =
  | { type: "done"; id: number; parsed: ParsedMassing; bytes: ArrayBuffer }
  | { type: "error"; id: number; message: string; known: boolean; bytes: ArrayBuffer };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<MassingParseRequest>) => void) | null;
  postMessage: (message: MassingParseMessage, transfer: Transferable[]) => void;
};

scope.onmessage = async (event: MessageEvent<MassingParseRequest>) => {
  const { id, bytes, fileName } = event.data;
  try {
    const rhino = await loadRhino();
    const parsed = withMassingEdges(parseMassing3dm(rhino, new Uint8Array(bytes), fileName));
    const transfer: Transferable[] = [parsed.positions.buffer, parsed.indices.buffer, bytes];
    if (parsed.edgePositions) transfer.push(parsed.edgePositions.buffer);
    scope.postMessage({ type: "done", id, parsed, bytes }, transfer);
  } catch (err) {
    const known = err instanceof MassingImportError;
    scope.postMessage(
      { type: "error", id, message: known ? (err as Error).message : "This .3dm could not be read.", known, bytes },
      [bytes],
    );
  }
};
