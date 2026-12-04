import { getColour } from "../lib/colours";
import { useColourRevision } from "../lib/useColourRevision";
import { windPlanLegendGradient, windPlanSpeedTicks } from "../lib/windPlanField";
import { monthPeriodLabel, sectorCenterDeg, sectorLabel, type WindPeriodId } from "../lib/windRose";
import type { DesignWind } from "../lib/windDesignWinds";
import type { WindPlanState } from "./useWindPlan";

const SEASON_SHORT: Record<string, string> = {
  annual: "Annual",
  summer: "Summer",
  autumn: "Autumn",
  winter: "Winter",
  spring: "Spring",
};

export function windPlanSeasonLabel(period: WindPeriodId): string {
  if (period.startsWith("month-")) return monthPeriodLabel(Number(period.slice("month-".length)));
  return SEASON_SHORT[period] ?? period;
}

export function designWindValue(wind: DesignWind): string {
  return `${wind.label} · ${Math.round(wind.sharePct)}% of hours`;
}

export const WIND_PLAN_TITLE = "Plan wind";

export function windPlanDirectionValue(plan: Pick<WindPlanState, "sector" | "dirLabel">): string {
  if (plan.sector == null) return plan.dirLabel;
  return `${sectorLabel(plan.sector)} · ${sectorCenterDeg(plan.sector)}°`;
}

export function WindPlanRows({ plan, period }: { plan: WindPlanState; period: WindPeriodId }) {
  const design = plan.designWind;
  return (
    <div className="wind-plan-rows" aria-label={WIND_PLAN_TITLE}>
      <p className="wind-plan-title">{WIND_PLAN_TITLE}</p>
      <dl className="wind-plan-list">
        <div className="wind-plan-row">
          <dt>{design ? "Design wind" : "Season"}</dt>
          <dd>{design ? designWindValue(design) : windPlanSeasonLabel(period)}</dd>
        </div>
        <div className="wind-plan-row">
          <dt>Direction</dt>
          <dd className="wind-plan-dir mono">{windPlanDirectionValue(plan)}</dd>
        </div>
        <div className="wind-plan-row">
          <dt>Reference</dt>
          <dd className="mono">{windPlanReferenceLabel(plan.referenceMs)}</dd>
        </div>
      </dl>
      <p className="wind-plan-note">Indicative only, not a CFD study</p>
      {!plan.hasData ? (
        <p className="wind-plan-note">No wind records for this season.</p>
      ) : plan.referenceMs == null ? (
        <p className="wind-plan-note">No wind from {plan.dirLabel} this season.</p>
      ) : !plan.ready ? (
        <p className="wind-plan-note" role="status">
          Computing…
        </p>
      ) : null}
    </div>
  );
}

export function WindPlanLegend({ plan }: { plan: Pick<WindPlanState, "scaleMaxMs"> }) {
  return <WindPlanVelocityLegend scaleMaxMs={plan.scaleMaxMs} />;
}

export function windPlanReferenceLabel(referenceMs: number | null): string {
  return referenceMs != null ? `${referenceMs.toFixed(1)} m/s` : "—";
}

export function WindPlanVelocityLegend({ scaleMaxMs }: { scaleMaxMs: number | null }) {
  useColourRevision();
  return (
    <div className="wind-plan-legend wind-plan-velocity" aria-label="Wind speed, metres per second">
      <p className="wind-plan-legend-title">
        Velocity <span className="wind-plan-unit">(m/s)</span>
      </p>
      <span className="wind-plan-velocity-bar" aria-hidden="true" style={{ background: windPlanLegendGradient(getColour, scaleMaxMs ?? undefined) }} />
      <span className="wind-plan-velocity-ticks mono" aria-hidden="true">
        {scaleMaxMs != null
          ? windPlanSpeedTicks(scaleMaxMs).map((tick) => {
              const pct = (tick / scaleMaxMs) * 100;
              return (
                <span key={tick} style={{ left: `${pct}%`, transform: `translateX(-${pct}%)` }}>
                  {tick}
                </span>
              );
            })
          : null}
      </span>
    </div>
  );
}
