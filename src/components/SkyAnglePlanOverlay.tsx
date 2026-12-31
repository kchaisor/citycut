import { getColour, type ColourKey } from "../lib/colours";
import { screenDashPx, screenPx } from "../lib/lineweights";
import { svgPolyline } from "../lib/svgPlan";
import { skyBandIndex, type SkyAllWalls, type SkyScene, type SkySection } from "../lib/skyAngle";
import type { Pt } from "../types";

export const SKY_BAND_KEYS: readonly ColourKey[] = ["--sky-band-0", "--sky-band-1", "--sky-band-2", "--sky-band-3"];

const WINDOW_R_M = 2.5;

export function skyColourKey(angleDeg: number | null): ColourKey {
  const band = skyBandIndex(angleDeg);
  return band === null ? "--sky-open" : SKY_BAND_KEYS[band]!;
}

function along(section: SkySection, m: number): Pt {
  return [section.origin[0] + section.dir[0] * m, section.origin[1] + section.dir[1] * m];
}

export function SkyAnglePlanOverlay({
  scene,
  section,
  allWalls,
}: {
  scene: SkyScene;
  section: SkySection | null;
  allWalls: SkyAllWalls | null;
}) {
  const groups = new Map<ColourKey, string[]>();
  if (allWalls) {
    scene.pieces.forEach((piece, index) => {
      const angle = allWalls.angles[index];
      if (angle === undefined) return;
      const key = skyColourKey(angle);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(svgPolyline([piece.a, piece.b], false));
    });
  }
  const ink = getColour("--sky-window");
  const end = section ? along(section, section.worst ? section.worst.nearM : section.reachM) : null;
  return (
    <g data-sky-angle="true" aria-hidden="true">
      {[...groups].map(([key, paths]) => (
        <path
          key={key}
          data-sky-walls={key}
          d={paths.join(" ")}
          fill="none"
          stroke={getColour(key)}
          strokeWidth={screenPx(key === "--sky-open" ? 0.25 : 0.7)}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {section && end ? (
        <g data-sky-section="true">
          <path
            d={svgPolyline([section.origin, along(section, section.reachM)], false)}
            fill="none"
            stroke={ink}
            strokeWidth={screenPx(0.18)}
            strokeDasharray={`${screenDashPx(1.5)} ${screenDashPx(1)}`}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={svgPolyline([section.origin, end], false)}
            fill="none"
            stroke={getColour("--sky-sight")}
            strokeWidth={screenPx(0.5)}
            vectorEffect="non-scaling-stroke"
          />
          <circle cx={section.origin[0]} cy={-section.origin[1]} r={WINDOW_R_M} fill={ink} />
        </g>
      ) : null}
    </g>
  );
}
