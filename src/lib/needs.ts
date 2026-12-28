import type { Pt, RoadFeat } from "../types";
import { buildWalkGraph, reachedSegments, type WalkPiece, type WalkSite } from "./walkability";

export const NEED_IDS = ["food", "health", "school", "childcare", "park", "transport", "shops"] as const;
export type NeedId = (typeof NEED_IDS)[number];

export const NEED_LABELS: Record<NeedId, string> = {
  food: "Food",
  health: "Health",
  school: "Schools",
  childcare: "Childcare",
  park: "Parks and play",
  transport: "Public transport",
  shops: "Everyday shops",
};

export const WALK_M_PER_MIN = 80;
export const NEEDS_MINUTES = 15;
export const NEEDS_REACH_M = WALK_M_PER_MIN * NEEDS_MINUTES;
export const NEEDS_SEARCH_MINUTES = 20;
export const NEEDS_SEARCH_M = WALK_M_PER_MIN * NEEDS_SEARCH_MINUTES;
export const NEEDS_BAND_MINUTES = [5, 10, 15] as const;
export const PLACE_SNAP_M = 80;
export const OVERTURE_MIN_CONFIDENCE = 0.6;

export type NeedPlace = { need: NeedId; name: string; at: Pt; source: string; edge?: Pt[] };

export type ReachedPlace = NeedPlace & { minutes: number };

export type NeedRow = {
  need: NeedId;
  nearest: ReachedPlace | null;
  within: number;
  unavailable: string | null;
  note: string | null;
};

export type NeedsResult =
  | { status: "no-streets" }
  | { status: "no-street-near-site" }
  | { status: "ready"; centre: Pt; reached: WalkPiece[]; rows: NeedRow[]; places: ReachedPlace[]; metCount: number };

const FOOD = new Set(["grocery_store", "supermarket", "farmers_market", "butcher_shop"]);
const HEALTH = new Set([
  "doctors_office",
  "family_practice",
  "general_practitioner",
  "public_health_clinic",
  "medical_center",
  "primary_care_or_general_clinic",
  "pharmacy",
  "drugstore",
]);
const CHILDCARE = new Set(["day_care_preschool", "child_care_and_day_care", "preschool", "kindergarten"]);
const SCHOOL = new Set([
  "school",
  "elementary_school",
  "primary_school",
  "middle_school",
  "high_school",
  "public_school",
  "private_school",
  "charter_school",
  "religious_school",
]);
const SHOPS = new Set(["cafe", "coffee_shop", "post_office", "bank", "bank_or_credit_union", "library"]);

export type OverturePlaceProps = {
  primary: string;
  basic: string;
  confidence: number;
  closed: boolean;
};

export function overturePlaceNeed(props: OverturePlaceProps, extras: { schools: boolean; hospitals: boolean }): NeedId | null {
  if (props.closed || props.confidence < OVERTURE_MIN_CONFIDENCE) return null;
  const has = (set: Set<string>) => set.has(props.primary) || set.has(props.basic);
  if (has(FOOD) || props.primary.endsWith("_grocery_store")) return "food";
  if (has(HEALTH)) return "health";
  if (extras.hospitals && (props.primary === "hospital" || props.basic === "hospital")) return "health";
  if (has(CHILDCARE)) return "childcare";
  if (extras.schools && has(SCHOOL)) return "school";
  if (has(SHOPS)) return "shops";
  return null;
}

export function overturePropsFromTile(raw: Record<string, unknown>): OverturePlaceProps {
  let primary = "";
  if (typeof raw.taxonomy === "string") {
    try {
      const parsed = JSON.parse(raw.taxonomy) as { primary?: unknown };
      if (typeof parsed.primary === "string") primary = parsed.primary;
    } catch {
      primary = "";
    }
  }
  const status = typeof raw.operating_status === "string" ? raw.operating_status.toLowerCase() : "";
  return {
    primary,
    basic: typeof raw.basic_category === "string" ? raw.basic_category : "",
    confidence: typeof raw.confidence === "number" ? raw.confidence : 0,
    closed: status.includes("closed"),
  };
}

export function vicmapFoiNeed(featureType: string, subtype: string): NeedId | null {
  const type = featureType.toLowerCase();
  const sub = subtype.toLowerCase();
  if (type === "education centre" && (sub.includes("primary") || sub.includes("secondary"))) return "school";
  if (type === "hospital") return "health";
  if (type === "care facility" && sub === "child care") return "childcare";
  return null;
}

export function vicmapRailNeed(featureTypeCode: string): NeedId | null {
  const code = featureTypeCode.toLowerCase();
  return code === "rail_station" || code === "tram station" ? "transport" : null;
}

export function overtureStopNeed(subtype: string, className: string): NeedId | null {
  if (subtype !== "transit") return null;
  return ["bus_stop", "railway_station", "bus_station", "ferry_terminal", "platform"].includes(className)
    ? "transport"
    : null;
}

export function overtureParkNeed(subtype: string, className: string, areaM2: number): NeedId | null {
  if (areaM2 < 1000) return null;
  if (subtype === "park" && className !== "dog_park") return "park";
  if (subtype === "recreation" && (className === "playground" || className === "recreation_ground")) return "park";
  return null;
}

function nearestPieceDistance(pieces: readonly WalkPiece[], points: readonly Pt[]): number {
  let best = Infinity;
  for (const piece of pieces) {
    for (const at of points) best = Math.min(best, pieceDistance(piece, at));
  }
  return best;
}

function pieceDistance(piece: WalkPiece, at: Pt): number {
  const dx = piece.b[0] - piece.a[0];
  const dy = piece.b[1] - piece.a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((at[0] - piece.a[0]) * dx + (at[1] - piece.a[1]) * dy) / len2));
  const off = Math.hypot(at[0] - (piece.a[0] + t * dx), at[1] - (piece.a[1] + t * dy));
  return off > PLACE_SNAP_M ? Infinity : piece.distM + off;
}

export function needsBand(minutes: number): number {
  const band = NEEDS_BAND_MINUTES.findIndex((limit) => minutes <= limit);
  return band === -1 ? NEEDS_BAND_MINUTES.length : band;
}

export function computeNeeds(
  roads: readonly RoadFeat[],
  site: WalkSite,
  places: readonly NeedPlace[],
  unavailable: Partial<Record<NeedId, string>> = {},
  notes: Partial<Record<NeedId, string>> = {},
): NeedsResult {
  const graph = buildWalkGraph(roads);
  if (graph.edges.length === 0) return { status: "no-streets" };
  const reached = reachedSegments(graph, site, NEEDS_SEARCH_M);
  if (!reached) return { status: "no-street-near-site" };
  const found: ReachedPlace[] = [];
  for (const place of places) {
    const distM = nearestPieceDistance(reached, place.edge && place.edge.length > 0 ? place.edge : [place.at]);
    if (!Number.isFinite(distM)) continue;
    found.push({ ...place, minutes: distM / WALK_M_PER_MIN });
  }
  found.sort((a, b) => a.minutes - b.minutes);
  const rows: NeedRow[] = NEED_IDS.map((need) => {
    const mine = found.filter((place) => place.need === need);
    return {
      need,
      nearest: mine[0] ?? null,
      within: mine.filter((place) => place.minutes <= NEEDS_MINUTES).length,
      unavailable: unavailable[need] ?? null,
      note: notes[need] ?? null,
    };
  });
  const metCount = rows.filter((row) => !row.unavailable && row.within > 0).length;
  return { status: "ready", centre: site.at, reached: reached.filter((p) => p.distM <= NEEDS_REACH_M), rows, places: found, metCount };
}
