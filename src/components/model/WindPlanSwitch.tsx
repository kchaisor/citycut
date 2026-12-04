import type { WindPlanState } from "../useWindPlan";

export function WindPlanSwitch({ plan }: { plan: Pick<WindPlanState, "vectorsOn" | "setVectorsOn"> }) {
  return (
    <div className="wind-plan-switch wind-plan-vector-switch" role="group" aria-label="Plan wind vectors">
      <button
        type="button"
        className={plan.vectorsOn ? "wind-plan-switch-btn is-active" : "wind-plan-switch-btn"}
        aria-pressed={plan.vectorsOn}
        data-testid="wind-plan-vector-toggle"
        onClick={() => plan.setVectorsOn(!plan.vectorsOn)}
      >
        Arrows
      </button>
    </div>
  );
}
