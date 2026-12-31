import { analysisCardCollapsed } from "../../lib/analysisCards";
import { getColour } from "../../lib/colours";
import { DEPTH_STEPS_M, POOL_TOP, STORM_OPTIONS_MM, STREET_TOP, depthStep } from "../../lib/cloudburst";
import { segmentDistance } from "../../lib/windObstacleModel";
import type { Pt, RoadFeat } from "../../types";
import { RAIN_DEPTH_KEYS } from "../RainPlanOverlay";
import { AnalysisHudCard } from "./AnalysisHudCard";
import type { ModelPageViewModel } from "./useModelPage";

const STORM_LABELS: Record<number, string> = { 25: "Heavy shower", 50: "Downpour", 100: "Cloudburst" };
const BAND_LABELS = ["Nuisance", "Hard to walk through", "Unsafe for small cars", "Unsafe for cars and people"];
const BAND_RANGES = [
  `Under ${DEPTH_STEPS_M[0]} m`,
  `${DEPTH_STEPS_M[0]}–${DEPTH_STEPS_M[1]} m`,
  `${DEPTH_STEPS_M[1]}–${DEPTH_STEPS_M[2]} m`,
  `Over ${DEPTH_STEPS_M[2]} m`,
];

const number = (value: number) => Math.round(value).toLocaleString("en-AU");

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
  const real = (result?.pools ?? []).filter((p) => !p.likelyFalse);
  const falseCount = (result?.pools.length ?? 0) - real.length;
  const bandCounts = BAND_LABELS.map((_, band) => real.filter((p) => depthStep(p.maxDepthM) === band).length);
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
        {tab !== "drawing" ? "Open Drawing to see where the rain runs and pools." : "How a storm divides across the cut, and what reaches your site."}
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
            <dl className="ac-kv rain-site" aria-label="Your site">
              <dt>Drains to it</dt>
              <dd className="mono">{number(site.catchmentM2)} m²</dd>
              <dt>Arrives</dt>
              <dd className="mono">{number(site.arrivesM3)} m³</dd>
              <dt>Depth beside</dt>
              <dd>
                {site.depthM !== null
                  ? `${site.depthM.toFixed(1)} m, ${BAND_LABELS[depthStep(site.depthM)]!.toLowerCase()}`
                  : site.onFlow
                    ? "No pool, on a flow path"
                    : "Dry"}
              </dd>
              <dt>Wet edges</dt>
              <dd>{site.wetEdges.length > 0 ? site.wetEdges.map((edge) => edge.facing).join(", ") : "None"}</dd>
              <dt>Flood overlay</dt>
              <dd>
                {rain.flood === null
                  ? "Loading"
                  : !rain.flood.ok
                    ? "Couldn't load"
                    : rain.siteFlooded
                      ? `Inside, ${rain.flood.label}`
                      : "Outside"}
              </dd>
              <dt>Store roof</dt>
              <dd className="mono">{number(site.roofStoreM3)} m³</dd>
              <dt>Ground</dt>
              <dd>{displayModel.terrain?.source ?? "none"}</dd>
            </dl>
          ) : null}
        </div>
      ) : null}
      {result && result.streets.length > 0 ? (
        <div className="ac-section">
          <span className="ac-kicker">Streets carrying the most water</span>
          <ol className="through-top" aria-label="Streets carrying the most water">
            {result.streets.slice(0, STREET_TOP).map((street) => (
              <li key={street.name}>
                <span>{street.name}</span>
                <span className="mono">
                  {number(street.areaM2)} m² · {number(street.volumeM3)} m³
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
      {result ? (
        <div className="ac-section">
          <span className="ac-kicker">Pools</span>
          <ul className="walk-legend" aria-label="Pools by depth">
            {BAND_LABELS.map((label, band) => (
              <li key={label}>
                <span className="walk-swatch" style={{ background: getColour(RAIN_DEPTH_KEYS[band]!) }} aria-hidden="true" />
                <span>{label}</span>
                <span className="mono">{bandCounts[band]}</span>
              </li>
            ))}
          </ul>
          {real.length > 0 ? (
            <ul className="protect-list rain-list" aria-label="Largest pools">
              {real.slice(0, POOL_TOP).map((pool) => (
                <li key={pool.id}>
                  <span
                    className="walk-swatch"
                    style={{ background: getColour(RAIN_DEPTH_KEYS[depthStep(pool.maxDepthM)]!) }}
                    aria-hidden="true"
                  />
                  <span className="protect-name">{nearestStreet(displayModel.roads, pool.centre) ?? "Unnamed street"}</span>
                  <span className="mono">{number(pool.areaM2)} m²</span>
                  <span className="mono">{pool.maxDepthM.toFixed(1)} m</span>
                </li>
              ))}
            </ul>
          ) : null}
          {falseCount > 0 ? (
            <p className="ac-note">
              {falseCount} likely false pool{falseCount === 1 ? "" : "s"} left out: walled in by buildings, or deep pits in
              the ground data.
            </p>
          ) : null}
        </div>
      ) : null}
      {result ? (
        <div className="ac-section">
          <span className="ac-kicker">Legend</span>
          <ul className="walk-legend" aria-label="Legend">
            <li>
              <span className="walk-swatch" style={{ background: getColour("--rain-catchment") }} aria-hidden="true" />
              <span>Area draining to your site</span>
            </li>
            <li>
              <span className="walk-swatch" style={{ background: getColour("--rain-flow-3") }} aria-hidden="true" />
              <span>Main flows in, thicker is more</span>
            </li>
            <li>
              <span className="walk-swatch" style={{ background: getColour("--rain-flow-2") }} aria-hidden="true" />
              <span>Where it goes next, or the top streets before a pick</span>
            </li>
            {BAND_RANGES.map((range, band) => (
              <li key={range}>
                <span className="walk-swatch" style={{ background: getColour(RAIN_DEPTH_KEYS[band]!) }} aria-hidden="true" />
                <span className="mono">{range}</span>
              </li>
            ))}
            <li>
              <span className="walk-swatch" style={{ background: getColour("--rain-site") }} aria-hidden="true" />
              <span>Your site</span>
            </li>
            <li>
              <span className="walk-swatch" style={{ background: getColour("--rain-wet") }} aria-hidden="true" />
              <span>Wet edge: keep entries off it or raise them</span>
            </li>
            <li>
              <span className="walk-swatch" style={{ background: getColour("--rain-flood") }} aria-hidden="true" />
              <span>{rain.flood?.label ?? "Official flood overlay"}</span>
            </li>
          </ul>
        </div>
      ) : null}
      <div className="ac-section">
        <p className="ac-note">
          Indicative only. No drains, pipes, soaking in or water speed, so it shows the worst case. Water that reaches the cut edge
          leaves the map. Depth bands follow the Australian flood hazard depth limits (H1 to H3). Ground:{" "}
          {displayModel.terrain?.source ?? "none"}. Streets and buildings: Overture. Floor levels need the flood level from the council or Melbourne Water, not this map.
          {rain.flood?.ok ? ` Flood overlay: ${rain.flood.attribution}.` : ""}
        </p>
      </div>
    </AnalysisHudCard>
  );
}
