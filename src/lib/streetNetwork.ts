import type { Pt, Ring } from "../types";
import type { WalkGraph } from "./walkability";

export const THROUGH_EDGE_BAND_M = 100;
export const THROUGH_STEPS = 4;
export const THROUGH_TOP_STREETS = 5;
export const THROUGH_SIDEWALK_M = 20;

export type StreetLink = { a: number; b: number; line: Pt[]; lengthM: number; name?: string };

export type StreetNetwork = {
  ends: Pt[];
  endpoint: Uint8Array;
  links: StreetLink[];
};

export type ThroughScope = { kind: "cut" } | { kind: "circle"; centre: Pt; radiusM: number };

export type ThroughJob = {
  nodeCount: number;
  linkA: Int32Array;
  linkB: Int32Array;
  linkLen: Float64Array;
  sources: Uint8Array;
};

export type ThroughCounts = { routes: Float64Array; pairs: number };

export type ThroughPiece = {
  line: Pt[];
  share: number;
  step: number;
  counted: boolean;
  name?: string;
  near?: { name: string; distM: number };
};

export type ThroughStreet = { label: string; share: number };

export type ThroughFace = { label: string; share: number; rank: number; of: number };

export type ThroughResult = {
  pieces: ThroughPiece[];
  top: ThroughStreet[];
  pairs: number;
  maxShare: number;
};

function dominantName(names: Map<string, number>): string | undefined {
  let best: string | undefined;
  let bestLen = 0;
  for (const [name, len] of names) {
    if (len > bestLen) {
      best = name;
      bestLen = len;
    }
  }
  return best;
}

export function buildStreetNetwork(graph: WalkGraph): StreetNetwork {
  const degree = graph.adjacency.map((list) => list.length);
  const keep = degree.map((d) => d !== 2);
  graph.adjacency.forEach((list, node) => {
    if (list.length !== 2) return;
    if ((graph.edges[list[0]!]!.name ?? "") !== (graph.edges[list[1]!]!.name ?? "")) keep[node] = true;
  });
  const endIndex = new Map<number, number>();
  const ends: Pt[] = [];
  const endFlags: number[] = [];
  const endOf = (node: number): number => {
    const found = endIndex.get(node);
    if (found !== undefined) return found;
    ends.push(graph.nodes[node]!);
    endFlags.push(degree[node] !== 2 ? 1 : 0);
    endIndex.set(node, ends.length - 1);
    return ends.length - 1;
  };
  const used = new Uint8Array(graph.edges.length);
  const links: StreetLink[] = [];
  const walk = (start: number, firstEdge: number) => {
    const line: Pt[] = [graph.nodes[start]!];
    const names = new Map<string, number>();
    let node = start;
    let edgeIndex = firstEdge;
    let lengthM = 0;
    for (;;) {
      used[edgeIndex] = 1;
      const edge = graph.edges[edgeIndex]!;
      lengthM += edge.lengthM;
      if (edge.name) names.set(edge.name, (names.get(edge.name) ?? 0) + edge.lengthM);
      node = edge.a === node ? edge.b : edge.a;
      line.push(graph.nodes[node]!);
      if (keep[node] || node === start) break;
      const next = graph.adjacency[node]!.find((i) => !used[i]);
      if (next === undefined) break;
      edgeIndex = next;
    }
    const name = dominantName(names);
    links.push({ a: endOf(start), b: endOf(node), line, lengthM, ...(name ? { name } : {}) });
  };
  graph.adjacency.forEach((list, node) => {
    if (!keep[node]) return;
    for (const edgeIndex of list) if (!used[edgeIndex]) walk(node, edgeIndex);
  });
  graph.adjacency.forEach((list, node) => {
    for (const edgeIndex of list) {
      if (used[edgeIndex]) continue;
      keep[node] = true;
      walk(node, edgeIndex);
    }
  });
  return { ends, endpoint: Uint8Array.from(endFlags), links };
}

export function throughJob(network: StreetNetwork, scope: ThroughScope): ThroughJob {
  const count = network.links.length;
  const linkA = new Int32Array(count);
  const linkB = new Int32Array(count);
  const linkLen = new Float64Array(count);
  network.links.forEach((link, i) => {
    linkA[i] = link.a;
    linkB[i] = link.b;
    linkLen[i] = link.lengthM;
  });
  const sources = new Uint8Array(network.ends.length);
  network.ends.forEach((at, i) => {
    if (!network.endpoint[i]) return;
    if (scope.kind === "circle" && Math.hypot(at[0] - scope.centre[0], at[1] - scope.centre[1]) > scope.radiusM) return;
    sources[i] = 1;
  });
  return { nodeCount: network.ends.length, linkA, linkB, linkLen, sources };
}

class Heap {
  private nodes: Int32Array;
  private keys: Float64Array;
  size = 0;
  constructor(capacity: number) {
    this.nodes = new Int32Array(capacity);
    this.keys = new Float64Array(capacity);
  }
  push(node: number, key: number) {
    if (this.size === this.nodes.length) {
      const nodes = new Int32Array(this.size * 2);
      const keys = new Float64Array(this.size * 2);
      nodes.set(this.nodes);
      keys.set(this.keys);
      this.nodes = nodes;
      this.keys = keys;
    }
    let i = this.size++;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.keys[parent]! <= key) break;
      this.nodes[i] = this.nodes[parent]!;
      this.keys[i] = this.keys[parent]!;
      i = parent;
    }
    this.nodes[i] = node;
    this.keys[i] = key;
  }
  popKey(): number {
    return this.keys[0]!;
  }
  pop(): number {
    const top = this.nodes[0]!;
    const lastNode = this.nodes[--this.size]!;
    const lastKey = this.keys[this.size]!;
    let i = 0;
    for (;;) {
      let child = 2 * i + 1;
      if (child >= this.size) break;
      if (child + 1 < this.size && this.keys[child + 1]! < this.keys[child]!) child += 1;
      if (this.keys[child]! >= lastKey) break;
      this.nodes[i] = this.nodes[child]!;
      this.keys[i] = this.keys[child]!;
      i = child;
    }
    this.nodes[i] = lastNode;
    this.keys[i] = lastKey;
    return top;
  }
}

const TIE_M = 1e-6;

export function countThroughRoutes(job: ThroughJob, onProgress?: (fraction: number) => void): ThroughCounts {
  const { nodeCount, linkA, linkB, linkLen, sources } = job;
  const start = new Int32Array(nodeCount + 1);
  for (let i = 0; i < linkA.length; i++) {
    start[linkA[i]! + 1]! += 1;
    start[linkB[i]! + 1]! += 1;
  }
  for (let i = 0; i < nodeCount; i++) start[i + 1]! += start[i]!;
  const fill = start.slice(0, nodeCount);
  const nextNode = new Int32Array(linkA.length * 2);
  const viaLink = new Int32Array(linkA.length * 2);
  for (let i = 0; i < linkA.length; i++) {
    const a = linkA[i]!;
    const b = linkB[i]!;
    nextNode[fill[a]!] = b;
    viaLink[fill[a]!++] = i;
    nextNode[fill[b]!] = a;
    viaLink[fill[b]!++] = i;
  }
  const routes = new Float64Array(linkA.length);
  const dist = new Float64Array(nodeCount);
  const sigma = new Float64Array(nodeCount);
  const delta = new Float64Array(nodeCount);
  const done = new Uint8Array(nodeCount);
  const order = new Int32Array(nodeCount);
  const heap = new Heap(Math.max(16, nodeCount));
  const sourceList: number[] = [];
  for (let i = 0; i < nodeCount; i++) if (sources[i]) sourceList.push(i);
  let pairs = 0;
  const tick = Math.max(1, Math.floor(sourceList.length / 50));
  sourceList.forEach((s, index) => {
    dist.fill(Infinity);
    sigma.fill(0);
    delta.fill(0);
    done.fill(0);
    dist[s] = 0;
    sigma[s] = 1;
    heap.size = 0;
    heap.push(s, 0);
    let settled = 0;
    while (heap.size > 0) {
      const key = heap.popKey();
      const v = heap.pop();
      if (done[v] || key > dist[v]!) continue;
      done[v] = 1;
      order[settled++] = v;
      for (let k = start[v]!; k < start[v + 1]!; k++) {
        const w = nextNode[k]!;
        if (done[w]) continue;
        const d = dist[v]! + linkLen[viaLink[k]!]!;
        if (d < dist[w]! - TIE_M) {
          dist[w] = d;
          sigma[w] = sigma[v]!;
          heap.push(w, d);
        } else if (Math.abs(d - dist[w]!) <= TIE_M) {
          sigma[w]! += sigma[v]!;
        }
      }
    }
    for (let i = settled - 1; i > 0; i--) {
      const w = order[i]!;
      if (sources[w]) pairs += 1;
      const carry = (sources[w] ? 1 : 0) + delta[w]!;
      for (let k = start[w]!; k < start[w + 1]!; k++) {
        const v = nextNode[k]!;
        if (!done[v] || Math.abs(dist[v]! + linkLen[viaLink[k]!]! - dist[w]!) > TIE_M) continue;
        const share = (sigma[v]! / sigma[w]!) * carry;
        routes[viaLink[k]!]! += share;
        delta[v]! += share;
      }
    }
    if (onProgress && (index + 1) % tick === 0) onProgress((index + 1) / sourceList.length);
  });
  for (let i = 0; i < routes.length; i++) routes[i]! /= 2;
  return { routes, pairs: pairs / 2 };
}

function midpoint(line: readonly Pt[]): Pt {
  return line[Math.floor(line.length / 2) - (line.length % 2 === 0 ? 1 : 0)]!;
}

function segmentDistance(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function lineDistance(p: Pt, line: readonly Pt[]): number {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) best = Math.min(best, segmentDistance(p, line[i]!, line[i + 1]!));
  return best;
}

export function throughStep(share: number, maxShare: number): number {
  if (maxShare <= 0 || share <= 0) return 0;
  return Math.min(THROUGH_STEPS - 1, Math.floor(Math.sqrt(share / maxShare) * THROUGH_STEPS));
}

export function summariseThrough(
  network: StreetNetwork,
  counts: ThroughCounts,
  clearanceM: (at: Pt) => number,
): ThroughResult {
  const pairs = counts.pairs;
  const raw = network.links.map((link, i) => {
    const share = pairs > 0 ? counts.routes[i]! / pairs : 0;
    const counted =
      clearanceM(network.ends[link.a]!) >= THROUGH_EDGE_BAND_M &&
      clearanceM(network.ends[link.b]!) >= THROUGH_EDGE_BAND_M;
    return { line: link.line, share, counted, ...(link.name ? { name: link.name } : {}) };
  });
  const maxShare = raw.reduce((m, piece) => (piece.counted ? Math.max(m, piece.share) : m), 0);
  const pieces: ThroughPiece[] = raw.map((piece) => ({ ...piece, step: piece.counted ? throughStep(piece.share, maxShare) : 0 }));
  const named = pieces.filter((piece) => piece.name);
  for (const piece of pieces) {
    if (piece.name || !piece.counted || piece.share <= 0) continue;
    const at = midpoint(piece.line);
    for (const other of named) {
      const d = lineDistance(at, other.line);
      if (!piece.near || d < piece.near.distM) piece.near = { name: other.name!, distM: d };
    }
  }
  const streetOf = (piece: ThroughPiece): string | undefined =>
    piece.name ?? (piece.near && piece.near.distM <= THROUGH_SIDEWALK_M ? piece.near.name : undefined);
  const byName = new Map<string, number>();
  const footpaths = new Map<string, number>();
  for (const piece of pieces) {
    if (!piece.counted || piece.share <= 0) continue;
    const street = streetOf(piece);
    const label = street ?? (piece.near ? `Footpath near ${piece.near.name}` : "Footpath");
    const into = street ? byName : footpaths;
    into.set(label, Math.max(into.get(label) ?? 0, piece.share));
  }
  const candidates = [...byName, ...footpaths].map(([label, share]) => ({ label, share }));
  candidates.sort((x, y) => y.share - x.share);
  const top: ThroughStreet[] = candidates.slice(0, THROUGH_TOP_STREETS);
  return { pieces, top, pairs, maxShare };
}

export function throughFace(result: ThroughResult, ring: Ring): ThroughFace | null {
  const counted = result.pieces.filter((piece) => piece.counted);
  if (counted.length === 0 || ring.length === 0) return null;
  let best: ThroughPiece | null = null;
  let bestD = Infinity;
  for (const piece of counted) {
    for (const corner of ring) {
      const d = lineDistance(corner, piece.line);
      if (d < bestD) {
        bestD = d;
        best = piece;
      }
    }
  }
  if (!best) return null;
  const rank = 1 + counted.filter((piece) => piece.share > best.share).length;
  const near = best.near && best.near.distM <= THROUGH_SIDEWALK_M ? best.near.name : undefined;
  return { label: best.name ?? near ?? "a footpath", share: best.share, rank, of: counted.length };
}

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  const suffix = ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${n % 10 > 3 ? "th" : suffix}`;
}
