import { Trash2 } from "lucide-react";
import { BLOCK_TYPES, BLOCK_TYPE_LABEL, type BlockSettings, type ParcelPlan, type ParcelStats } from "../lib/masterPlan";
import type { MasterPlan } from "./useMasterPlan";

type NumericKey = Exclude<keyof BlockSettings, "type" | "auto" | "layout">;

const FIELDS: { key: NumericKey; label: string; step: number; only?: BlockSettings["type"][] }[] = [
  { key: "storeys", label: "Storeys", step: 1 },
  { key: "podiumStoreys", label: "Podium storeys", step: 1, only: ["podiumTower"] },
  { key: "storeyHeightM", label: "Storey height (m)", step: 0.1 },
  { key: "setbackM", label: "Setback (m)", step: 0.5 },
  { key: "depthM", label: "Building depth (m)", step: 0.5 },
  { key: "gapM", label: "Gap (m)", step: 0.5 },
  { key: "lotWidthM", label: "Lot width (m)", step: 0.5, only: ["townhouses"] },
];

function depthLabel(type: BlockSettings["type"]): string {
  return type === "podiumTower" ? "Tower width (m)" : "Building depth (m)";
}

function NumberField({ label, value, step, onCommit }: { label: string; value: number; step: number; onCommit: (v: number) => void }) {
  return (
    <label className="massing-field">
      <span>{label}</span>
      <input
        key={value}
        type="number"
        step={step}
        defaultValue={String(value)}
        onBlur={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next) && next !== value) onCommit(next);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") (event.target as HTMLInputElement).blur();
        }}
      />
    </label>
  );
}

function shownValue(settings: BlockSettings, parcelPlan: ParcelPlan | null, key: NumericKey): number {
  const layout = parcelPlan?.layout;
  if (layout && key === "depthM") return Math.round(layout.depthM * 10) / 10;
  if (layout && key === "gapM") return Math.round(layout.gapM * 10) / 10;
  const rules = layout?.rules;
  if (rules && key === "storeys" && rules.maxStoreys !== null) return Math.min(settings.storeys, rules.maxStoreys);
  if (rules && key === "setbackM") return Math.max(settings.setbackM, rules.sideM);
  return settings[key];
}

const m2 = (value: number) => `${Math.round(value).toLocaleString()} m²`;

function Stats({ stats }: { stats: ParcelStats }) {
  return (
    <dl className="master-plan-stats">
      <div>
        <dt>Footprint</dt>
        <dd>{m2(stats.footprintM2)}</dd>
      </div>
      <div>
        <dt>Floor area</dt>
        <dd>{m2(stats.gfaM2)}</dd>
      </div>
      <div>
        <dt>Coverage</dt>
        <dd>{Math.round(stats.coverage * 100)}%</dd>
      </div>
      <div>
        <dt>FSR</dt>
        <dd>{stats.fsr.toFixed(2)}:1</dd>
      </div>
    </dl>
  );
}

export function MasterPlanPanel({ plan }: { plan: MasterPlan }) {
  const selected = plan.parcels.find((p) => p.id === plan.selectedId) ?? null;
  const selectedPlan = selected ? plan.plans.find((p) => p.parcelId === selected.id) ?? null : null;
  return (
    <div className="import-massing-panel master-plan-panel">
      <p className="legend-note">
        Master plan blocks. Pick a lot or draw a parcel in the 3D view, choose a block type, and CityCut fills it with massing. Map buildings inside a
        planned parcel are hidden.
      </p>
      <div className="panel-toolbar">
        {!plan.drawing && (
          <button type="button" aria-pressed={plan.picking} onClick={() => plan.setPicking(!plan.picking)}>
            {plan.picking ? "Done picking" : "Pick parcel"}
          </button>
        )}
        {!plan.picking && (
          <button type="button" aria-pressed={plan.drawing} onClick={() => plan.setDrawing(!plan.drawing)}>
            {plan.drawing ? "Cancel" : "Draw parcel"}
          </button>
        )}
        {plan.drawing && (
          <button type="button" disabled={plan.draft.length < 3} onClick={plan.finishDraft}>
            Finish parcel
          </button>
        )}
        {!plan.drawing && !plan.picking && plan.siteRing && (
          <button type="button" onClick={plan.addSiteParcel}>
            Use site parcel
          </button>
        )}
      </div>
      {plan.drawing && (
        <p className="massing-helper" role="status">
          {plan.draft.length === 0
            ? "Click the ground in 3D to place the first corner."
            : `${plan.draft.length} corner${plan.draft.length === 1 ? "" : "s"}. Click the first corner or Finish parcel to close it.`}
        </p>
      )}

      {plan.picking && (
        <p className="massing-helper" role="status">
          {plan.pickNote ?? "Click a lot in 3D to add its boundary. Each click adds one lot."}
        </p>
      )}
      {!plan.picking && plan.pickNote && plan.pickNote !== "Finding the lot…" && (
        <p className="massing-warning" role="status">
          {plan.pickNote}
        </p>
      )}

      {plan.parcels.length > 0 && (
        <>
          <div className="massing-section-head">
            <span className="massing-micro">Parcels</span>
            <span className="massing-count">{plan.parcels.length}</span>
          </div>
          <ul className="master-plan-parcels">
            {plan.parcels.map((parcel, index) => {
              const parcelPlan = plan.plans.find((p) => p.parcelId === parcel.id);
              const on = parcel.id === plan.selectedId;
              return (
                <li key={parcel.id}>
                  <button
                    type="button"
                    className="master-plan-parcel"
                    aria-pressed={on}
                    onClick={() => plan.select(on ? null : parcel.id)}
                  >
                    <span>
                      Parcel {index + 1} · {BLOCK_TYPE_LABEL[parcel.settings.type]}
                    </span>
                    <span className="massing-count">{m2(parcelPlan?.stats.parcelAreaM2 ?? 0)}</span>
                  </button>
                  <button
                    type="button"
                    className="massing-text-button"
                    aria-label={`Delete parcel ${index + 1}`}
                    title="Delete parcel"
                    onClick={() => plan.remove(parcel.id)}
                  >
                    <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {selected && (
        <div className="massing-item">
          <div className="massing-section-head">
            <span className="massing-micro">Block type</span>
          </div>
          <div className="panel-toolbar master-plan-types">
            {BLOCK_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={selected.settings.type === type}
                onClick={() => plan.setType(selected.id, type)}
              >
                {BLOCK_TYPE_LABEL[type]}
              </button>
            ))}
          </div>
          <label className="massing-context-toggle master-plan-auto">
            <span className="massing-context-label">Auto layout</span>
            <input
              type="checkbox"
              role="switch"
              checked={selected.settings.auto}
              onChange={(event) => plan.setAuto(selected.id, event.target.checked)}
            />
          </label>
          <p className="massing-helper">
            {selected.settings.auto
              ? "Tries several layouts and keeps the best for streets, neighbours and winter sun. Editing a value turns it off."
              : "Off: the layout uses the values below."}
          </p>
          {selected.settings.auto && (
            <label className="massing-context-toggle master-plan-auto">
              <span className="massing-context-label">Show the search</span>
              <input
                type="checkbox"
                role="switch"
                checked={plan.search.showSearch}
                onChange={(event) => plan.search.setShowSearch(event.target.checked)}
              />
            </label>
          )}
          <div className="massing-grid">
            {FIELDS.filter((f) => !f.only || f.only.includes(selected.settings.type)).map((f) => (
              <NumberField
                key={`${selected.id}-${f.key}-${shownValue(selected.settings, selectedPlan, f.key)}`}
                label={f.key === "depthM" ? depthLabel(selected.settings.type) : f.label}
                value={shownValue(selected.settings, selectedPlan, f.key)}
                step={f.step}
                onCommit={(v) => plan.setSetting(selected.id, f.key, v)}
              />
            ))}
          </div>
          {selectedPlan?.warning && (
            <p className="massing-warning" role="status">
              {selectedPlan.warning}
            </p>
          )}
          {selectedPlan && <Stats stats={selectedPlan.stats} />}
          {selectedPlan?.note && (
            <p className="massing-helper master-plan-note" role="status">
              {selectedPlan.note}
            </p>
          )}
        </div>
      )}

      {plan.pickCredit && <p className="legend-note">{plan.pickCredit}</p>}

      {plan.parcels.length > 1 && (
        <div className="massing-item">
          <div className="massing-section-head">
            <span className="massing-micro">Whole plan</span>
          </div>
          <Stats stats={plan.total} />
        </div>
      )}
    </div>
  );
}
