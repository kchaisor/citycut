export type GoogleCredit = { type: string; value: unknown };

export type GoogleTilesState = { apiKey: string; error: string | null; credits: GoogleCredit[] };

export const GOOGLE_KEY_STORAGE = "citycut.googleMapsKey";

function readKey(): string {
  try {
    return window.localStorage.getItem(GOOGLE_KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

let state: GoogleTilesState = { apiKey: typeof window === "undefined" ? "" : readKey(), error: null, credits: [] };
const changes = new EventTarget();

export function googleTilesState(): GoogleTilesState {
  return state;
}

export function updateGoogleTiles(patch: Partial<GoogleTilesState>): void {
  state = { ...state, ...patch };
  changes.dispatchEvent(new Event("change"));
}

export function subscribeGoogleTiles(listener: () => void): () => void {
  changes.addEventListener("change", listener);
  return () => changes.removeEventListener("change", listener);
}

export function saveGoogleKey(value: string): void {
  try {
    window.localStorage.setItem(GOOGLE_KEY_STORAGE, value);
  } catch {
    updateGoogleTiles({ error: "This browser would not save the key." });
    return;
  }
  updateGoogleTiles({ apiKey: value, error: null });
}
