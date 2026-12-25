import { analysisCardCollapsed } from "../../lib/analysisCards";
import { getColour } from "../../lib/colours";
import { pointInSiteFrame } from "../../lib/siteFrame";
import { modelFrameSize } from "../../lib/modelFrame";
import {
  NEED_IDS,
  NEED_LABELS,
  NEEDS_BAND_MINUTES,
  NEEDS_MINUTES,
  NEEDS_SEARCH_MINUTES,
  WALK_M_PER_MIN,
  type NeedRow,
  type NeedsResult,
} from "../../lib/needs";
import { NEED_COLOUR_KEYS, NEEDS_BAND_KEYS, NEEDS_PLACES_DRAWN_PER_NEED } from "../NeedsPlanOverlay";
import { AnalysisHudCard } from "./AnalysisHudCard";
import type { ModelPageViewModel } from "./useModelPage";

export function needsCardNote(result: NeedsResult | null): string | null {
  if (!result) return null;
  if (result.status === "no-streets") return "No walkable streets around the site.";
  if (result.status === "no-street-near-site") return "No street within 50 m of the site.";
  return null;
}

function rowValue(row: NeedRow): { minutes: string; late: boolean } {
  if (row.unavailable) return { minutes: "–", late: false };
  if (!row.nearest) return { minutes: `None within ${NEEDS_SEARCH_MINUTES} min`, late: true };
  const minutes = Math.max(1, Math.round(row.nearest.minutes));
  return { minutes: `${minutes} min`, late: row.nearest.minutes > NEEDS_MINUTES };
}

export function NeedsHudCard({ vm }: { vm: ModelPageViewModel }) {
  const { analysisCardOpen, toggleAnalysisCard, needs, tab, displayModel } = vm;
  const { result, load, picking, site, siteLabel } = needs;
  const ready = result?.status === "ready" ? result : null;
  const note = needsCardNote(result);
  const frameShape = displayModel.frameShape ?? "square";
  const frameSize = modelFrameSize(displayModel);
  const inCut = (at: [number, number]) => pointInSiteFrame(at, displayModel.sideM, frameShape, frameSize);
  const meta = ready ? `${ready.metCount} of ${NEED_IDS.length}` : load.state === "loading" ? "Loading" : `${NEEDS_MINUTES} min`;
  return (
    <AnalysisHudCard
      kind="needs"
      title="15-min needs"
      label="15-minute needs panel"
      className="needs-card"
      meta={meta}
      collapsed={analysisCardCollapsed(analysisCardOpen, "needs")}
      onToggle={() => toggleAnalysisCard("needs")}
    >
      <dl className="ac-kv">
        <dt>Site</dt>
        <dd>{siteLabel}</dd>
      </dl>
      <div className="ac-seg ac-seg-2" role="group" aria-label="Needs site">
        <button
          type="button"
          className={picking ? "ac-seg-btn is-on" : "ac-seg-btn"}
          aria-pressed={picking}
          disabled={tab !== "drawing"}
          onClick={() => needs.setPicking(!picking)}
        >
          <span>{picking ? "Click a building…" : "Pick a building"}</span>
        </button>
        <button type="button" className="ac-seg-btn" disabled={site.kind === "centre"} onClick={() => needs.resetSite()}>
          <span>Reset</span>
        </button>
      </div>
      {tab !== "drawing" ? <p className="ac-hint">Open Drawing to see the walk and the places on the plan.</p> : null}
      {load.state === "loading" ? <p className="ac-hint">Loading places and streets within {NEEDS_SEARCH_MINUTES} minutes…</p> : null}
      {load.state === "failed" ? (
        <div className="ac-section">
          <p className="ac-hint">{load.message}</p>
          <button type="button" className="ac-seg-btn" onClick={() => needs.retry()}>
            <span>Try again</span>
          </button>
        </div>
      ) : null}
      {note ? <p className="ac-hint">{note}</p> : null}
      {ready ? (
        <>
          <div className="ac-section">
            <span className="walk-big mono">
              {ready.metCount} of {NEED_IDS.length} needs within {NEEDS_MINUTES} min
            </span>
            <p className="ac-note">
              Walking at {WALK_M_PER_MIN} m a minute (4.8 km/h), along footpaths and streets, from the streets within 50 m of
              the site.
            </p>
          </div>
          <ul className="ac-section needs-rows" aria-label="Needs">
            {ready.rows.map((row) => {
              const value = rowValue(row);
              const beyond = row.nearest && !inCut(row.nearest.at);
              return (
                <li key={row.need} className="needs-row" data-need={row.need}>
                  <span className="walk-swatch" style={{ background: getColour(NEED_COLOUR_KEYS[row.need]) }} aria-hidden="true" />
                  <span className="needs-row-main">
                    <span className="needs-row-head">
                      <span className="needs-row-name">{NEED_LABELS[row.need]}</span>
                      <span className={value.late ? "needs-row-min mono is-late" : "needs-row-min mono"}>{value.minutes}</span>
                    </span>
                    <span className="needs-row-sub">
                      {row.unavailable
                        ? row.unavailable
                        : row.nearest
                          ? `${row.nearest.name}${beyond ? " (beyond the cut)" : ""} · ${row.within} within ${NEEDS_MINUTES}`
                          : "Nothing found"}
                      {row.note ? ` · ${row.note}` : ""}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="ac-section">
            <span className="ac-kicker">Walked</span>
            <ul className="walk-legend" aria-label="Walking time">
              {NEEDS_BAND_KEYS.map((key, band) => (
                <li key={key}>
                  <span className="walk-swatch" style={{ background: getColour(key) }} aria-hidden="true" />
                  <span className="mono">
                    {band === 0 ? 0 : NEEDS_BAND_MINUTES[band - 1]}–{NEEDS_BAND_MINUTES[band]} min
                  </span>
                </li>
              ))}
            </ul>
            <p className="ac-note">
              The plan shows the nearest {NEEDS_PLACES_DRAWN_PER_NEED} places of each need in the cut. Click one for its name.
              Overture places can be misplaced or mislabelled.
            </p>
          </div>
        </>
      ) : null}
      {load.state === "ready" ? (
        <div className="ac-section">
          {load.data.credits.map((credit) => (
            <p key={credit} className="ac-note">
              {credit}
            </p>
          ))}
          {needs.inState ? null : <p className="ac-note">Outside Victoria and NSW only Overture data is used.</p>}
        </div>
      ) : null}
    </AnalysisHudCard>
  );
}
