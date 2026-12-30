import { SunHoursGroundLegendList } from "../SunHoursGroundLegendList";
import { sunHoursProgressStage } from "../../lib/sunHoursProgress";
import type { useSunHoursGround } from "../useSunHoursGround";
import { FACADE_SUN_MARKS_H, facadeSunFootnote } from "../../lib/facadeSun";

export function SunHoursLegendDock({
  sunHoursGround,
  embedded = false,
  pickedOnly = false,
}: {
  sunHoursGround: ReturnType<typeof useSunHoursGround>;
  embedded?: boolean;
  pickedOnly?: boolean;
}) {
  const { grid, resolution, targetResolution } = sunHoursGround;
  const pending = sunHoursGround.pending || sunHoursGround.pendingSurfaces;
  const facade = sunHoursGround.overlay?.facade;
  if (!grid && !pending) return null;
  return (
    <div
      className={embedded ? "sun-hours-card-legend" : "sun-hours-hud-card hud-card"}
      aria-label="Direct Sun Hours panel"
      data-sun-hours-ground-legend-dock
    >
      <SunHoursGroundLegendList
        compact
        maxHours={sunHoursGround.scaleMaxHours || (grid?.maxSunHours ?? 0)}
        resolution={grid ? resolution : null}
        pending={pending}
        pendingResolution={targetResolution}
        progress={sunHoursGround.progress}
        stage={sunHoursProgressStage(sunHoursGround.pendingSurfaces)}
        study={sunHoursGround.study}
        pickedOnly={pickedOnly}
        marks={facade ? FACADE_SUN_MARKS_H : []}
        extraFootnotes={facade ? [facadeSunFootnote(facade)] : []}
      />
    </div>
  );
}
