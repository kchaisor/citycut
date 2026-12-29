import type { CSSProperties } from "react";
import { analysisCardCollapsed } from "../../lib/analysisCards";
import { getColour } from "../../lib/colours";
import { VISTA_MIN_RUN_OPTIONS_M, type VistaKind } from "../../lib/vistas";
import { VISTA_KEYS } from "../VistasPlanOverlay";
import { AnalysisHudCard } from "./AnalysisHudCard";
import { ProtectedViewSection } from "./ProtectedViewSection";
import type { ModelPageViewModel } from "./useModelPage";

const KINDS: readonly [VistaKind, string][] = [
  ["landmark", "Landmark"],
  ["building", "Building"],
  ["park", "Park"],
  ["leaves", "Leaves the cut"],
];

export function VistasHudCard({ vm }: { vm: ModelPageViewModel }) {
  const { analysisCardOpen, toggleAnalysisCard, vistas, tab } = vm;
  const { result, minRunM, highlight } = vistas;
  const total = result ? result.vistas.length : 0;
  return (
    <AnalysisHudCard
      kind="vistas"
      title="Vistas"
      label="Terminated vistas panel"
      className="vistas-card"
      meta={`${total} views`}
      collapsed={analysisCardCollapsed(analysisCardOpen, "vistas")}
      onToggle={() => toggleAnalysisCard("vistas")}
    >
      <p className="ac-hint">
        {tab !== "drawing"
          ? "Open Drawing to see the sight lines on the plan."
          : "Each straight street, looked along from both ends, and what closes the view."}
      </p>
      <dl className="ac-kv">
        <dt>Min. run</dt>
        <dd>
          <div className="ac-pills" role="group" aria-label="Minimum street run">
            {VISTA_MIN_RUN_OPTIONS_M.map((m) => (
              <button
                key={m}
                type="button"
                className={minRunM === m ? "ac-seg-btn is-ink" : "ac-seg-btn"}
                aria-pressed={minRunM === m}
                onClick={() => vistas.setMinRunM(m)}
              >
                {m} m
              </button>
            ))}
          </div>
        </dd>
      </dl>
      {result && total > 0 ? (
        <div className="ac-section">
          <span className="ac-kicker">Closed by</span>
          <div className="vista-bar" role="img" aria-label="Vistas by what closes them">
            {KINDS.map(([kind]) =>
              result.counts[kind] > 0 ? (
                <span
                  key={kind}
                  className="vista-bar-part"
                  style={{ background: getColour(VISTA_KEYS[kind]), "--vista-part": result.counts[kind] } as CSSProperties}
                />
              ) : null,
            )}
          </div>
          <ul className="walk-legend vista-legend" aria-label="Vista counts">
            {KINDS.map(([kind, label]) => (
              <li key={kind}>
                <span className="walk-swatch" style={{ background: getColour(VISTA_KEYS[kind]) }} aria-hidden="true" />
                <span>{label}</span>
                <span className="mono">{result.counts[kind]}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : result ? (
        <p className="ac-hint">No straight street runs of {minRunM} m or more in this cut.</p>
      ) : null}
      {result && result.top.length > 0 ? (
        <div className="ac-section">
          <span className="ac-kicker">Top terminators</span>
          <ul className="vista-top" aria-label="Top terminators">
            {result.top.map((t) => {
              const on = highlight?.buildingId === t.buildingId && highlight?.areaId === t.areaId;
              return (
                <li key={`${t.buildingId}-${t.areaId}`}>
                  <button
                    type="button"
                    className={on ? "ac-seg-btn is-on" : "ac-seg-btn"}
                    aria-pressed={on}
                    onClick={() => vistas.setHighlight(on ? null : t)}
                  >
                    <span className="walk-swatch" style={{ background: getColour(VISTA_KEYS[t.kind]) }} aria-hidden="true" />
                    <span className="vista-top-name">{t.name ?? (t.kind === "park" ? "Park" : "Unnamed building")}</span>
                    <span className="mono">{t.count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      <ProtectedViewSection vm={vm} />
      <div className="ac-section">
        <p className="ac-note">
          Runs bend less than 10° in all. A sight line stops at the first building or green area past 80% of its run.
          Streets: Overture transportation (OpenStreetMap). Landmarks: Wikidata. Protected view: eyes 1.6 m above
          the ground, sight planes to the landmark's base, middle or top, the method behind the Shrine of Remembrance vista
          control.
        </p>
      </div>
    </AnalysisHudCard>
  );
}
