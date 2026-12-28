import { analysisCardCollapsed } from "../../lib/analysisCards";
import { getColour } from "../../lib/colours";
import { GAP_REACH_M, PARTY_WALL_M, VIC_OVERLOOK_M, storeys, type GapStandard } from "../../lib/windowGaps";
import { GAP_BAND_KEYS, gapColourKey } from "../WindowGapsPlanOverlay";
import { AnalysisHudCard } from "./AnalysisHudCard";
import type { ModelPageViewModel } from "./useModelPage";

const STANDARDS: readonly [GapStandard, string][] = [
  ["vic", "Victoria"],
  ["adg", "NSW ADG"],
];

function metres(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
}

export function WindowGapsHudCard({ vm }: { vm: ModelPageViewModel }) {
  const { analysisCardOpen, toggleAnalysisCard, windowGaps, tab, displayModel } = vm;
  const { result, standard, picked } = windowGaps;
  const pick = result && picked !== null ? result.pieces[picked] : null;
  const name = (id: number | null) => {
    if (id === null) return null;
    const building = displayModel.buildings.find((b) => b.id === id);
    return building?.overtureName ?? null;
  };
  const pickWall = pick ? result!.walls[pick.wall]! : null;
  const share = result ? Math.round(result.belowShare * 100) : 0;
  const rule = standard === "adg" ? "the ADG separation" : `${VIC_OVERLOOK_M} m`;
  return (
    <AnalysisHudCard
      kind="gaps"
      title="Window gaps"
      label="Window gaps panel"
      className="gaps-card"
      meta={standard === "adg" ? "NSW ADG" : "Victoria"}
      collapsed={analysisCardCollapsed(analysisCardOpen, "gaps")}
      onToggle={() => toggleAnalysisCard("gaps")}
    >
      <div className="ac-seg ac-seg-2" role="group" aria-label="Gap standard">
        {STANDARDS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={standard === id ? "ac-seg-btn is-on" : "ac-seg-btn"}
            aria-pressed={standard === id}
            onClick={() => windowGaps.setStandard(id)}
          >
            <span>{label}</span>
          </button>
        ))}
      </div>
      {tab !== "drawing" ? (
        <p className="ac-hint">Open Drawing to see the gaps on the plan.</p>
      ) : (
        <p className="ac-hint">Click a wall on the plan to read its gap.</p>
      )}
      {result && result.facingLengthM > 0 ? (
        <div className="ac-section">
          <span className="ac-kicker">Facing walls</span>
          <span className="walk-big mono">{share}%</span>
          <p className="ac-note">
            of facing wall length is under {rule}. Shortest gap{" "}
            <span className="mono">{result.shortest!.gapM!.toFixed(1)} m</span>.
          </p>
        </div>
      ) : result ? (
        <p className="ac-hint">No walls face another wall within {GAP_REACH_M} m in this cut.</p>
      ) : null}
      {pick && pickWall ? (
        <div className="ac-section">
          <span className="ac-kicker">Picked wall</span>
          {pick.gapM !== null ? (
            <p className="ac-note">
              <span className="mono">{pick.gapM.toFixed(1)} m</span> to {name(pick.oppositeBuildingId) ?? "the building opposite"}
              {pick.requiredM !== null && standard === "adg"
                ? `. ADG asks for ${pick.requiredM} m at ${storeys(Math.max(pickWall.heightM, result!.walls[pick.oppositeWall!]!.heightM))} storeys`
                : ""}
              {pick.below ? ", below the standard." : "."}
            </p>
          ) : (
            <p className="ac-note">Open: no wall faces this one within {GAP_REACH_M} m.</p>
          )}
        </div>
      ) : null}
      {result ? (
        <div className="ac-section">
          <span className="ac-kicker">Wall length</span>
          <ul className="walk-legend" aria-label="Gap bands">
            {result.bands.map((band, index) => {
              const key = standard === "adg" ? (index === 0 ? GAP_BAND_KEYS[0]! : GAP_BAND_KEYS[GAP_BAND_KEYS.length - 1]!) : GAP_BAND_KEYS[index]!;
              return (
                <li key={band.label}>
                  <span className="walk-swatch" style={{ background: getColour(key) }} aria-hidden="true" />
                  <span>{band.label}</span>
                  <span className="mono">{metres(band.lengthM)}</span>
                </li>
              );
            })}
            <li>
              <span className="walk-swatch" style={{ background: getColour(gapColourKey({ gapM: null, below: false }, standard)) }} aria-hidden="true" />
              <span>Open</span>
              <span className="mono">{metres(result.openLengthM)}</span>
            </li>
            <li>
              <span className="walk-swatch" style={{ background: getColour("--gap-open") }} aria-hidden="true" />
              <span>Party wall (under {PARTY_WALL_M} m)</span>
              <span className="mono">{metres(result.partyLengthM)}</span>
            </li>
          </ul>
        </div>
      ) : null}
      <div className="ac-section">
        <p className="ac-note">
          {standard === "adg"
            ? "NSW Apartment Design Guide 3F: 12 m up to 4 storeys, 18 m for 5–8, 24 m for 9+, by the taller building (storeys from height ÷ 3 m)."
            : "Victoria: 9 m overlooking distance (ResCode, Building Regulation 84)."}{" "}
          Every wall is treated as having habitable-room windows; walls closer than {PARTY_WALL_M} m are taken as blank party walls. Buildings: as in the cut.
        </p>
      </div>
    </AnalysisHudCard>
  );
}
