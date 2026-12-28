import { openRing, signedArea } from "./geo";
import {
  BLOCK_TYPES,
  BLOCK_TYPE_LABEL,
  DEFAULT_BLOCK_SETTINGS,
  FLOOR_RATIO,
  layoutParcel,
  polygonAreaM2,
  sanitizeSettings,
  type AutoLayout,
  type BlockSettings,
  type BlockType,
  type MasterPlanParcel,
  type ParcelPlan,
  type PlanCompare,
  type PlanOption,
} from "./masterPlan";
import {
  AUTO_DEFAULTS,
  applyLayout,
  blockersFor,
  candidateLayouts,
  lowRise,
  openSpaceSamples,
  parcelRules,
  shaded,
  toObstacle,
  winterSun,
  type Obstacle,
  type SiteContext,
} from "./masterPlanAuto";
import { autoPlan, sampleTries, searchNote, searchPlan, type PlanSearch, type SearchEntry } from "./masterPlanSearch";
import { editedPlan } from "./masterPlanEdit";
import { fitHomes } from "./masterPlanApartments";
import { offsetMultiPolygon } from "./polygonOffset";
import type { Pt } from "../types";

export const COMPARE = {
  guesses: true,
  storeys: {
    townhouses: { min: 2, max: 3 },
    perimeter: { min: 3, max: 10 },
    slabs: { min: 3, max: 15 },
    podiumTower: { min: 10, max: 60 },
  } as Record<BlockType, { min: number; max: number }>,
  startShare: 0.8,
  minCourtM: 12,
  stepUp: 2,
  under: 0.9,
  over: 1.15,
  sunlitLotShare: 0.25,
  townhouseEfficiency: 0.9,
  wallSampleM: 8,
  wallLevels: [1 / 6, 1 / 2, 5 / 6],
  weights: { openSun: 0.2, homeSun: 0.32, neighbours: 0.16, homes: 0.32 },
  lowWeight: 0.15,
  rows: 3,
  keep: 8,
  sameShare: 0.01,
};

type Rated = { type: BlockType; form: string; entry: SearchEntry; search: PlanSearch; score: number; homeSun: number; homes: number };

type CompareJob = {
  parcel: MasterPlanParcel;
  ratio: number | null;
  types: BlockType[];
  at: number;
  steps: ReturnType<typeof searchPlan> | null;
  rated: Rated[];
  tried: { plan: ParcelPlan; layout: AutoLayout; sun: number; best: boolean; type: BlockType }[];
};

export function layoutForm(layout: AutoLayout, plan: ParcelPlan): string {
  if (layout.courts) return layout.courts === "open" ? "open courtyard" : layout.courts === "lane" ? "two courtyards" : "two open courtyards";
  if (layout.breakM && plan.buildings.length > 1) return "split into short blocks";
  if (layout.northStep) return "low north wing";
  if (layout.towerWidthM) return "slim towers";
  return "";
}

export function settingsFor(type: BlockType, settings: BlockSettings, storeys = DEFAULT_BLOCK_SETTINGS[type].storeys): BlockSettings {
  const { setbackM, storeyHeightM, auto, anyType, floorRatio, homes } = sanitizeSettings(settings);
  return { ...DEFAULT_BLOCK_SETTINGS[type], storeys, setbackM, storeyHeightM, auto, anyType, floorRatio, homes };
}

export function builtSettings(settings: BlockSettings, plan: Pick<ParcelPlan, "built"> | null | undefined): BlockSettings {
  return plan?.built ? settingsFor(plan.built.type, settings, plan.built.storeys) : settings;
}

export function comparesTypes(parcel: MasterPlanParcel): boolean {
  return Boolean(parcel.settings.auto && parcel.settings.anyType && !parcel.blocks);
}

function typeAllowed(type: BlockType, parcel: MasterPlanParcel, maxStoreys: number | null): boolean {
  if (maxStoreys !== null && maxStoreys < COMPARE.storeys[type].min) return false;
  if (type !== "perimeter") return true;
  const { setbackM } = sanitizeSettings(parcel.settings);
  return offsetMultiPolygon([[parcel.ring]], -(setbackM + AUTO_DEFAULTS.perimeterDepthM + COMPARE.minCourtM / 2)).length > 0;
}

export function startRatio(parcel: MasterPlanParcel, ctx: SiteContext): number {
  const cap = parcelRules(parcel, ctx).rules?.maxStoreys ?? null;
  if (cap === null) return FLOOR_RATIO.open;
  let most = 0;
  for (const type of BLOCK_TYPES) {
    if (!typeAllowed(type, parcel, cap)) continue;
    const storeys = Math.min(cap, COMPARE.storeys[type].max);
    const at = { ...parcel, settings: settingsFor(type, parcel.settings, storeys) };
    const { rules } = parcelRules(at, ctx);
    for (const layout of candidateLayouts(at, ctx)) {
      if (layout.neighbourCap || layout.streetFront || layout.northStep || layout.courts) continue;
      const plan = applyLayout(at, { ...layout, rules }, ctx);
      if (plan.buildings.length === 0 || plan.warning) continue;
      if (rules?.coverageCap != null && plan.stats.coverage > rules.coverageCap + 1e-6) continue;
      most = Math.max(most, plan.stats.fsr);
    }
  }
  return most > 0 ? Math.max(FLOOR_RATIO.min, Math.round(most * COMPARE.startShare * 10) / 10) : FLOOR_RATIO.open;
}

function sunnyWallShare(plan: ParcelPlan, ctx: SiteContext, obstacles: Obstacle[]): number {
  const steps = winterSun(ctx.lat, ctx.lon);
  const stepHours = AUTO_DEFAULTS.sunStepMinutes / 60;
  const podiumM = Math.max(0, ...plan.buildings.filter((b) => b.role === "podium").map((b) => b.heightM));
  let lit = 0;
  let total = 0;
  for (const b of plan.buildings) {
    const ring = openRing(b.ring);
    const turn = signedArea(ring) > 0 ? 1 : -1;
    const base = b.role === "tower" ? podiumM : 0;
    if (b.heightM <= base) continue;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!;
      const c = ring[(i + 1) % ring.length]!;
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 2) continue;
      const n: Pt = [((c[1] - a[1]) / len) * turn, (-(c[0] - a[0]) / len) * turn];
      const facing = steps.filter((step) => step.dir[0] * n[0] + step.dir[1] * n[1] > 0.05);
      const count = Math.max(1, Math.round(len / COMPARE.wallSampleM));
      const weight = (len / count) * (b.heightM - base);
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        const p: Pt = [a[0] + (c[0] - a[0]) * t + n[0] * 0.3, a[1] + (c[1] - a[1]) * t + n[1] * 0.3];
        for (const level of COMPARE.wallLevels) {
          total += weight;
          const z = base + level * (b.heightM - base);
          const hours = facing.filter((step) => !shaded(p, z, step, obstacles, 300)).length * stepHours;
          if (hours >= AUTO_DEFAULTS.sunHoursTarget) lit += weight;
        }
      }
    }
  }
  return total > 0 ? lit / total : 0;
}

function sunlitLot(plan: ParcelPlan, ctx: SiteContext, obstacles: Obstacle[]): number {
  const steps = winterSun(ctx.lat, ctx.lon);
  const stepHours = AUTO_DEFAULTS.sunStepMinutes / 60;
  const lotM2 = plan.stats.parcelAreaM2;
  if (lotM2 <= 0) return 0;
  const spacing = Math.max(3, Math.sqrt(lotM2 / AUTO_DEFAULTS.maxSunSamples));
  const sunny = openSpaceSamples(plan, spacing).filter(
    ({ p, z }) => steps.filter((step) => !shaded(p, z, step, obstacles, 300)).length * stepHours >= AUTO_DEFAULTS.sunHoursTarget,
  );
  return (sunny.length * spacing * spacing) / lotM2;
}

function rate(type: BlockType, form: string, entry: SearchEntry, search: PlanSearch, ctx: SiteContext): Rated {
  const { plan } = entry;
  const lot = search.parcel;
  const steps = winterSun(ctx.lat, ctx.lon);
  const proposed = plan.buildings.map((b) => toObstacle(b.ring, b.heightM));
  const obstacles = [...proposed, ...blockersFor(plan, ctx, search.local, lot.ring)];
  const near = search.local.filter((o) => Math.hypot(o.box.minX - lot.ring[0]![0], o.box.minY - lot.ring[0]![1]) < 150).slice(0, 80);
  let lost = 0;
  for (const o of near) {
    const roof: Pt = [(o.box.minX + o.box.maxX) / 2, (o.box.minY + o.box.maxY) / 2];
    for (const step of steps) if (shaded(roof, o.heightM, step, proposed, 300)) lost++;
  }
  const homes = type === "townhouses" ? plan.buildings.length : (entry.apartments?.homes ?? 0);
  const efficiency = type === "townhouses" ? COMPARE.townhouseEfficiency : (entry.apartments?.efficiency ?? 0);
  const homeSun = sunnyWallShare(plan, ctx, obstacles);
  const w = COMPARE.weights;
  const plain =
    w.openSun * Math.min(1, sunlitLot(plan, ctx, obstacles) / COMPARE.sunlitLotShare) +
    w.homeSun * homeSun +
    w.neighbours * (near.length > 0 && steps.length > 0 ? 1 - lost / (near.length * steps.length) : 1) +
    w.homes * efficiency;
  const low = lowRise(plan);
  return { type, form, entry, search, homeSun, homes, score: plain * (1 - COMPARE.lowWeight) + low * COMPARE.lowWeight };
}

const jobs = new WeakMap<SiteContext, Map<string, CompareJob>>();

function jobFor(parcel: MasterPlanParcel, ctx: SiteContext): CompareJob {
  const byKey = jobs.get(ctx) ?? new Map<string, CompareJob>();
  jobs.set(ctx, byKey);
  const { setbackM, storeyHeightM, homes, floorRatio } = sanitizeSettings(parcel.settings);
  const key = JSON.stringify([parcel.id, parcel.ring, setbackM, storeyHeightM, homes, floorRatio]);
  const hit = byKey.get(key);
  if (hit) return hit;
  const job: CompareJob = { parcel, ratio: floorRatio ?? null, types: [...BLOCK_TYPES], at: 0, steps: null, rated: [], tried: [] };
  byKey.set(key, job);
  for (const old of byKey.keys()) {
    if (byKey.size <= COMPARE.keep) break;
    byKey.delete(old);
  }
  return job;
}

function finishType(job: CompareJob, type: BlockType, search: PlanSearch, goalM2: number, topStoreys: number, ctx: SiteContext): void {
  const forms = new Map<string, SearchEntry>();
  for (const entry of search.scored) {
    if (Math.max(...entry.plan.buildings.map((b) => b.storeys)) > topStoreys + COMPARE.stepUp) continue;
    const form = layoutForm(entry.layout, entry.plan);
    const held = forms.get(form);
    if (!held || entry.score > held.score) forms.set(form, entry);
  }
  if (forms.size === 0) return;
  const away = (entry: SearchEntry) => Math.abs(Math.log(entry.plan.stats.gfaM2 / goalM2));
  const inReach = [...forms].filter(([, e]) => reachOf(e.plan.stats.gfaM2 / goalM2) === "on");
  const kept = inReach.length > 0 ? inReach : [...forms].sort((a, b) => away(a[1]) - away(b[1])).slice(0, 1);
  for (const [form, entry] of kept) job.rated.push(rate(type, form, entry, { ...search, scored: [] }, ctx));
  job.tried.push(...search.scored.map(({ plan, layout, sun, best }) => ({ plan, layout, sun, best, type })));
}

function reachOf(share: number): PlanOption["reach"] {
  return share < COMPARE.under ? "under" : share > COMPARE.over ? "over" : "on";
}

function topStoreysFor(type: BlockType, parcel: MasterPlanParcel, ctx: SiteContext): number {
  return Math.min(COMPARE.storeys[type].max, parcelRules(parcel, ctx).rules?.maxStoreys ?? Infinity);
}

export function runCompare(parcel: MasterPlanParcel, ctx: SiteContext, budgetMs = Infinity): boolean {
  const job = jobFor(parcel, ctx);
  const until = performance.now() + budgetMs;
  job.ratio ??= startRatio(parcel, ctx);
  const goalM2 = job.ratio * polygonAreaM2([parcel.ring]);
  while (job.at < job.types.length) {
    const type = job.types[job.at]!;
    const top = topStoreysFor(type, parcel, ctx);
    if (!job.steps) {
      if (!typeAllowed(type, parcel, parcelRules(parcel, ctx).rules?.maxStoreys ?? null)) {
        job.at += 1;
        continue;
      }
      const goal = { floorM2: goalM2, min: Math.min(top, COMPARE.storeys[type].min), max: top, lowWeight: COMPARE.lowWeight };
      job.steps = searchPlan({ ...parcel, settings: settingsFor(type, parcel.settings) }, ctx, goal);
    }
    const step = job.steps.next();
    if (step.done) {
      finishType(job, type, step.value, goalM2, top, ctx);
      job.steps = null;
      job.at += 1;
    }
    if (performance.now() >= until) break;
  }
  return job.at >= job.types.length;
}

export function compareProgress(parcel: MasterPlanParcel, ctx: SiteContext): { done: number; total: number } {
  const job = jobFor(parcel, ctx);
  return { done: job.at, total: job.types.length };
}

const keyOf = (r: Pick<Rated, "type" | "form">) => `${r.type}:${r.form || "plain"}`;

function rankOptions(job: CompareJob, goalM2: number): { rows: Rated[]; best: Rated | null } {
  const gfa = (r: Rated) => r.entry.plan.stats.gfaM2;
  const on = (r: Rated, targetM2: number) => reachOf(gfa(r) / targetM2) === "on";
  const nearest = [...job.rated].sort((a, b) => Math.abs(Math.log(gfa(a) / goalM2)) - Math.abs(Math.log(gfa(b) / goalM2)))[0];
  if (!nearest) return { rows: [], best: null };
  const targetM2 = on(nearest, goalM2) ? goalM2 : gfa(nearest);
  const byScore = [...job.rated].sort((a, b) => b.score - a.score);
  const firsts = byScore.filter((r, i) => byScore.findIndex((other) => other.type === r.type) === i);
  const reaching = byScore.filter((r) => on(r, targetM2));
  const best = reaching[0]!;
  const lead = reaching.filter((r, i) => reaching.findIndex((other) => other.type === r.type) === i);
  const rest = firsts.filter((r) => !lead.some((l) => l.type === r.type)).sort((a, b) => Math.abs(Math.log(gfa(a) / targetM2)) - Math.abs(Math.log(gfa(b) / targetM2)));
  const differs = (r: Rated) => r.homes !== best.homes || Math.abs(gfa(r) / gfa(best) - 1) > COMPARE.sameShare;
  const spare = reaching.filter((r) => r.type === best.type && r !== best && differs(r));
  return { rows: [...lead, ...rest, ...spare].slice(0, COMPARE.rows), best };
}

function storeyRange(plan: ParcelPlan): { lowStoreys: number; highStoreys: number } {
  const levels = plan.buildings.filter((b) => b.role !== "podium").map((b) => b.storeys);
  return { lowStoreys: Math.min(...levels), highStoreys: Math.max(...levels) };
}

function optionOf(r: Rated, goalM2: number): PlanOption {
  return {
    key: keyOf(r),
    type: r.type,
    form: r.form,
    ...storeyRange(r.entry.plan),
    homes: r.homes,
    sunnyWalls: r.homeSun,
    fsr: r.entry.plan.stats.fsr,
    reach: reachOf(r.entry.plan.stats.gfaM2 / goalM2),
  };
}

function ratioWords(ratio: number): string {
  return `${Math.round(ratio * 10) / 10}:1`;
}

export function comparePlan(parcel: MasterPlanParcel, ctx: SiteContext): ParcelPlan {
  runCompare(parcel, ctx);
  const job = jobFor(parcel, ctx);
  const ratio = job.ratio ?? FLOOR_RATIO.open;
  const goalM2 = ratio * polygonAreaM2([parcel.ring]);
  const { rows, best } = rankOptions(job, goalM2);
  const compare: PlanCompare = { ratio, options: rows.map((r) => optionOf(r, goalM2)), picked: null, done: job.at, total: job.types.length };
  if (!best) return { ...layoutParcel(parcel), buildings: [], green: [], warning: "No block type fits this lot. Try a smaller setback, or turn Auto layout off.", compare };
  const choice = parcel.settings.choice ?? null;
  const picked = rows.find((r) => keyOf(r) === choice) ?? best;
  const { entry, search, type } = picked;
  const { lowStoreys, highStoreys } = storeyRange(entry.plan);
  const evened = Boolean(entry.layout.storeyMix) && lowStoreys === highStoreys;
  const short = reachOf(best.entry.plan.stats.gfaM2 / goalM2);
  const lead =
    picked !== best
      ? `${BLOCK_TYPE_LABEL[type]}, picked by you.`
      : short === "on"
        ? `${BLOCK_TYPE_LABEL[type]} scored best at ${ratioWords(ratio)}.`
        : `Nothing fits at ${ratioWords(ratio)}. ${BLOCK_TYPE_LABEL[type]} at ${ratioWords(entry.plan.stats.fsr)} is the closest.`;
  const blockers = blockersFor(entry.plan, ctx, search.local, parcel.ring);
  return {
    ...entry.plan,
    note: `${lead} ${searchNote(search, entry, ctx)}`,
    layout: evened ? { ...entry.layout, storeyMix: null } : entry.layout,
    built: { type, storeys: evened ? highStoreys : entry.storeys },
    compare: { ...compare, picked: keyOf(picked) },
    ...(choice === null ? { tries: sampleTries(job.tried, entry.plan, type, { ctx, local: blockers }) } : {}),
  };
}

export function planParcel(parcel: MasterPlanParcel, ctx: SiteContext | null): ParcelPlan {
  const plan = parcel.blocks
    ? editedPlan(parcel, parcel.blocks)
    : parcel.settings.auto && ctx
      ? parcel.settings.anyType
        ? comparePlan(parcel, ctx)
        : autoPlan(parcel, ctx)
      : parcel.settings.layout
        ? applyLayout(parcel, parcel.settings.layout, ctx)
        : layoutParcel(parcel);
  return { ...plan, homes: fitHomes(plan.buildings, sanitizeSettings(builtSettings(parcel.settings, plan))) };
}
