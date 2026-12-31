import type { CSSProperties } from "react";
import { analysisCardCollapsed } from "../../lib/analysisCards";
import { getColour } from "../../lib/colours";
import {
  JUNCTION_BENCHMARK_PER_KM2,
  PEDSHED_BENCHMARK,
  WALK_DISTANCE_BANDS,
  WALK_RADIUS_M,
  WALK_RADIUS_MIN_M,
  WALK_RADIUS_MAX_M,
  WALK_RADIUS_STEP_M,
  type WalkabilityResult,
} from "../../lib/walkability";
import { WALK_REACH_BANDS } from "../WalkPlanOverlay";
import { THROUGH_BANDS } from "../ThroughPlanOverlay";
import { ordinal, throughFace } from "../../lib/streetNetwork";
import { AnalysisHudCard } from "./AnalysisHudCard";
import type { ModelPageViewModel } from "./useModelPage";

const JUNCTION_SCALE_MAX = 200;

export function walkCardNote(result: WalkabilityResult | null, radiusM: number): string | null {
  if (!result) return null;
  if (result.status === "too-small") {
    return `The ${radiusM} m circle runs past the cut. Pick a smaller radius, or make the cut at least ${((radiusM * 2) / 1000).toFixed(1)} km a side.`;
  }
  if (result.status === "no-streets") return "No walkable streets in this cut.";
  if (result.status === "no-street-near-site") return "No street within 50 m of the site.";
  return null;
}

const DIAL_R = 44;
const DIAL_W = 10;

function dialPoint(t: number, r: number): [number, number] {
  const angle = Math.PI * (1 - Math.min(1, Math.max(0, t)));
  return [60 + Math.cos(angle) * r, 56 - Math.sin(angle) * r];
}

function dialArc(t: number): string {
  const [x0, y0] = dialPoint(0, DIAL_R);
  const [x1, y1] = dialPoint(t, DIAL_R);
  return `M${x0} ${y0} A${DIAL_R} ${DIAL_R} 0 0 1 ${x1} ${y1}`;
}

function Dial({ value, mark, label }: { value: number; mark: number; label: string }) {
  const [mx0, my0] = dialPoint(mark, DIAL_R - DIAL_W);
  const [mx1, my1] = dialPoint(mark, DIAL_R + DIAL_W);
  const [lx, ly] = dialPoint(mark, DIAL_R + DIAL_W + 6);
  return (
    <svg className="walk-dial" viewBox="-6 -12 132 76" role="img" aria-label={label}>
      <path d={dialArc(1)} fill="none" stroke={getColour("--walk-dial-track")} strokeWidth={DIAL_W} />
      {value > 0 ? <path d={dialArc(value)} fill="none" stroke={getColour("--walk-street")} strokeWidth={DIAL_W} /> : null}
      <line className="walk-dial-tick" x1={mx0} y1={my0} x2={mx1} y2={my1} />
      <text x={lx} y={ly} className="walk-dial-mark" textAnchor="start" dominantBaseline="central">
        {mark.toFixed(1)}
      </text>
      <text x={60} y={52} className="walk-dial-value" textAnchor="middle">
        {value.toFixed(2)}
      </text>
    </svg>
  );
}

function percent(share: number): string {
  const pct = share * 100;
  return pct >= 1 || pct === 0 ? `${Math.round(pct)}%` : "<1%";
}

const THROUGH_LABELS = ["Fewest routes", "Some", "Many", "Most routes"];

function ThroughSection({ vm }: { vm: ModelPageViewModel }) {
  const { walkability, tab } = vm;
  const { through, throughRadius, site } = walkability;
  const result = through.result;
  const face = result && site.kind === "building" ? throughFace(result, site.ring) : null;
  return (
    <div className="ac-section through-section">
      <span className="ac-kicker">Count routes across</span>
      <div className="ac-seg ac-seg-2" role="group" aria-label="Through-movement radius">
        {(
          [
            ["cut", "Whole cut"],
            ["circle", "Walk circle"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={throughRadius === value ? "ac-seg-btn is-on" : "ac-seg-btn"}
            aria-pressed={throughRadius === value}
            onClick={() => walkability.setThroughRadius(value)}
          >
            <span>{label}</span>
          </button>
        ))}
      </div>
      {through.counting ? (
        <p className="ac-hint mono" role="status">
          Counting routes {Math.round(through.progress * 100)}%
        </p>
      ) : null}
      {result && result.pairs === 0 ? <p className="ac-hint">No routes to count here.</p> : null}
      {result && result.top.length > 0 ? (
        <>
          <span className="ac-kicker">Top streets</span>
          <ol className="through-top" aria-label="Busiest streets">
            {result.top.map((street) => (
              <li key={street.label}>
                <span>{street.label}</span>
                <span className="mono">{percent(street.share)} of routes</span>
              </li>
            ))}
          </ol>
        </>
      ) : null}
      {result ? (
        <>
          <span className="ac-kicker">Your site</span>
          <p className="ac-note">
            {face
              ? `Faces ${face.label}, ${percent(face.share)} of routes, ${ordinal(face.rank)} of ${face.of} street pieces.`
              : site.kind === "building"
                ? "No counted street near this building."
                : tab === "drawing"
                  ? "Pick a building to see the street it faces."
                  : "Open Drawing and pick a building to see the street it faces."}
          </p>
          <ul className="walk-legend through-legend" aria-label="Route share">
            {THROUGH_BANDS.map((key, step) => (
              <li key={key}>
                <span className="walk-swatch" style={{ background: getColour(key) }} aria-hidden="true" />
                <span>{THROUGH_LABELS[step]}</span>
              </li>
            ))}
            <li>
              <span className="walk-swatch" style={{ background: getColour("--through-edge") }} aria-hidden="true" />
              <span>Edge, not counted</span>
            </li>
          </ul>
          <p className="ac-note">
            Shortest walks in metres between every pair of street ends{throughRadius === "circle" ? " in the walk circle" : ""}.
            Street shape only, no footfall counts.
          </p>
          <p className="ac-note">Routes that leave the cut are not counted, so streets near the edge read low.</p>
        </>
      ) : null}
    </div>
  );
}

function Meter({ value, max, mark, label }: { value: number; max: number; mark: number; label: string }) {
  const style = {
    "--walk-meter-fill": `${Math.min(1, value / max) * 100}%`,
    "--walk-meter-mark": `${Math.min(1, mark / max) * 100}%`,
  } as CSSProperties;
  return (
    <div className="walk-meter" style={style} role="img" aria-label={label}>
      <span className="walk-meter-fill" />
      <span className="walk-meter-mark" />
    </div>
  );
}

export function WalkHudCard({ vm }: { vm: ModelPageViewModel }) {
  const { analysisCardOpen, toggleAnalysisCard, walkability, tab } = vm;
  const { result, siteLabel, picking, site, radiusM, maxRadiusM } = walkability;
  const note = walkCardNote(result, radiusM);
  const radiusTop = Math.max(
    WALK_RADIUS_MIN_M,
    Math.min(WALK_RADIUS_MAX_M, Math.floor(maxRadiusM / WALK_RADIUS_STEP_M) * WALK_RADIUS_STEP_M),
  );
  const radiusTrack = {
    "--wind-streaks-fill": `${((radiusM - WALK_RADIUS_MIN_M) / (WALK_RADIUS_MAX_M - WALK_RADIUS_MIN_M)) * 100}%`,
  } as CSSProperties;
  const bandM = radiusM / WALK_DISTANCE_BANDS;
  const ready = result?.status === "ready" ? result : null;
  const threeWay = ready ? ready.junctions.filter((j) => j.ways === 3).length : 0;
  return (
    <AnalysisHudCard
      kind="walk"
      title="Walkability"
      label="Walkability panel"
      className="walk-card"
      meta={`${radiusM} m walk`}
      collapsed={analysisCardCollapsed(analysisCardOpen, "walk")}
      onToggle={() => toggleAnalysisCard("walk")}
    >
      <dl className="ac-kv">
        <dt>Site</dt>
        <dd>{siteLabel}</dd>
      </dl>
      <div className="ac-seg ac-seg-2" role="group" aria-label="Walk site">
        <button
          type="button"
          className={picking ? "ac-seg-btn is-on" : "ac-seg-btn"}
          aria-pressed={picking}
          disabled={tab !== "drawing"}
          onClick={() => walkability.setPicking(!picking)}
        >
          <span>{picking ? "Click a building…" : "Pick a building"}</span>
        </button>
        <button
          type="button"
          className="ac-seg-btn"
          disabled={site.kind === "centre"}
          onClick={() => walkability.resetSite()}
        >
          <span>Reset</span>
        </button>
      </div>
      <div className="ac-walk-row">
        <span className="ac-bound mono">{WALK_RADIUS_MIN_M} m</span>
        <span className="wind-streaks-track" style={radiusTrack}>
          <input
            type="range"
            className="wind-streaks-input"
            aria-label="Walk radius"
            min={WALK_RADIUS_MIN_M}
            max={WALK_RADIUS_MAX_M}
            step={WALK_RADIUS_STEP_M}
            value={radiusM}
            onChange={(event) => walkability.setRadiusM(Math.min(radiusTop, Number(event.target.value)))}
          />
        </span>
        <span className="ac-bound mono">{WALK_RADIUS_MAX_M} m</span>
      </div>
      {tab !== "drawing" ? (
        <p className="ac-hint">Open Drawing to see the walk on the plan, drag its centre or pick a building.</p>
      ) : (
        <p className="ac-hint">Drag the dot on the plan to move the circle.</p>
      )}
      {radiusM !== WALK_RADIUS_M ? (
        <p className="ac-note">Both benchmarks are set for a {WALK_RADIUS_M} m walk.</p>
      ) : null}
      {note ? <p className="ac-hint">{note}</p> : null}
      <label className="arrow-check">
        <input
          type="checkbox"
          role="switch"
          checked={walkability.throughOn}
          onChange={(event) => walkability.setThroughOn(event.target.checked)}
        />
        <span>Through-movement</span>
      </label>
      {walkability.throughOn ? <ThroughSection vm={vm} /> : null}
      {ready ? (
        <>
          <div className="ac-section">
            <span className="ac-kicker">Pedshed ratio</span>
            <Dial
              value={ready.pedshedRatio}
              mark={PEDSHED_BENCHMARK}
              label={`Pedshed ratio ${ready.pedshedRatio.toFixed(2)}, benchmark ${PEDSHED_BENCHMARK}`}
            />
            <p className="ac-note">Reach in {radiusM} m on foot ÷ the {radiusM} m circle. Benchmark {PEDSHED_BENCHMARK.toFixed(1)}.</p>
            <p className="ac-note mono">
              Reached {ready.reachedAreaKm2.toFixed(2)} of {ready.circleAreaKm2.toFixed(2)} km²
            </p>
          </div>
          <div className="ac-section">
            <span className="ac-kicker">Junction density</span>
            <span className="walk-big mono">{Math.round(ready.junctionsPerKm2)} per km²</span>
            <Meter
              value={ready.junctionsPerKm2}
              max={JUNCTION_SCALE_MAX}
              mark={JUNCTION_BENCHMARK_PER_KM2}
              label={`${Math.round(ready.junctionsPerKm2)} junctions per km², benchmark ${JUNCTION_BENCHMARK_PER_KM2}`}
            />
            <p className="ac-note">
              {ready.junctions.length} junctions of 3+ ways within {radiusM} m ({threeWay} three-way,{" "}
              {ready.junctions.length - threeWay} four or more), merged within 25 m. Dead ends not counted. Benchmark{" "}
              {JUNCTION_BENCHMARK_PER_KM2}.
            </p>
          </div>
        </>
      ) : null}
      {ready && !walkability.throughOn ? (
        <div className="ac-section">
          <span className="ac-kicker">Walked</span>
          <ul className="walk-legend" aria-label="Walking distance">
            {WALK_REACH_BANDS.map((key, band) => (
              <li key={key}>
                <span className="walk-swatch" style={{ background: getColour(key) }} aria-hidden="true" />
                <span className="mono">
                  {Math.round(band * bandM)}–{Math.round((band + 1) * bandM)} m
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="ac-section">
        <p className="ac-note">
          Pedshed 0.6: WA Liveable Neighbourhoods. Junctions 54 per km²: LEED v4 Neighborhood Development (140 per sq mi,
          measured there over 800 m). Streets and names: Overture transportation (OpenStreetMap).
        </p>
      </div>
    </AnalysisHudCard>
  );
}
