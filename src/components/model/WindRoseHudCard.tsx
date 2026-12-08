import { useState } from "react";
import { WindRosePanel } from "../WindRosePanel";
import { WindStreaksSlider } from "../WindStreaksSlider";
import { PrevailingStreamsLegend } from "../PrevailingStreamsLegend";
import { DesignWindPresets } from "../DesignWindPresets";
import { windPlanSeasonLabel } from "../WindPlanCard";
import { analysisCardCollapsed, analysisStackTight } from "../../lib/analysisCards";
import { withDesignWind, withWindDaypart, withWindSeason } from "../../lib/windState";
import { WIND_DAYPART_CARD_NOTE, WIND_DAYPART_IDS, WIND_DAYPARTS } from "../../lib/windDayparts";
import { AnalysisHudCard } from "./AnalysisHudCard";
import { WindPlanSwitch } from "./WindPlanSwitch";
import { WIND_SEASON_IDS, windPrevailingBadge, windRoseCardMeta, windStreaksSliderOn } from "./windRoseCard";
import type { ModelPageViewModel } from "./useModelPage";

export const WIND_MODEL_ONLY_NOTE = "Wind uses your model only";

const PLAN_VIEWS = [
  ["map", "Wind map"],
  ["flow", "Flow"],
] as const;

export function WindRoseHudCard({ vm }: { vm: ModelPageViewModel }) {
  const {
    analyses,
    analysisCardOpen,
    commitWind,
    consoleWindStats,
    designWind,
    designWinds,
    setWindStreaksOn,
    siteWind,
    tab,
    toggleAnalysisCard,
    view,
    windMotion,
    windPlan,
    windSettings,
    windStreams,
    windSheets,
    windStreaksOn,
  } = vm;
  const [sheetHighQuality, setSheetHighQuality] = useState(false);
  const [sheetTransparent, setSheetTransparent] = useState(false);
  const sheetProgress = windSheets.progress;
  const planWind = windPlan.active;
  const inPlan = tab === "3d" && view.projection === "plan";
  const flowing = tab === "3d" && windSettings.enabled;
  const sliderOn = windStreaksSliderOn({ tab, analyses, windEnabled: windSettings.enabled, planActive: planWind });
  const classes = ["wind-rose-analysis-card"];
  if (planWind) classes.push("is-plan");
  if (analysisStackTight(tab, analyses)) classes.push("is-tight");
  const seasonLabel = windPlanSeasonLabel(windSettings.period);
  const badge = windPrevailingBadge(consoleWindStats, planWind);
  return (
    <AnalysisHudCard
      kind="wind"
      title="Wind Rose"
      label="Wind rose panel"
      className={classes.join(" ")}
      meta={windRoseCardMeta(seasonLabel, siteWind?.station.years, WIND_DAYPARTS[windSettings.daypart].label)}
      collapsed={analysisCardCollapsed(analysisCardOpen, "wind")}
      onToggle={() => toggleAnalysisCard("wind")}
    >
      {planWind ? (
        <div className="ac-plan-switch">
          <WindPlanSwitch plan={windPlan} />
        </div>
      ) : null}
      {siteWind ? (
        <WindRosePanel
          selection={siteWind}
          period={windSettings.period}
          daypart={windSettings.daypart}
          plan={windPlan}
          flowHeading={flowing}
        />
      ) : (
        <p className="ac-note">Wind data is not available for this site yet.</p>
      )}
      {siteWind && vm.massing?.contextOnly ? <p className="ac-note">{WIND_MODEL_ONLY_NOTE}</p> : null}
      {siteWind && tab === "3d" && !planWind ? (
        <PrevailingStreamsLegend
          streams={windStreams}
          periodLabel={designWind ? `Design ${designWind.label}` : seasonLabel}
          muted={!windStreaksOn}
        />
      ) : null}

      <div className="ac-section">
        <span className="ac-kicker">Season</span>
        <div className="ac-seg ac-seg-5" role="group" aria-label="Wind season presets">
          {WIND_SEASON_IDS.map((periodId) => {
            const active = designWind == null && windSettings.period === periodId;
            return (
              <button
                key={periodId}
                type="button"
                className={active ? "ac-seg-btn is-ink" : "ac-seg-btn"}
                aria-pressed={active}
                onClick={() => commitWind(withWindSeason(windSettings, periodId))}
              >
                {windPlanSeasonLabel(periodId)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="ac-section">
        <span className="ac-kicker">Time of day</span>
        <div className="ac-seg ac-seg-3" role="group" aria-label="Wind time of day">
          {WIND_DAYPART_IDS.map((daypartId) => {
            const part = WIND_DAYPARTS[daypartId];
            const active = windSettings.daypart === daypartId;
            return (
              <button
                key={daypartId}
                type="button"
                className={active ? "ac-seg-btn is-ink" : "ac-seg-btn"}
                aria-pressed={active}
                title={part.note}
                onClick={() => commitWind(withWindDaypart(windSettings, daypartId))}
              >
                {part.label}
              </button>
            );
          })}
        </div>
        <p className="ac-note">{WIND_DAYPART_CARD_NOTE}</p>
      </div>

      <div className="ac-section">
        {designWinds.length > 0 ? (
          <>
            <span className="ac-kicker">Design winds</span>
            <DesignWindPresets
              winds={designWinds}
              selectedId={designWind?.id ?? null}
              onSelect={(id) => commitWind(withDesignWind(windSettings, id))}
            />
          </>
        ) : null}
        <span className="ac-kicker">Prevailing</span>
        <div className="ac-badge-row" aria-label="Live wind telemetry">
          <span className="ac-badge mono">{badge.prevailing}</span>
          {badge.calm ? <span className="ac-note">{badge.calm}</span> : null}
        </div>
      </div>

      {inPlan ? (
        <div className="ac-section">
          <span className="ac-kicker">Plan view</span>
          <div className="ac-seg ac-seg-2" role="group" aria-label="Plan wind view">
            {PLAN_VIEWS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={windPlan.view === id ? "ac-seg-btn is-ink" : "ac-seg-btn"}
                aria-pressed={windPlan.view === id}
                onClick={() => windPlan.setView(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {planWind ? null : (
        <div className="ac-section">
          <span className="ac-kicker">Overlays</span>
          <div className="ac-seg ac-seg-3" role="group" aria-label="Wind overlay toggles">
            <button
              type="button"
              className={windSettings.enabled ? "ac-seg-btn is-on" : "ac-seg-btn"}
              aria-label="3D Wind Flow"
              aria-pressed={windSettings.enabled}
              onClick={() => commitWind({ ...windSettings, enabled: !windSettings.enabled })}
            >
              <span className="ac-dot" aria-hidden="true" />
              <span>Flow</span>
            </button>
            <button
              type="button"
              className={windStreaksOn ? "ac-seg-btn is-on" : "ac-seg-btn"}
              aria-label="Wind streaks"
              aria-pressed={windStreaksOn}
              onClick={() => setWindStreaksOn(!windStreaksOn)}
            >
              <span className="ac-dot" aria-hidden="true" />
              <span>Streaks</span>
            </button>
            <button
              type="button"
              className="ac-seg-btn wind-play-pill"
              aria-label={windMotion.paused ? "Play wind animation" : "Pause wind animation"}
              data-wind-paused={windMotion.paused ? "true" : "false"}
              disabled={!windSettings.enabled && !windStreaksOn}
              onClick={() => windMotion.setPaused(!windMotion.paused)}
            >
              {windMotion.paused ? "▶ Play" : "❚❚ Pause"}
            </button>
          </div>
          {sliderOn ? (
            <WindStreaksSlider
              reducedMotion={
                flowing && windMotion.streaksPaused
                  ? { animateAnyway: windMotion.animateAnyway, onAnimateAnyway: windMotion.setAnimateAnyway }
                  : null
              }
            />
          ) : null}
        </div>
      )}

      {planWind && siteWind ? (
        <div className="ac-section" role="group" aria-label="Export wind sheets" data-wind-sheet-export>
          <div className="ac-slider-head">
            <span className="ac-kicker">A3 sheets</span>
            <output className="ac-value mono" aria-live="polite">
              {sheetProgress
                ? sheetProgress.cancelling
                  ? "Cancelling…"
                  : `${sheetProgress.done + 1} of ${sheetProgress.total}`
                : `${WIND_SEASON_IDS.length} seasons · ${WIND_DAYPARTS.all.label}`}
            </output>
          </div>
          <div className="ac-seg ac-seg-2">
            {[
              ["High quality", sheetHighQuality, () => setSheetHighQuality(!sheetHighQuality)] as const,
              ["Transparent", sheetTransparent, () => setSheetTransparent(!sheetTransparent)] as const,
            ].map(([label, on, toggle]) => (
              <button
                key={label}
                type="button"
                className={on ? "ac-seg-btn is-on" : "ac-seg-btn"}
                aria-pressed={on}
                disabled={sheetProgress != null}
                onClick={toggle}
              >
                <span className="ac-dot" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          {sheetProgress ? (
            <button type="button" className="ac-seg-btn" onClick={windSheets.cancel} disabled={sheetProgress.cancelling}>
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className="ac-seg-btn is-ink"
              onClick={() => void windSheets.exportSheets({ highQuality: sheetHighQuality, transparent: sheetTransparent })}
            >
              Export {WIND_SEASON_IDS.length} sheets
            </button>
          )}
          {windSheets.warning ? <p className="ac-note">{windSheets.warning}</p> : null}
        </div>
      ) : null}
    </AnalysisHudCard>
  );
}
