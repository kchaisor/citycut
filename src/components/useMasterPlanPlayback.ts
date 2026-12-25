import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MasterPlanParcel, ParcelPlan } from "../lib/masterPlan";
import { MasterPlanPlayback } from "../lib/masterPlanPlayback";
import type { CityModel } from "../types";

const PLAYBACK_KEY = "citycut.masterPlanPlayback";

export type MasterPlanPlaybackState = {
  playback: MasterPlanPlayback;
  playingId: string | null;
  pill: string | null;
  skip: () => void;
  showSearch: boolean;
  setShowSearch: (on: boolean) => void;
};

function finalLabel(plan: ParcelPlan): string {
  const rules = plan.layout?.rules;
  const storeys = Math.max(0, ...plan.buildings.map((b) => b.storeys));
  return `Massing updated · ${rules ? `Clause ${rules.clause}` : "typical sizes"} · ${storeys} storeys`;
}

export function useMasterPlanPlayback(
  model: Pick<CityModel, "terrain" | "sideM">,
  parcels: MasterPlanParcel[],
  plans: ParcelPlan[],
): MasterPlanPlaybackState {
  const playback = useMemo(() => new MasterPlanPlayback(model), [model]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [pill, setPill] = useState<string | null>(null);
  const [showSearch, setShowSearchState] = useState(() => window.localStorage.getItem(PLAYBACK_KEY) !== "off");
  const seen = useRef<WeakSet<ParcelPlan> | null>(null);

  useEffect(() => {
    seen.current = null;
    return () => playback.stop();
  }, [playback]);

  useEffect(() => {
    const first = seen.current === null;
    const known = seen.current ?? new WeakSet<ParcelPlan>();
    seen.current = known;
    for (const plan of plans) {
      if (known.has(plan)) continue;
      known.add(plan);
      if (first || !showSearch || !plan.tries || plan.tries.length < 2) continue;
      const parcel = parcels.find((p) => p.id === plan.parcelId);
      if (!parcel?.settings.auto) continue;
      setPlayingId(plan.parcelId);
      playback.start(plan.tries, parcel.ring, finalLabel(plan), (step) => {
        if (step) setPill(step.label);
        else {
          setPill(null);
          setPlayingId(null);
        }
      });
      break;
    }
  }, [plans, parcels, playback, showSearch]);

  const skip = useCallback(() => playback.stop(), [playback]);

  useEffect(() => {
    if (!playingId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") playback.stop();
    };
    const onPointer = () => playback.stop();
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer, true);
    };
  }, [playingId, playback]);

  const setShowSearch = useCallback(
    (on: boolean) => {
      setShowSearchState(on);
      window.localStorage.setItem(PLAYBACK_KEY, on ? "on" : "off");
      if (!on) playback.stop();
    },
    [playback],
  );

  return { playback, playingId, pill, skip, showSearch, setShowSearch };
}
