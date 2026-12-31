import { useState, useSyncExternalStore } from "react";
import { googleTilesState, saveGoogleKey, subscribeGoogleTiles } from "../lib/googleTilesStore";

export function GoogleTilesOverlay() {
  const { apiKey, error, credits } = useSyncExternalStore(subscribeGoogleTiles, googleTilesState);
  const [draft, setDraft] = useState("");
  return (
    <div className="google-3d-overlay">
      {!apiKey || error ? (
        <div className="google-3d-key">
          <span>{error ? `Google 3D did not load: ${error}` : "Google 3D needs a Map Tiles API key. It stays in this browser."}</span>
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Google Maps API key"
            aria-label="Google Maps API key"
            type="password"
          />
          <button type="button" onClick={() => draft.trim() && saveGoogleKey(draft.trim())}>
            Use key
          </button>
        </div>
      ) : null}
      {credits.length > 0 ? (
        <div className="google-3d-credits">
          {credits.map((credit, index) =>
            credit.type === "image" ? (
              <img key={index} src={String(credit.value)} alt="Google" />
            ) : (
              <span key={index}>{String(credit.value)}</span>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
