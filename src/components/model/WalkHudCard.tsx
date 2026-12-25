import type { CSSProperties } from "react";
import { analysisCardCollapsed } from "../../lib/analysisCards";
import {
  JUNCTION_BENCHMARK_PER_KM2,
  PEDSHED_BENCHMARK,
  WALK_RADIUS_M,
  type WalkabilityResult,
} from "../../lib/walkability";
import { AnalysisHudCard } from "./AnalysisHudCard";
import type { ModelPageViewModel } from "./useModelPage";

const JUNCTION_SCALE_MAX = 200;

export function walkCardNote(result: WalkabilityResult | null): string | null {
  if (!result) return null;
  if (result.status === "too-small") return "Make the cut at least 0.8 km a side, with the site 400 m from every edge, to measure a 400 m walk.";
  if (result.status === "no-streets") return "No walkable streets in this cut.";
  if (result.status === "no-street-near-site") return "No street within 50 m of the site.";
  return null;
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
  const { result, siteLabel, picking, site } = walkability;
  const note = walkCardNote(result);
  const ready = result?.status === "ready" ? result : null;
  const threeWay = ready ? ready.junctions.filter((j) => j.ways === 3).length : 0;
  return (
    <AnalysisHudCard
      kind="walk"
      title="Walkability"
      label="Walkability panel"
      className="walk-card"
      meta={`${WALK_RADIUS_M} m walk`}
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
      {tab !== "drawing" ? <p className="ac-hint">Open Drawing to see the walk on the plan and pick a building.</p> : null}
      {note ? <p className="ac-hint">{note}</p> : null}
      {ready ? (
        <>
          <div className="ac-section">
            <span className="ac-kicker">Pedshed ratio</span>
            <span className="walk-big mono">{ready.pedshedRatio.toFixed(2)}</span>
            <Meter
              value={ready.pedshedRatio}
              max={1}
              mark={PEDSHED_BENCHMARK}
              label={`Pedshed ratio ${ready.pedshedRatio.toFixed(2)}, benchmark ${PEDSHED_BENCHMARK}`}
            />
            <p className="ac-note">Reach in {WALK_RADIUS_M} m on foot ÷ the {WALK_RADIUS_M} m circle. Benchmark {PEDSHED_BENCHMARK.toFixed(1)}.</p>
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
              {ready.junctions.length} junctions of 3+ ways within {WALK_RADIUS_M} m ({threeWay} three-way,{" "}
              {ready.junctions.length - threeWay} four or more), merged within 25 m. Dead ends not counted. Benchmark{" "}
              {JUNCTION_BENCHMARK_PER_KM2}.
            </p>
          </div>
        </>
      ) : null}
      <div className="ac-section">
        <p className="ac-note">
          Pedshed 0.6: WA Liveable Neighbourhoods. Junctions 54 per km²: LEED v4 Neighborhood Development (140 per sq mi,
          measured there over 800 m). Streets: Overture transportation (OpenStreetMap).
        </p>
      </div>
    </AnalysisHudCard>
  );
}
