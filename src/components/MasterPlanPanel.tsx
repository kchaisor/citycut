import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import {
  BLOCK_TYPES,
  BLOCK_TYPE_LABEL,
  polygonAreaM2,
  sanitizeSettings,
  type BlockNumberKey,
  type BlockSettings,
  type MasterPlanParcel,
  type ParcelPlan,
  type ParcelStats,
  type PlanOption,
} from "../lib/masterPlan";
import { blockFrame, deleteBlock, inSetback, setBlockSize, setBlockStoreys } from "../lib/masterPlanEdit";
import { builtSettings } from "../lib/masterPlanCompare";
import { APARTMENTS, HOME_TYPES, homeMix, homesWords, type BlockHomes, type PlanHomes } from "../lib/masterPlanApartments";
import type { MasterPlan } from "./useMasterPlan";
import { facadeSunBlocksLine, facadeSunReceiver, facadeSunStats, type FacadeSunRecords } from "../lib/facadeSun";
import type { BuildingFeat } from "../types";

export type MasterPlanFacadeSun = { on: boolean; records: FacadeSunRecords | undefined; buildings: readonly BuildingFeat[] };

function FacadeSunLine({ facadeSun, parcelId }: { facadeSun: MasterPlanFacadeSun; parcelId: string | null }) {
  const ids = new Set(
    facadeSun.buildings
      .filter((b) => b.proposed && facadeSunReceiver(b) && (parcelId == null || b.proposed.parcelId === parcelId))
      .map((b) => b.id),
  );
  if (ids.size === 0) return null;
  const line = facadeSun.on && facadeSun.records ? facadeSunBlocksLine(facadeSunStats(facadeSun.records, ids)) : null;
  return (
    <p className="massing-helper" data-facade-sun-blocks>
      {line ?? (facadeSun.on ? "Facade sun: measuring…" : "Facade sun: turn on Sun hours and Facade sun in Solar Study to measure.")}
    </p>
  );
}

const FIELDS: { key: BlockNumberKey; label: string; step: number; only?: BlockSettings["type"][] }[] = [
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

function shownValue(settings: BlockSettings, parcelPlan: ParcelPlan | null, key: BlockNumberKey): number {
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

function Homes({ homes }: { homes: PlanHomes | BlockHomes }) {
  const efficiency = homes.gfaM2 > 0 ? homes.netM2 / homes.gfaM2 : 0;
  const thin = "loaded" in homes && homes.loaded === null && homes.gfaM2 > 0;
  return (
    <>
      <dl className="master-plan-stats">
        <div>
          <dt>Homes</dt>
          <dd>{homes.homes.toLocaleString()}</dd>
        </div>
        <div>
          <dt>Apartment %</dt>
          <dd>{Math.round(efficiency * 100)}%</dd>
        </div>
      </dl>
      <p className="massing-helper">
        {thin
          ? `Too thin for homes: under ${APARTMENTS.singleLoadedFromM} m deep.`
          : `${homesWords(homes.counts)}. ${homes.lifts === 0 && homes.stairs > 0 ? "Shares a joined block's lift" : `${homes.lifts} ${homes.lifts === 1 ? "lift" : "lifts"}`}, ${homes.stairs} ${homes.stairs === 1 ? "stair" : "stairs"}. Sizes are estimates.`}
      </p>
    </>
  );
}

function optionTitle(option: PlanOption): string {
  return option.form ? `${BLOCK_TYPE_LABEL[option.type]}, ${option.form}` : BLOCK_TYPE_LABEL[option.type];
}

function optionFacts(option: PlanOption): string {
  const storeys = option.lowStoreys === option.highStoreys ? `${option.highStoreys} storeys` : `${option.lowStoreys} to ${option.highStoreys} storeys`;
  return `${storeys} · ${option.homes.toLocaleString("en-AU")} homes · ${Math.round(option.sunnyWalls * 100)}% sunny walls`;
}

function optionRatio(option: PlanOption): string {
  const ratio = `${option.fsr.toFixed(1)}:1`;
  return option.reach === "under" ? `${ratio} at most` : option.reach === "over" ? `${ratio} at least` : ratio;
}

function CompareTypes({ plan, parcel, parcelPlan }: { plan: MasterPlan; parcel: MasterPlanParcel; parcelPlan: ParcelPlan }) {
  const compare = parcelPlan.compare;
  if (!compare) return null;
  const lotM2 = parcelPlan.stats.parcelAreaM2;
  const working = compare.done < compare.total;
  return (
    <div className="master-plan-compare" aria-busy={working}>
      {compare.ratio !== null && (
        <div className="massing-grid">
          <NumberField label="Floor space ratio" value={Math.round(compare.ratio * 100) / 100} step={0.1} onCommit={(v) => plan.setFloorRatio(parcel.id, v)} />
          <NumberField label="Floor area (m²)" value={Math.round(compare.ratio * lotM2)} step={100} onCommit={(v) => plan.setFloorRatio(parcel.id, v / Math.max(1, lotM2))} />
        </div>
      )}
      {working ? (
        <p className="massing-helper" role="status">
          Comparing block types…
        </p>
      ) : (
        compare.options.length > 0 && (
          <ul className="master-plan-parcels" aria-label="Best block types at this floor area">
            {compare.options.map((option) => (
              <li key={option.key}>
                <button type="button" className="master-plan-parcel master-plan-option" aria-pressed={option.key === compare.picked} onClick={() => plan.pickOption(parcel.id, option.key)}>
                  <span>{optionTitle(option)}</span>
                  <span className="massing-count">{optionRatio(option)}</span>
                  <span className="massing-count">{optionFacts(option)}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}

function HomeSizes({ plan, parcel }: { plan: MasterPlan; parcel: MasterPlanParcel }) {
  const mix = homeMix(parcel.settings);
  const set = (key: "sizesM2" | "shares", i: number, v: number) => {
    if (!Number.isFinite(v) || v < 0) return;
    const next = { sizesM2: [...mix.sizesM2], shares: [...mix.shares] };
    next[key][i] = key === "shares" ? v / 100 : v;
    plan.setHomes(parcel.id, next);
  };
  const shareSum = mix.shares.reduce((a, b) => a + b, 0) || 1;
  return (
    <details className="source-notes">
      <summary>Home sizes and mix (estimates)</summary>
      <div className="massing-grid">
        {HOME_TYPES.map((name, i) => (
          <NumberField key={`size-${name}-${mix.sizesM2[i]}`} label={`${name} (m²)`} value={mix.sizesM2[i]!} step={1} onCommit={(v) => set("sizesM2", i, v)} />
        ))}
        {HOME_TYPES.map((name, i) => (
          <NumberField
            key={`share-${name}-${mix.shares[i]}`}
            label={`${name} mix (%)`}
            value={Math.round((mix.shares[i]! / shareSum) * 100)}
            step={5}
            onCommit={(v) => set("shares", i, v)}
          />
        ))}
      </div>
      <p className="massing-helper">Room widths follow Victoria&apos;s Clause 58, stairs follow the 2025 building code, and homes per lift from 10 storeys follow the NSW guide. Home, wing and core sizes are estimates.</p>
      {parcel.settings.homes && (
        <div className="panel-toolbar">
          <button type="button" onClick={() => plan.setHomes(parcel.id, null)}>
            Default sizes
          </button>
        </div>
      )}
    </details>
  );
}

function SelectedBlock({ plan, parcel, parcelPlan, index }: { plan: MasterPlan; parcel: MasterPlanParcel; parcelPlan: ParcelPlan; index: number }) {
  const b = parcelPlan.buildings[index];
  if (!b) return null;
  const s = sanitizeSettings(parcel.settings);
  const f = blockFrame(b.ring);
  const length = Math.round((f.t1 - f.t0) * 10) / 10;
  const depth = Math.round((f.w1 - f.w0) * 10) / 10;
  const footprint = polygonAreaM2([b.ring, ...b.holes]);
  const setback = inSetback(parcel, { ring: b.ring, storeys: b.storeys, role: b.role });
  const edit = (fn: Parameters<MasterPlan["editBlocks"]>[1]) => plan.editBlocks(parcel.id, fn);
  return (
    <div className="massing-item master-plan-block" aria-label="Selected block">
      <div className="massing-section-head">
        <span className="massing-micro">Selected block</span>
        <span className="massing-count">
          {b.storeys} storeys · {Math.round(b.heightM * 10) / 10} m
        </span>
      </div>
      <div className="panel-toolbar master-plan-storeys">
        <button type="button" aria-label="One storey lower" disabled={b.storeys <= 1} onClick={() => edit((bl) => setBlockStoreys(bl, index, b.storeys - 1))}>
          −
        </button>
        <span className="massing-count">{b.storeys} storeys</span>
        <button type="button" aria-label="One storey higher" onClick={() => edit((bl) => setBlockStoreys(bl, index, b.storeys + 1))}>
          +
        </button>
      </div>
      <div className="massing-grid">
        <NumberField key={`len-${length}`} label="Length (m)" value={length} step={0.5} onCommit={(v) => edit((bl, ring) => setBlockSize(bl, index, v, depth, ring))} />
        <NumberField key={`dep-${depth}`} label="Depth (m)" value={depth} step={0.5} onCommit={(v) => edit((bl, ring) => setBlockSize(bl, index, length, v, ring))} />
      </div>
      <dl className="master-plan-stats">
        <div>
          <dt>Footprint</dt>
          <dd>{m2(footprint)}</dd>
        </div>
        <div>
          <dt>Floor area</dt>
          <dd>{m2(footprint * (b.role === "tower" ? Math.max(0, b.storeys - Math.min(s.podiumStoreys, b.storeys)) : b.storeys))}</dd>
        </div>
      </dl>
      {parcelPlan.homes?.blocks[index] && <Homes homes={parcelPlan.homes.blocks[index]} />}
      {setback && (
        <p className="massing-warning" role="status">
          This block now sits inside the setback.
        </p>
      )}
      <p className="massing-helper">Drag the block to move it, the roof arrow to change storeys, or a side handle to resize it.</p>
      <div className="panel-toolbar">
        <button
          type="button"
          onClick={() => {
            edit((bl) => deleteBlock(bl, index));
            plan.selectBlock(null);
          }}
        >
          Delete block
        </button>
        <button type="button" disabled={!plan.canUndo} onClick={plan.undo}>
          Undo
        </button>
      </div>
    </div>
  );
}

export function MasterPlanPanel({ plan, facadeSun }: { plan: MasterPlan; facadeSun?: MasterPlanFacadeSun }) {
  const selected = plan.parcels.find((p) => p.id === plan.selectedId) ?? null;
  const selectedPlan = selected ? plan.plans.find((p) => p.parcelId === selected.id) ?? null : null;
  const settings = selected ? builtSettings(selected.settings, selected.settings.auto ? selectedPlan : null) : null;
  const bestType = Boolean(selected?.settings.auto && selected.settings.anyType);
  const [confirmAuto, setConfirmAuto] = useState<string | null>(null);
  const [confirmBest, setConfirmBest] = useState(false);
  const askReplace = (id: string, best: boolean) => {
    setConfirmBest(best);
    setConfirmAuto(id);
  };
  const block = plan.selectedBlock;
  const fitted = plan.plans.flatMap((p) => (p.homes ? [p.homes] : []));
  const sumOf = (pick: (h: PlanHomes) => number) => fitted.reduce((a, h) => a + pick(h), 0);
  const allHomes: PlanHomes | null =
    fitted.length > 0
      ? {
          blocks: [],
          counts: [0, 1, 2, 3].map((i) => sumOf((h) => h.counts[i]!)),
          homes: sumOf((h) => h.homes),
          netM2: sumOf((h) => h.netM2),
          gfaM2: sumOf((h) => h.gfaM2),
          efficiency: 0,
          coreCount: sumOf((h) => h.coreCount),
          lifts: sumOf((h) => h.lifts),
          stairs: sumOf((h) => h.stairs),
        }
      : null;
  const { editBlocks, selectBlock, undo } = plan;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undo();
        return;
      }
      if (block && (event.key === "Delete" || event.key === "Backspace")) {
        event.preventDefault();
        editBlocks(block.parcelId, (bl) => deleteBlock(bl, block.index));
        selectBlock(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [block, editBlocks, selectBlock, undo]);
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
                      Parcel {index + 1} · {BLOCK_TYPE_LABEL[(parcel.settings.auto && parcelPlan?.built?.type) || parcel.settings.type]}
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

      {selected && settings && (
        <div className="massing-item">
          <div className="massing-section-head">
            <span className="massing-micro">Block type</span>
          </div>
          <div className="panel-toolbar master-plan-types">
            <button type="button" aria-pressed={bestType} onClick={() => (selected.blocks ? askReplace(selected.id, true) : plan.setBestType(selected.id))}>
              Best type
            </button>
            {BLOCK_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={!bestType && settings.type === type}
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
              onChange={(event) => {
                if (event.target.checked && selected.blocks) askReplace(selected.id, false);
                else plan.setAuto(selected.id, event.target.checked);
              }}
            />
          </label>
          {confirmAuto === selected.id && (
            <div className="massing-warning master-plan-confirm" role="alertdialog" aria-label="Replace your edits?">
              <span>Turning Auto on replaces your block edits.</span>
              <div className="panel-toolbar">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAuto(null);
                    if (confirmBest) plan.setBestType(selected.id);
                    else plan.setAuto(selected.id, true);
                  }}
                >
                  Replace edits
                </button>
                <button type="button" onClick={() => setConfirmAuto(null)}>
                  Keep edits
                </button>
              </div>
            </div>
          )}
          <p className="massing-helper">
            {bestType
              ? "Grows every block type to the floor area below and builds the best. Tap another to swap it in. Editing any other value turns Auto off."
              : selected.settings.auto
                ? "Tries several layouts and keeps the best for streets, neighbours and winter sun. Editing a value turns it off."
                : "Off: the layout uses the values below."}
          </p>
          {bestType && selectedPlan && <CompareTypes plan={plan} parcel={selected} parcelPlan={selectedPlan} />}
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
            {FIELDS.filter((f) => !f.only || f.only.includes(settings.type)).map((f) => (
              <NumberField
                key={`${selected.id}-${f.key}-${shownValue(settings, selectedPlan, f.key)}`}
                label={f.key === "depthM" ? depthLabel(settings.type) : f.label}
                value={shownValue(settings, selectedPlan, f.key)}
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
          {selectedPlan && facadeSun ? <FacadeSunLine facadeSun={facadeSun} parcelId={selected.id} /> : null}
          {selectedPlan?.homes && selectedPlan.buildings.length > 0 && <Homes homes={selectedPlan.homes} />}
          {selectedPlan?.homes && <HomeSizes plan={plan} parcel={selected} />}
          {selectedPlan?.note && (
            <p className="massing-helper master-plan-note" role="status">
              {selectedPlan.note}
            </p>
          )}
          {selected.blocks ? (
            <div className="panel-toolbar">
              <button type="button" onClick={() => plan.resetEdits(selected.id)}>
                Reset edits
              </button>
              <button type="button" disabled={!plan.canUndo} onClick={plan.undo}>
                Undo
              </button>
            </div>
          ) : (
            selectedPlan &&
            selectedPlan.buildings.length > 0 && <p className="massing-helper">Tap a block in 3D to change its height, move, resize or delete it.</p>
          )}
        </div>
      )}

      {selected && selectedPlan && block && block.parcelId === selected.id && (
        <SelectedBlock plan={plan} parcel={selected} parcelPlan={selectedPlan} index={block.index} />
      )}

      {plan.pickCredit && <p className="legend-note">{plan.pickCredit}</p>}

      {plan.parcels.length > 1 && (
        <div className="massing-item">
          <div className="massing-section-head">
            <span className="massing-micro">Whole plan</span>
          </div>
          <Stats stats={plan.total} />
          {facadeSun ? <FacadeSunLine facadeSun={facadeSun} parcelId={null} /> : null}
          {allHomes && <Homes homes={allHomes} />}
        </div>
      )}
    </div>
  );
}
