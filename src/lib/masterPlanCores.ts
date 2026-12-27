export const CORE_RULES = {
  minStoreys: 2,
  tallAboveM: 25,
  sprinkleredFromStoreys: 4,
  doorToStairM: { sprinklered: 12, other: 6 },
  betweenStairsM: { sprinklered: 60, other: 45 },
  minApartM: 9,
  tallStairsPerFloor: 2,
  liftCore: { lengthsM: [5.5, 8, 10, 12], depthM: 6 },
  stairCore: { lengthM: 5, depthM: 3 },
  endInsetM: 4,
  homesPerLift: { from10Storeys: 40, lower: 80 },
  fewerHomesPerLiftFrom: 10,
};

export type StairRule = { doorM: number; apartM: number; perFloor: number };
export type WingPart = { lengthM: number; storeys: number };

export function stairRule(storeys: number, topFloorM: number): StairRule {
  const R = CORE_RULES;
  const tall = topFloorM > R.tallAboveM + 1e-6;
  const kind = !tall && storeys >= R.sprinkleredFromStoreys ? "sprinklered" : "other";
  return { doorM: R.doorToStairM[kind], apartM: R.betweenStairsM[kind], perFloor: tall ? R.tallStairsPerFloor : 1 };
}

export function liftCoreLengthM(lifts: number): number {
  const lengths = CORE_RULES.liftCore.lengthsM;
  return lengths[Math.max(1, Math.min(lengths.length, lifts)) - 1]!;
}

export function homesPerLift(storeys: number): number {
  return storeys >= CORE_RULES.fewerHomesPerLiftFrom ? CORE_RULES.homesPerLift.from10Storeys : CORE_RULES.homesPerLift.lower;
}

export function placeCores(parts: WingPart[], topFloorM: number, endHomeM = 0): number[][] {
  const R = CORE_RULES;
  const rule = stairRule(Math.max(0, ...parts.map((p) => p.storeys)), topFloorM);
  const starts: number[] = [];
  let run = 0;
  for (const p of parts) {
    starts.push(run);
    run += p.lengthM;
  }
  const out: number[][] = parts.map(() => []);
  const halfStair = R.stairCore.lengthM / 2;
  const edge = (i: number) => Math.min(R.endInsetM, parts[i]!.lengthM / 2);
  const add = (atM: number, first: number, last: number) => {
    let i = first;
    while (i < last && atM >= starts[i]! + parts[i]!.lengthM) i++;
    const local = Math.max(edge(i), Math.min(parts[i]!.lengthM - edge(i), atM - starts[i]!));
    out[i]!.push(local);
  };
  const middle = (first: number, last: number, atM: number) => {
    let best = atM;
    let off = Infinity;
    for (let i = first; i <= last; i++) {
      const at = starts[i]! + Math.max(edge(i), Math.min(parts[i]!.lengthM - edge(i), atM - starts[i]!));
      if (Math.abs(at - atM) < off) {
        off = Math.abs(at - atM);
        best = at;
      }
    }
    return best;
  };
  const cover = (first: number, last: number) => {
    const from = starts[first]!;
    const to = starts[last]! + parts[last]!.lengthM;
    const length = to - from;
    const reach = rule.doorM + halfStair + endHomeM;
    const apart = first === last ? rule.apartM : rule.apartM - R.endInsetM;
    const placed = () =>
      out
        .flatMap((cores, i) => (i >= first && i <= last ? cores.map((c) => starts[i]! + c) : []))
        .sort((a, b) => a - b);
    if (placed().length === 0) {
      const single = rule.perFloor === 1 ? middle(first, last, from + length / 2) : null;
      if (single !== null && single - from <= reach + 1e-6 && to - single <= reach + 1e-6) {
        add(single, first, last);
        return;
      }
      const n = Math.max(2, 1 + Math.ceil((length - 2 * reach) / apart - 1e-6));
      const inset = Math.max(Math.min(halfStair, length / 2), Math.min(reach, length / (2 * n), (length - R.minApartM) / 2));
      const head = Math.min(inset, parts[first]!.lengthM - edge(first));
      const tail = Math.min(inset, parts[last]!.lengthM - edge(last));
      for (let k = 0; k < n; k++) add(from + head + ((length - head - tail) * k) / (n - 1), first, last);
    }
    const head = from + Math.min(reach, parts[first]!.lengthM - edge(first));
    const tail = to - Math.min(reach, parts[last]!.lengthM - edge(last));
    if (placed()[0]! - from > reach + 1e-6) add(head, first, last);
    if (to - placed().at(-1)! > reach + 1e-6) add(tail, first, last);
    const now = placed();
    for (let k = 1; k < now.length; k++) {
      const gap = now[k]! - now[k - 1]!;
      if (gap <= rule.apartM + 1e-6) continue;
      const extra = Math.ceil(gap / apart) - 1;
      for (let j = 1; j <= extra; j++) add(now[k - 1]! + (gap * j) / (extra + 1), first, last);
    }
    if (placed().length < rule.perFloor) add(placed()[0]! - from > to - placed()[0]! ? from + edge(first) : to - edge(last), first, last);
  };
  const levels = [...new Set(parts.map((p) => p.storeys))].filter((n) => n >= R.minStoreys).sort((a, b) => b - a);
  for (const level of levels) {
    for (let i = 0; i < parts.length; i++) {
      if (parts[i]!.storeys < level) continue;
      let j = i;
      while (j + 1 < parts.length && parts[j + 1]!.storeys >= level) j++;
      cover(i, j);
      i = j;
    }
  }
  return out.map((cores) => cores.sort((a, b) => a - b));
}
