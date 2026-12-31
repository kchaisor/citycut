import { useEffect, useState, type CSSProperties } from "react";
import { analysisCardCollapsed } from "../../lib/analysisCards";
import { getColour } from "../../lib/colours";
import { HEAT_DAY_IDS, heatDayLabel, type HeatDayId } from "../../lib/heatDays";
import { HEAT_BAND_NAMES, HEAT_FIRST_HOUR, HEAT_LAST_HOUR, compassLabel } from "../../lib/heatStress";
import { HEAT_BAND_KEYS } from "../HeatStressPlanOverlay";
import { AnalysisHudCard } from "./AnalysisHudCard";
import type { ModelPageViewModel } from "./useModelPage";

const PLAY_STEP_MS = 1500;
const DAY_NAMES: Record<HeatDayId, string> = { hot: "Hot day", summer: "Summer day" };
const SHADE_NAMES = ["Sun", "Building shade", "Tree shade"] as const;

function clock(hour: number): string {
  if (hour === 12) return "12pm";
  return hour < 12 ? `${hour}am` : `${hour - 12}pm`;
}

function bandRange(fromC: number | null, toC: number | null): string {
  if (fromC === null) return `under ${toC}`;
  if (toC === null) return `${fromC}+`;
  return `${fromC}–${toC}`;
}

function degC(value: number): string {
  return `${Math.round(value)} °C`;
}

export function HeatHudCard({ vm }: { vm: ModelPageViewModel }) {
  const { analysisCardOpen, toggleAnalysisCard, heatStress, tab } = vm;
  const { station, stationState, dayId, hour, result, busy, picking, spot } = heatStress;
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (hour >= HEAT_LAST_HOUR) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => heatStress.setHour(hour + 1), PLAY_STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, hour, heatStress]);
  const track = {
    "--wind-streaks-fill": `${((hour - HEAT_FIRST_HOUR) / (HEAT_LAST_HOUR - HEAT_FIRST_HOUR)) * 100}%`,
  } as CSSProperties;
  const weather = result?.weather ?? null;
  return (
    <AnalysisHudCard
      kind="heat"
      title="Heat stress"
      label="Heat stress panel"
      className="heat-stress-card"
      meta={spot ? `${degC(spot.utciC)} UTCI · ${clock(hour)}` : `${DAY_NAMES[dayId]} · ${clock(hour)}`}
      collapsed={analysisCardCollapsed(analysisCardOpen, "heat")}
      onToggle={() => toggleAnalysisCard("heat")}
    >
      <p className="ac-hint">
        {tab !== "drawing" ? "Open Drawing to see the heat map." : "How hot it feels to stand outside: sun, shade, trees and wind."}
      </p>
      <div className="ac-pills" role="group" aria-label="Day">
        {HEAT_DAY_IDS.map((id) => {
          const day = station?.[id];
          return (
            <button
              key={id}
              type="button"
              className={dayId === id ? "ac-seg-btn is-ink" : "ac-seg-btn"}
              aria-pressed={dayId === id}
              disabled={!station}
              onClick={() => heatStress.setDayId(id)}
            >
              {DAY_NAMES[id]}
              {day ? ` · ${heatDayLabel(day)} · ${Math.round(day.maxC)} °C` : ""}
            </button>
          );
        })}
      </div>
      <div className="ac-section">
        <div className="ac-slider-head">
          <span className="ac-kicker">Time</span>
          <span className="ac-value">{clock(hour)}</span>
        </div>
        <div className="ac-walk-row">
          <button
            type="button"
            className={playing ? "ac-seg-btn is-on" : "ac-seg-btn"}
            aria-pressed={playing}
            onClick={() => {
              if (!playing && hour >= HEAT_LAST_HOUR) heatStress.setHour(HEAT_FIRST_HOUR);
              setPlaying(!playing);
            }}
          >
            {playing ? "Pause" : "Play"}
          </button>
          <span className="ac-bound mono">{clock(HEAT_FIRST_HOUR)}</span>
          <span className="wind-streaks-track" style={track}>
            <input
              type="range"
              className="wind-streaks-input"
              aria-label="Hour"
              min={HEAT_FIRST_HOUR}
              max={HEAT_LAST_HOUR}
              step={1}
              value={hour}
              onChange={(event) => {
                setPlaying(false);
                heatStress.setHour(Number(event.target.value));
              }}
            />
          </span>
          <span className="ac-bound mono">{clock(HEAT_LAST_HOUR)}</span>
        </div>
      </div>
      {stationState === "missing" ? (
        <p className="ac-hint">No summer weather is stored for the nearest station, so heat stress can't be shown here.</p>
      ) : result && result.points.length > 0 ? (
        <div className="ac-section">
          <span className="walk-big heat-stress-big">
            <span className="mono">{Math.round(result.headlineShare * 100)}%</span> of open ground at 32 °C UTCI or more at{" "}
            {clock(hour)}
          </span>
          <p className="ac-note">
            Shaded at {clock(hour)}: {Math.round(result.shadedShare * 100)}% of open ground.
            {result.meanSunC !== null && result.meanShadeC !== null
              ? ` Shade averages ${degC(result.meanShadeC)} UTCI, sun ${degC(result.meanSunC)}.`
              : ""}
          </p>
          <ul className="walk-legend sky-legend" aria-label="Heat stress bands">
            {result.bands.map((band, i) => (
              <li key={i}>
                <span className="walk-swatch" style={{ background: getColour(HEAT_BAND_KEYS[i]!) }} aria-hidden="true" />
                <span>
                  {HEAT_BAND_NAMES[i]} ({bandRange(band.fromC, band.toC)})
                </span>
                <span className="mono">{Math.round(band.share * 100)}%</span>
              </li>
            ))}
          </ul>
          {weather ? (
            <p className="ac-note mono">
              Air {degC(weather.airC)} · humidity {Math.round(weather.rh)}% · wind {weather.windMs.toFixed(1)} m/s from{" "}
              {compassLabel(weather.windDirDeg)} · sun {Math.round(weather.ghiWm2)} W/m²
            </p>
          ) : null}
        </div>
      ) : result ? (
        <p className="ac-hint">No open ground in this cut.</p>
      ) : busy ? (
        <p className="ac-hint">{station ? "Working out heat stress…" : "Finding the nearest weather station…"}</p>
      ) : null}
      <div className="ac-seg ac-seg-2" role="group" aria-label="Spot">
        <button
          type="button"
          className={picking ? "ac-seg-btn is-on" : "ac-seg-btn"}
          aria-pressed={picking}
          disabled={tab !== "drawing" || !result}
          onClick={() => heatStress.setPicking(!picking)}
        >
          <span>{picking ? "Click the ground…" : "Pick a spot"}</span>
        </button>
        <button type="button" className="ac-seg-btn" disabled={!spot && !picking} onClick={() => heatStress.reset()}>
          <span>Reset</span>
        </button>
      </div>
      {spot ? (
        <dl className="ac-kv" aria-label="Picked spot">
          <dt>Feels like</dt>
          <dd className="mono">
            {degC(spot.utciC)} UTCI · {HEAT_BAND_NAMES[spot.band]}
          </dd>
          <dt>Radiant</dt>
          <dd className="mono">{degC(spot.mrtC)}</dd>
          <dt>Wind</dt>
          <dd className="mono">{spot.windMs.toFixed(1)} m/s</dd>
          <dt>Shade</dt>
          <dd>{SHADE_NAMES[spot.shade]}</dd>
        </dl>
      ) : null}
      {result && result.points.length > 0 ? (
        <p className="ac-note">
          Tree canopy over open ground: {Math.round(result.canopyShare * 100)}%. City of Melbourne aims for 40% canopy by 2040
          across the municipality, for reference.
        </p>
      ) : null}
      <div className="ac-section">
        <p className="ac-note">
          UTCI after Bröde et al. (2012) with SolarCal (ASHRAE 55) radiant heat, on a {result?.stepM ?? 2} m grid. Shade from
          buildings and tree crowns, sky seen from buildings, wind from the Wind Rose plan field. Air temperature is the same
          across the cut, the ground is one material, and a typical year's hottest day is milder than a record heatwave.
          Weather: climate.onebuilding.org TMYx{station ? `, ${station.name}` : ""}. Indicative only.
        </p>
      </div>
    </AnalysisHudCard>
  );
}
