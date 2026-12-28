import { analysisCardCollapsed } from "../../lib/analysisCards";
import { getColour } from "../../lib/colours";
import { SKY_BAND_EDGES_DEG, SKY_REACH_M, SKY_RULE_DEG, SKY_WINDOW_HEIGHTS_M, type SkySection } from "../../lib/skyAngle";
import { SKY_BAND_KEYS } from "../SkyAnglePlanOverlay";
import { PARTY_WALL_M, formatWallLength } from "../../lib/windowGaps";
import { AnalysisHudCard } from "./AnalysisHudCard";
import type { ModelPageViewModel } from "./useModelPage";

const W = 296;
const H = 160;
const PAD = 14;
const OWN_W_M = 8;


export function SkySectionDrawing({ section, windowHeightM }: { section: SkySection; windowHeightM: number }) {
  const lengthM = Math.min(section.reachM, Math.max(30, (section.worst?.farM ?? 0) + 10));
  const zs = [section.groundZ, section.windowZ, section.ownTopZ, ...section.obstructions.flatMap((o) => [o.baseZ, o.topZ])];
  const z0 = Math.min(...zs);
  const z1 = Math.max(...zs, section.windowZ + Math.tan((SKY_RULE_DEG * Math.PI) / 180) * lengthM * 0.5);
  const scale = Math.min((W - PAD * 2) / (lengthM + OWN_W_M), (H - PAD * 2) / Math.max(1, z1 - z0));
  const x = (m: number) => PAD + (m + OWN_W_M) * scale;
  const y = (z: number) => H - PAD - (z - z0) * scale;
  const ruleEnd = Math.min(lengthM, (z1 - section.windowZ) / Math.tan((SKY_RULE_DEG * Math.PI) / 180));
  const ruleZ = section.windowZ + Math.tan((SKY_RULE_DEG * Math.PI) / 180) * ruleEnd;
  const worst = section.worst;
  const label = section.angleDeg === null ? "Open sky" : `${Math.round(section.angleDeg)}°`;
  return (
    <svg className="sky-section" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Section from a ${windowHeightM} m window: ${label}`}>
      <line className="sky-section-ground" x1={x(-OWN_W_M)} y1={y(section.groundZ)} x2={x(lengthM)} y2={y(section.groundZ)} stroke={getColour("--sky-section-ground")} />
      <rect
        x={x(-OWN_W_M)}
        y={y(section.ownTopZ)}
        width={OWN_W_M * scale}
        height={Math.max(1, (section.ownTopZ - Math.min(section.groundZ, section.windowZ - windowHeightM)) * scale)}
        fill={getColour("--sky-section-own")}
      />
      {section.obstructions
        .filter((o) => o.nearM < lengthM)
        .map((o) => (
          <rect
            key={o.buildingId}
            data-sky-obstruction={o.buildingId}
            x={x(o.nearM)}
            y={y(o.topZ)}
            width={Math.max(1, (Math.min(o.farM, lengthM) - o.nearM) * scale)}
            height={Math.max(1, (o.topZ - o.baseZ) * scale)}
            fill={getColour(o === worst ? "--sky-section-worst" : "--sky-section-building")}
          />
        ))}
      <line
        className="sky-section-rule"
        x1={x(0)}
        y1={y(section.windowZ)}
        x2={x(ruleEnd)}
        y2={y(ruleZ)}
        stroke={getColour("--sky-rule")}
        strokeDasharray="4 3"
      />
      {worst ? (
        <line x1={x(0)} y1={y(section.windowZ)} x2={x(worst.nearM)} y2={y(worst.topZ)} stroke={getColour("--sky-sight")} strokeWidth={1.5} />
      ) : null}
      <circle cx={x(0)} cy={y(section.windowZ)} r={3} fill={getColour("--sky-window")} />
      <text className="sky-section-rule-label" x={x(ruleEnd)} y={y(ruleZ) - 4} textAnchor="end">
        {SKY_RULE_DEG}°
      </text>
      <text className="sky-section-angle" x={x(0) + 10} y={PAD + 4}>
        {label}
      </text>
    </svg>
  );
}

export function SkyAngleHudCard({ vm }: { vm: ModelPageViewModel }) {
  const { analysisCardOpen, toggleAnalysisCard, skyAngle, tab } = vm;
  const { section, picking, windowHeightM, colourAll, allWalls, scene } = skyAngle;
  const ownTooLow = section && scene ? scene.heightOf(scene.walls[scene.pieces[section.piece]!.wall]!.buildingId) < windowHeightM : false;
  const bandLabels = [`Under ${SKY_BAND_EDGES_DEG[0]}°`, ...SKY_BAND_EDGES_DEG.slice(0, -1).map((d, i) => `${d}–${SKY_BAND_EDGES_DEG[i + 1]}°`), `Over ${SKY_BAND_EDGES_DEG[SKY_BAND_EDGES_DEG.length - 1]}°`];
  return (
    <AnalysisHudCard
      kind="sky"
      title="Sky angle"
      label="Sky angle panel"
      className="sky-card"
      meta={section?.angleDeg != null ? `${Math.round(section.angleDeg)}° · ${windowHeightM} m` : `${windowHeightM} m window`}
      collapsed={analysisCardCollapsed(analysisCardOpen, "sky")}
      onToggle={() => toggleAnalysisCard("sky")}
    >
      <div className="ac-seg ac-seg-2" role="group" aria-label="Window">
        <button
          type="button"
          className={picking ? "ac-seg-btn is-on" : "ac-seg-btn"}
          aria-pressed={picking}
          disabled={tab !== "drawing"}
          onClick={() => skyAngle.setPicking(!picking)}
        >
          <span>{picking ? "Click a wall…" : "Pick a window"}</span>
        </button>
        <button type="button" className="ac-seg-btn" disabled={!section && !picking} onClick={() => skyAngle.reset()}>
          <span>Reset</span>
        </button>
      </div>
      <p className="ac-hint">
        {tab !== "drawing" ? "Open Drawing to pick a window on the plan." : "Click a building wall on the plan."}
      </p>
      <dl className="ac-kv">
        <dt>Window</dt>
        <dd>
          <div className="ac-pills" role="group" aria-label="Window height">
            {SKY_WINDOW_HEIGHTS_M.map((m) => (
              <button
                key={m}
                type="button"
                className={windowHeightM === m ? "ac-seg-btn is-ink" : "ac-seg-btn"}
                aria-pressed={windowHeightM === m}
                onClick={() => skyAngle.setWindowHeightM(m)}
              >
                {m} m
              </button>
            ))}
          </div>
        </dd>
      </dl>
      {section ? (
        <div className="ac-section">
          <span className="ac-kicker">Section</span>
          <SkySectionDrawing section={section} windowHeightM={windowHeightM} />
          {ownTooLow ? <p className="ac-note">This building is lower than the window height.</p> : null}
          <p className="ac-note">
            {section.party
              ? `Party wall: the next building is under ${PARTY_WALL_M} m away, so no window is assumed here.`
              : section.angleDeg === null
              ? `Open sky: no building within ${SKY_REACH_M} m.`
              : section.over
                ? `Over ${SKY_RULE_DEG}°: needs a fuller daylight check.`
                : `Under ${SKY_RULE_DEG}°: good daylight likely.`}
            {section.worst ? (
              <span className="mono">
                {" "}
                {Math.round(section.worst.topZ - section.worst.baseZ)} m high, {section.worst.nearM.toFixed(1)} m away.
              </span>
            ) : null}
          </p>
        </div>
      ) : null}
      <label className="arrow-check">
        <input type="checkbox" checked={colourAll} onChange={(event) => skyAngle.setColourAll(event.target.checked)} />
        <span>Colour all walls</span>
      </label>
      {allWalls ? (
        <ul className="walk-legend sky-legend" aria-label="Sky angle bands">
          {bandLabels.map((text, band) => (
            <li key={text}>
              <span className="walk-swatch" style={{ background: getColour(SKY_BAND_KEYS[band]!) }} aria-hidden="true" />
              <span>{text}</span>
              <span className="mono">{formatWallLength(allWalls.bandLengthM[band] ?? 0)}</span>
            </li>
          ))}
          <li>
            <span className="walk-swatch" style={{ background: getColour("--sky-open") }} aria-hidden="true" />
            <span>Open sky</span>
            <span className="mono">{formatWallLength(allWalls.openLengthM)}</span>
          </li>
        </ul>
      ) : null}
      <div className="ac-section">
        <p className="ac-note">
          BRE BR209, Site layout planning for daylight and sunlight: the {SKY_RULE_DEG}° test from the centre of the lowest
          window, a screening rule meant for less dense sites. Heights: buildings as in the cut.
        </p>
      </div>
    </AnalysisHudCard>
  );
}
