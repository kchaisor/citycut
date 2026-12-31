import { analysisCardCollapsed } from "../../lib/analysisCards";
import { getColour } from "../../lib/colours";
import { OPEN_REACH_OPTIONS_M, formatArea } from "../../lib/openSpace";
import { OPEN_BAND_KEYS } from "../OpenSpacePlanOverlay";
import { AnalysisHudCard } from "./AnalysisHudCard";
import type { ModelPageViewModel } from "./useModelPage";

function bandLabel(fromM2: number, toM2: number | null): string {
  if (fromM2 === 0 && toM2 !== null) return `Under ${toM2.toLocaleString("en-AU")} m²`;
  if (toM2 === null) return `Over ${fromM2.toLocaleString("en-AU")} m²`;
  return `${fromM2.toLocaleString("en-AU")}–${toM2.toLocaleString("en-AU")} m²`;
}

export function OpenSpaceHudCard({ vm }: { vm: ModelPageViewModel }) {
  const { analysisCardOpen, toggleAnalysisCard, openSpace, tab } = vm;
  const { result, reachM, picking, spot } = openSpace;
  return (
    <AnalysisHudCard
      kind="open"
      title="Open space"
      label="Open space panel"
      className="open-space-card"
      meta={spot ? `${formatArea(spot.areaM2)} · ${reachM} m` : `${reachM} m reach`}
      collapsed={analysisCardCollapsed(analysisCardOpen, "open")}
      onToggle={() => toggleAnalysisCard("open")}
    >
      <p className="ac-hint">
        {tab !== "drawing"
          ? "Open Drawing to see the heatmap."
          : "How much open space you can see from each spot, at eye level."}
      </p>
      <dl className="ac-kv">
        <dt>Reach</dt>
        <dd>
          <div className="ac-pills" role="group" aria-label="Reach">
            {OPEN_REACH_OPTIONS_M.map((m) => (
              <button
                key={m}
                type="button"
                className={reachM === m ? "ac-seg-btn is-ink" : "ac-seg-btn"}
                aria-pressed={reachM === m}
                onClick={() => openSpace.setReachM(m)}
              >
                {m} m
              </button>
            ))}
          </div>
        </dd>
      </dl>
      {result && result.points.length > 0 ? (
        <div className="ac-section">
          <span className="walk-big open-space-big">
            <span className="mono">{Math.round(result.headlineShare * 100)}%</span> of open ground sees over{" "}
            {formatArea(result.headlineM2)}
          </span>
          {result.best ? <p className="ac-note">Most open spot: {formatArea(result.best.areaM2)}.</p> : null}
          <ul className="walk-legend sky-legend" aria-label="Open space bands">
            {result.bands.map((band, i) => (
              <li key={i}>
                <span className="walk-swatch" style={{ background: getColour(OPEN_BAND_KEYS[i]!) }} aria-hidden="true" />
                <span>{bandLabel(band.fromM2, band.toM2)}</span>
                <span className="mono">{Math.round(band.share * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      ) : result ? (
        <p className="ac-hint">No open ground in this cut.</p>
      ) : null}
      <div className="ac-seg ac-seg-2" role="group" aria-label="Spot">
        <button
          type="button"
          className={picking ? "ac-seg-btn is-on" : "ac-seg-btn"}
          aria-pressed={picking}
          disabled={tab !== "drawing"}
          onClick={() => openSpace.setPicking(!picking)}
        >
          <span>{picking ? "Click the ground…" : "Pick a spot"}</span>
        </button>
        <button type="button" className="ac-seg-btn" disabled={!spot && !picking} onClick={() => openSpace.reset()}>
          <span>Reset</span>
        </button>
      </div>
      {spot ? (
        <dl className="ac-kv" aria-label="Picked spot">
          <dt>Sees</dt>
          <dd className="mono">{formatArea(spot.areaM2)}</dd>
          <dt>Farthest</dt>
          <dd className="mono">{Math.round(spot.farthestM)} m</dd>
        </dl>
      ) : null}
      <div className="ac-section">
        <p className="ac-note">
          Isovists after Benedikt (1979): 72 sight lines from points every {result?.stepM ?? 5} m, stopped by buildings at
          any height. Trees, fences and level changes are ignored. Sight lines that leave the cut count as open, so spots
          near the edge read more open than they may be. Buildings: as in the cut.
        </p>
      </div>
    </AnalysisHudCard>
  );
}
