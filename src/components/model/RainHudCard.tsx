import { analysisCardCollapsed } from "../../lib/analysisCards";
import { getColour } from "../../lib/colours";
import { POOL_TOP, STORM_OPTIONS_MM } from "../../lib/cloudburst";
import { segmentDistance } from "../../lib/windObstacleModel";
import type { Pt, RoadFeat } from "../../types";
import { RAIN_DEPTH_KEYS, RAIN_FLOW_KEYS } from "../RainPlanOverlay";
import { AnalysisHudCard } from "./AnalysisHudCard";
import type { ModelPageViewModel } from "./useModelPage";

const STORM_LABELS: Record<number, string> = { 25: "Heavy shower", 50: "Downpour", 100: "Cloudburst" };
const DEPTH_LABELS = ["Under 0.1 m", "0.1–0.3 m", "Over 0.3 m"];
const FLOW_LABELS = ["Small", "Medium", "Large", "Largest"];

function nearestStreet(roads: readonly RoadFeat[], at: Pt): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const road of roads) {
    if (!road.name) continue;
    for (let i = 0; i < road.line.length - 1; i++) {
      const d = segmentDistance(at, road.line[i]!, road.line[i + 1]!);
      if (d < bestD) {
        bestD = d;
        best = road.name;
      }
    }
  }
  return best;
}

export function RainHudCard({ vm }: { vm: ModelPageViewModel }) {
  const { analysisCardOpen, toggleAnalysisCard, rain, tab, displayModel } = vm;
  const { result, stormMm, site, picking } = rain;
  const pools = result?.pools ?? [];
  const deepest = pools.reduce((m, p) => Math.max(m, p.maxDepthM), 0);
  return (
    <AnalysisHudCard
      kind="rain"
      title="Rain"
      label="Cloudburst rain panel"
      className="rain-card"
      meta={`${stormMm} mm in 1 h`}
      collapsed={analysisCardCollapsed(analysisCardOpen, "rain")}
      onToggle={() => toggleAnalysisCard("rain")}
    >
      <p className="ac-hint">
        {tab !== "drawing" ? "Open Drawing to see where the rain runs and pools." : "Where a storm runs over the ground and where it pools."}
      </p>
      <dl className="ac-kv">
        <dt>Storm</dt>
        <dd>
          <div className="ac-pills" role="group" aria-label="Storm size">
            {STORM_OPTIONS_MM.map((mm) => (
              <button
                key={mm}
                type="button"
                className={stormMm === mm ? "ac-seg-btn is-ink" : "ac-seg-btn"}
                aria-pressed={stormMm === mm}
                title={STORM_LABELS[mm]}
                onClick={() => rain.setStormMm(mm)}
              >
                {mm} mm
              </button>
            ))}
          </div>
        </dd>
      </dl>
      {rain.noTerrain ? <p className="ac-hint">No ground heights for this cut.</p> : null}
      {rain.computing ? (
        <p className="ac-hint" role="status">
          Running the rain…
        </p>
      ) : null}
      {result ? (
        <div className="ac-section">
          <span className="walk-big rain-big">
            {pools.length === 0 ? "No pools" : `${pools.length} pool${pools.length === 1 ? "" : "s"}, deepest ${deepest.toFixed(1)} m`}
          </span>
          {pools.length > 0 ? (
            <ul className="protect-list rain-list" aria-label="Largest pools">
              {pools.slice(0, POOL_TOP).map((pool, index) => (
                <li key={index}>
                  <span className="walk-swatch" style={{ background: getColour(RAIN_DEPTH_KEYS[2]!) }} aria-hidden="true" />
                  <span className="protect-name">{nearestStreet(displayModel.roads, pool.centre) ?? "Unnamed street"}</span>
                  <span className="mono">{Math.round(pool.areaM2)} m²</span>
                  <span className="mono">{pool.maxDepthM.toFixed(2)} m</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {result ? (
        <div className="ac-section">
          <span className="ac-kicker">Your site</span>
          <div className="ac-seg" role="group" aria-label="Pick a site">
            <button
              type="button"
              className={picking ? "ac-seg-btn is-on" : "ac-seg-btn"}
              aria-pressed={picking}
              disabled={tab !== "drawing"}
              onClick={() => rain.setPicking(!picking)}
            >
              <span>{picking ? "Click a building…" : "Pick a building"}</span>
            </button>
          </div>
          {site ? (
            <p className="ac-note">
              {!site.onFlow && !site.pool
                ? "No flow path or pool within 10 m."
                : [
                    site.onFlow ? "A flow path runs past it." : "No flow path within 10 m.",
                    site.pool
                      ? `Nearest pool ${Math.round(site.pool.distM)} m away, ${site.pool.depthM.toFixed(1)} m deep.`
                      : "No pool within 50 m.",
                  ].join(" ")}
            </p>
          ) : null}
        </div>
      ) : null}
      {result ? (
        <div className="ac-section">
          <span className="ac-kicker">Flow</span>
          <ul className="walk-legend" aria-label="Flow">
            {RAIN_FLOW_KEYS.map((key, step) => (
              <li key={key}>
                <span className="walk-swatch" style={{ background: getColour(key) }} aria-hidden="true" />
                <span>{FLOW_LABELS[step]}</span>
              </li>
            ))}
          </ul>
          <span className="ac-kicker">Pool depth</span>
          <ul className="walk-legend" aria-label="Pool depth">
            {RAIN_DEPTH_KEYS.map((key, step) => (
              <li key={key}>
                <span className="walk-swatch" style={{ background: getColour(key) }} aria-hidden="true" />
                <span>{DEPTH_LABELS[step]}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="ac-section">
        <p className="ac-note">
          Indicative only. No drains, pipes or soaking in, so it shows the worst case. Water that reaches the cut edge
          leaves the map. Ground: {displayModel.terrain?.source ?? "none"}. Buildings: Overture.
        </p>
      </div>
    </AnalysisHudCard>
  );
}
