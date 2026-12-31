import {
  BLOCK_TYPE_LABEL,
  layoutParcel,
  polygonAreaM2,
  sanitizeSettings,
  type AutoLayout,
  type AutoTry,
  type BlockType,
  type HeightMix,
  type MasterPlanParcel,
  type ParcelPlan,
} from "./masterPlan";
import {
  AUTO_DEFAULTS,
  SUN_GLOW_CELL_M,
  applyLayout,
  autoNote,
  blockersFor,
  candidateLayouts,
  localObstacles,
  lowRise,
  parcelRules,
  ruledSettings,
  streetAxisDeg,
  sunCells,
  sunScores,
  tryLabel,
  tunedMix,
  winterSun,
  type Obstacle,
  type SiteContext,
} from "./masterPlanAuto";
import { fitHomes, type PlanHomes } from "./masterPlanApartments";
import { MASSING, breakWidth } from "./masterPlanMassing";
import { rulesWords } from "./masterPlanStandards";

type TryEntry = { plan: ParcelPlan; layout: AutoLayout; sun: number; best: boolean; type?: BlockType };

export function sampleTries(
  scored: TryEntry[],
  winner: ParcelPlan,
  type: BlockType,
  glow?: { ctx: SiteContext; local: Obstacle[] },
): AutoTry[] {
  const path = glow ? winterSun(glow.ctx.lat, glow.ctx.lon) : undefined;
  const maxHours = path ? path.length * (AUTO_DEFAULTS.sunStepMinutes / 60) : undefined;
  const total = scored.length;
  const at = scored.findIndex((s) => s.plan === winner);
  const others = scored.map((s, i) => ({ ...s, i })).filter((s) => s.i !== at);
  const step = Math.max(1, others.length / (AUTO_DEFAULTS.playbackTries - 1));
  const picked: typeof others = [];
  for (let k = 0; k < others.length && picked.length < AUTO_DEFAULTS.playbackTries - 1; k += step) picked.push(others[Math.floor(k)]!);
  picked.sort((a, b) => a.i - b.i);
  const toTry = (s: (typeof others)[number], best: boolean): AutoTry => ({
    buildings: s.plan.buildings,
    index: s.i + 1,
    total,
    label: s.type ? `${BLOCK_TYPE_LABEL[s.type].toLowerCase()}, ${tryLabel(s.layout, s.type)}` : tryLabel(s.layout, type),
    sun: s.sun,
    best,
    ...(glow ? { sunCells: sunCells(s.plan, glow.ctx, glow.local), cellM: SUN_GLOW_CELL_M, sunPath: path, maxHours } : {}),
  });
  const out = picked.map((s) => toTry(s, false));
  if (at >= 0) out.push(toTry({ ...scored[at]!, i: at }, true));
  return out;
}

export type SearchGoal = { floorM2: number; min: number; max: number; lowWeight: number };

export type SearchEntry = {
  plan: ParcelPlan;
  layout: AutoLayout;
  storeys: number;
  score: number;
  best: boolean;
  sun: number;
  apartments: PlanHomes | null;
};

export type PlanSearch = {
  parcel: MasterPlanParcel;
  scored: SearchEntry[];
  chosen: SearchEntry | null;
  fallback: ParcelPlan;
  local: Obstacle[];
  zone: string | null;
  nearby: boolean;
  overCap: boolean;
};

function growToGoal(parcel: MasterPlanParcel, layout: AutoLayout, ctx: SiteContext, goal: SearchGoal): { layout: AutoLayout; plan: ParcelPlan; storeys: number } {
  const s = sanitizeSettings(parcel.settings);
  const clampStoreys = (n: number) => Math.min(goal.max, Math.max(goal.min, n));
  const miss = (plan: ParcelPlan) => (plan.buildings.length === 0 || plan.warning ? Infinity : Math.abs(plan.stats.gfaM2 / goal.floorM2 - 1));
  const attempt = (storeys: number) => {
    const at = { ...parcel, settings: { ...parcel.settings, storeys } };
    const own = { ...layout, rules: parcelRules(at, ctx).rules };
    return { layout: own, plan: applyLayout(at, own, ctx), storeys };
  };
  let storeys = clampStoreys(s.storeys);
  let held = attempt(storeys);
  let last = held;
  const seen = new Set([storeys]);
  while (seen.size < 4) {
    if (last.plan.buildings.length === 0 || last.plan.warning) storeys = goal.max;
    else {
      const podiums = last.plan.buildings.filter((b) => b.role === "podium");
      const levels = podiums.length > 0 ? Math.min(s.podiumStoreys, storeys) : 0;
      const podiumM2 = podiums.reduce((sum, b) => sum + polygonAreaM2([b.ring, ...b.holes]) * b.storeys, 0);
      const perStorey = (last.plan.stats.gfaM2 - podiumM2) / Math.max(1, storeys - levels);
      storeys = clampStoreys(levels + Math.round((goal.floorM2 - podiumM2) / Math.max(1, perStorey)));
    }
    if (seen.has(storeys)) break;
    seen.add(storeys);
    last = attempt(storeys);
    if (miss(last.plan) < miss(held.plan)) held = last;
  }
  return held;
}

export function* searchPlan(parcel: MasterPlanParcel, ctx: SiteContext, goal?: SearchGoal): Generator<void, PlanSearch> {
  const { zone, rules, nearby } = parcelRules(parcel, ctx);
  const base = sanitizeSettings(parcel.settings);
  const s = { ...base, ...ruledSettings(base, rules) };
  const ruled: MasterPlanParcel = { ...parcel, settings: s };
  const at = (storeys: number): MasterPlanParcel => (goal ? { ...parcel, settings: { ...parcel.settings, storeys } } : parcel);
  const results: { layout: AutoLayout; plan: ParcelPlan; storeys: number }[] = [];
  for (const candidate of candidateLayouts(ruled, ctx)) {
    const layout = { ...candidate, rules };
    results.push(goal ? growToGoal(parcel, layout, ctx, goal) : { layout, plan: applyLayout(parcel, layout, ctx), storeys: s.storeys });
    yield;
  }
  const built = results.filter((r) => r.plan.buildings.length > 0 && !r.plan.warning);
  const cap = rules?.coverageCap ?? null;
  const capOf = (layout: AutoLayout) => (goal ? (layout.rules?.coverageCap ?? null) : cap);
  const fits = (r: { plan: ParcelPlan; layout: AutoLayout }) => {
    const most = capOf(r.layout);
    return most === null || r.plan.stats.coverage <= most + 1e-6;
  };
  const withinCap = built.filter(fits);
  const overCap = withinCap.length === 0 && built.length > 0;
  const usable = overCap ? [built.reduce((a, b) => (b.plan.stats.coverage < a.plan.stats.coverage ? b : a))] : withinCap;
  const local = localObstacles(parcel, ctx);
  const fallback = results[0]?.plan ?? layoutParcel(parcel);
  const scored: SearchEntry[] = [];
  if (usable.length === 0) return { parcel, scored, chosen: null, fallback, local, zone, nearby, overCap };
  const fullGfa = goal ? goal.floorM2 : Math.max(...usable.map((r) => r.plan.stats.gfaM2));
  const w = AUTO_DEFAULTS.weights;
  let chosen: SearchEntry | null = null;
  const judge = (plan: ParcelPlan, layout: AutoLayout, storeys: number) => {
    const { sun, facade, neighbours } = sunScores(plan, ctx, local, blockersFor(plan, ctx, local, parcel.ring));
    const over = goal ? Math.max(0, plan.stats.gfaM2 / fullGfa - (1 + MASSING.gfaTolerance)) * 2 : 0;
    const fit = fullGfa > 0 ? Math.min(1, plan.stats.gfaM2 / (fullGfa * (1 - MASSING.gfaTolerance))) - over : 0;
    const apartments = fitHomes(plan.buildings, s, false);
    const plain = w.fit * fit + w.sun * sun + w.facade * facade + w.neighbours * neighbours + w.apartments * (apartments?.efficiency ?? 0);
    const score = goal ? plain * (1 - goal.lowWeight) + goal.lowWeight * lowRise(plan) : plain;
    const best = chosen === null || score > chosen.score + 1e-9;
    const entry: SearchEntry = { plan, layout, storeys, score, best, sun, apartments };
    if (best) chosen = entry;
    scored.push(entry);
    return entry;
  };
  for (const r of usable) {
    judge(r.plan, r.layout, r.storeys);
    yield;
  }
  if (s.type !== "townhouses") {
    const seen = new Set<string>();
    const tops = [...scored]
      .sort((a, b) => b.score - a.score)
      .filter((e) => {
        const key = `${Math.round(e.plan.stats.gfaM2)}:${e.score.toFixed(4)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, MASSING.refineTop);
    const mixes: HeightMix[] = ["even", "stepped", "varied"];
    for (const top of tops) {
      const own = goal ? top.layout.rules : rules;
      const breaks = s.type === "podiumTower" ? [null] : [null, breakWidth(own?.separationM)];
      let local3: SearchEntry = top;
      for (const breakM of breaks) {
        let evenGfa = 0;
        for (const heights of mixes) {
          if (breakM === null && heights === "even") {
            evenGfa = top.plan.stats.gfaM2;
            continue;
          }
          if ((top.layout.northStep || top.layout.courts) && heights !== "even") continue;
          const layout: AutoLayout = { ...top.layout, breakM, heights, storeyMix: null };
          const plan = applyLayout(at(top.storeys), layout, ctx);
          if (plan.buildings.length === 0 || plan.warning) continue;
          if (!overCap && !fits({ plan, layout })) continue;
          if (heights === "even") evenGfa = plan.stats.gfaM2;
          else if (plan.stats.gfaM2 < evenGfa * (1 - MASSING.gfaTolerance)) continue;
          const entry = judge(plan, layout, top.storeys);
          if (entry.score > local3.score) local3 = entry;
          yield;
        }
      }
      if (top.layout.northStep || top.layout.courts) continue;
      const mix = tunedMix(local3.plan, ctx, top.storeys, own?.maxStoreys ?? null);
      if (!mix) continue;
      const layout: AutoLayout = { ...local3.layout, heights: "tuned", storeyMix: mix };
      const plan = applyLayout(at(top.storeys), layout, ctx);
      if (plan.buildings.length > 0 && plan.stats.gfaM2 >= local3.plan.stats.gfaM2 * (1 - MASSING.gfaTolerance)) judge(plan, layout, top.storeys);
      yield;
    }
  }
  return { parcel, scored, chosen, fallback, local, zone, nearby, overCap };
}

export function searchNote(search: PlanSearch, entry: SearchEntry, ctx: SiteContext): string {
  const { parcel, zone, nearby, overCap } = search;
  const rules = entry.layout.rules ?? null;
  const streetAxis = streetAxisDeg(parcel, ctx.roads) !== null;
  const fitted = entry.apartments;
  const homesWhy = fitted && fitted.homes > 0 ? ` Sized for ${Math.round(fitted.efficiency * 100)}% apartment space, ${fitted.coreCount} ${fitted.coreCount === 1 ? "core" : "cores"} (estimates).` : "";
  const why = `${autoNote({ layout: entry.layout, plan: entry.plan, sunShare: entry.sun }, sanitizeSettings(parcel.settings).type, entry.storeys, streetAxis)}${homesWhy}`;
  const standard = rules
    ? `${rulesWords(rules)}.${overCap ? ` No layout fits the ${Math.round((rules.coverageCap ?? 1) * 100)}% coverage cap; this is the closest.` : ""}`
    : zone
      ? `The ${zone} zone has no housing standard defaults here, so typical sizes are used.`
      : "No Victorian zone found for this lot, so typical sizes are used.";
  return `${why} ${standard}${nearby ? " The zone is read from the nearest buildings, because none stand on this lot." : ""}`;
}

export function autoPlan(parcel: MasterPlanParcel, ctx: SiteContext): ParcelPlan {
  const steps = searchPlan(parcel, ctx);
  let step = steps.next();
  while (!step.done) step = steps.next();
  const search = step.value;
  const { chosen, scored } = search;
  if (!chosen) return search.fallback;
  const blockers = blockersFor(chosen.plan, ctx, search.local, parcel.ring);
  const tries = sampleTries(scored, chosen.plan, sanitizeSettings(parcel.settings).type, { ctx, local: blockers });
  return { ...chosen.plan, note: searchNote(search, chosen, ctx), layout: chosen.layout, tries };
}
