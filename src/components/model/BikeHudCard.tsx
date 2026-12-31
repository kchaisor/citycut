import { analysisCardCollapsed } from "../../lib/analysisCards";
import { BIKE_BREAK_MAX_M, BIKE_TYPES, BIKE_TYPE_LABELS } from "../../lib/bikeLinks";
import { getColour } from "../../lib/colours";
import { BIKE_COLOUR_KEYS } from "../BikePlanOverlay";
import { AnalysisHudCard } from "./AnalysisHudCard";
import type { ModelPageViewModel } from "./useModelPage";

function km(value: number): string {
  return value >= 10 ? value.toFixed(0) : value.toFixed(1);
}

export function BikeHudCard({ vm }: { vm: ModelPageViewModel }) {
  const { analysisCardOpen, toggleAnalysisCard, bikeLinks, tab } = vm;
  const { load } = bikeLinks;
  const ready = load.state === "ready" ? load : null;
  const share = ready?.result.mainRoadWithLaneShare ?? null;
  const meta = ready ? `${km(ready.result.totalKm)} km` : load.state === "loading" ? "Loading" : "Network";
  return (
    <AnalysisHudCard
      kind="bike"
      title="Bike links"
      label="Bike links panel"
      className="bike-card"
      meta={meta}
      collapsed={analysisCardCollapsed(analysisCardOpen, "bike")}
      onToggle={() => toggleAnalysisCard("bike")}
    >
      {tab !== "drawing" ? <p className="ac-hint">Open Drawing to see the bike network on the plan.</p> : null}
      {load.state === "loading" ? <p className="ac-hint">Loading bike paths and lanes in the cut…</p> : null}
      {load.state === "failed" ? (
        <div className="ac-section">
          <p className="ac-hint">{load.message}</p>
          <button type="button" className="ac-seg-btn" onClick={() => bikeLinks.retry()}>
            <span>Try again</span>
          </button>
        </div>
      ) : null}
      {ready ? (
        <>
          <div className="ac-section">
            <span className="walk-big mono">{km(ready.result.totalKm)} km of bike network in the cut</span>
            <div className="bike-bar" role="img" aria-label="Bike network by type">
              {BIKE_TYPES.map((type) =>
                ready.result.kmByType[type] > 0 ? (
                  <span
                    key={type}
                    className="bike-bar-part"
                    style={{ flexGrow: ready.result.kmByType[type], background: getColour(BIKE_COLOUR_KEYS[type]) }}
                  />
                ) : null,
              )}
            </div>
            <ul className="walk-legend" aria-label="Bike network types">
              {BIKE_TYPES.map((type) => (
                <li key={type} data-bike-type={type}>
                  <span className="walk-swatch" style={{ background: getColour(BIKE_COLOUR_KEYS[type]) }} aria-hidden="true" />
                  <span>{BIKE_TYPE_LABELS[type]}</span>
                  <span className="mono">{km(ready.result.kmByType[type])} km</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="ac-section">
            <span className="ac-kicker">Main roads</span>
            {share === null ? (
              <p className="ac-note">{ready.data.note ?? "No main roads in the cut."}</p>
            ) : (
              <>
                <span className="mono">
                  {Math.round(share * 100)}% of {km(ready.result.mainRoadKm)} km has a bike lane or path
                </span>
                <ul className="walk-legend" aria-label="Main roads">
                  <li>
                    <span className="walk-swatch" style={{ background: getColour("--bike-road-missing") }} aria-hidden="true" />
                    <span>Main road with no bike lane</span>
                  </li>
                </ul>
              </>
            )}
          </div>
          <div className="ac-section">
            <span className="ac-kicker">Breaks</span>
            <ul className="walk-legend" aria-label="Breaks">
              <li>
                <span className="walk-swatch" style={{ background: getColour("--bike-gap") }} aria-hidden="true" />
                <span className="mono">
                  {ready.result.breaks.length} {ready.result.breaks.length === 1 ? "break" : "breaks"} under {BIKE_BREAK_MAX_M} m
                </span>
              </li>
            </ul>
            <p className="ac-note">
              A break is a straight gap between the loose ends of two separate bike routes. Joining it would link them.
            </p>
          </div>
          {ready.data.note && share !== null ? <p className="ac-note">{ready.data.note}</p> : null}
          <div className="ac-section">
            {ready.data.credits.map((credit) => (
              <p key={credit} className="ac-note">
                {credit}
              </p>
            ))}
          </div>
        </>
      ) : null}
    </AnalysisHudCard>
  );
}
