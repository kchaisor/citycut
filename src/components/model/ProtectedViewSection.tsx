import { getColour } from "../../lib/colours";
import { PROTECT_LEVELS, VIEW_TOP } from "../../lib/protectedViews";
import type { BuildingFeat } from "../../types";
import type { ModelPageViewModel } from "./useModelPage";

function buildingName(building: BuildingFeat | undefined, names: ReadonlyMap<number, string>): string {
  if (!building) return "Unnamed building";
  return names.get(building.id) ?? building.overtureName ?? "Unnamed building";
}

export function ProtectedViewSection({ vm }: { vm: ModelPageViewModel }) {
  const { vistas, tab, landmarkNames, displayModel } = vm;
  const { protect } = vistas;
  const { view, site, picking, viewer, landmarkId } = protect;
  const byId = new Map(displayModel.buildings.map((b) => [b.id, b]));
  const drawing = tab === "drawing";
  const ready = view?.status === "ready" ? view : null;
  const pickButton = (kind: "viewer" | "landmark" | "site", idle: string, busy: string) => (
    <button
      type="button"
      className={picking === kind ? "ac-seg-btn is-on" : "ac-seg-btn"}
      aria-pressed={picking === kind}
      disabled={!drawing}
      onClick={() => protect.setPicking(picking === kind ? null : kind)}
    >
      <span>{picking === kind ? busy : idle}</span>
    </button>
  );
  return (
    <div className="ac-section protect-section">
      <span className="ac-kicker">Protected view</span>
      <div className="ac-seg ac-seg-3" role="group" aria-label="Set a protected view">
        {pickButton("viewer", "Pick viewpoint", "Click the plan…")}
        {pickButton("landmark", "Pick landmark", "Click a building…")}
        <button type="button" className="ac-seg-btn" disabled={!viewer && landmarkId === null} onClick={() => protect.clear()}>
          <span>Clear</span>
        </button>
      </div>
      {!drawing ? <p className="ac-hint">Open Drawing to set a viewpoint and a landmark.</p> : null}
      {drawing && (!viewer || landmarkId === null) ? (
        <p className="ac-hint">
          {viewer ? "Now click the landmark building." : "Click where the viewer stands, then the landmark."}
        </p>
      ) : null}
      <div className="ac-pills" role="group" aria-label="Protect">
        {PROTECT_LEVELS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={protect.level === value ? "ac-seg-btn is-ink" : "ac-seg-btn"}
            aria-pressed={protect.level === value}
            onClick={() => protect.setLevel(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {view?.status === "no-height" ? <p className="ac-hint">The landmark has no height, so nothing can be tested.</p> : null}
      {view?.status === "inside-landmark" ? <p className="ac-hint">The viewpoint is inside the landmark. Pick another spot.</p> : null}
      {ready ? (
        <>
          <span className="walk-big protect-big">
            {ready.breaks.length === 0
              ? "View clear"
              : `${ready.breaks.length} building${ready.breaks.length === 1 ? "" : "s"} break${ready.breaks.length === 1 ? "s" : ""} the view`}
          </span>
          <p className="ac-note">Looking at {buildingName(byId.get(ready.landmarkId), landmarkNames)}.</p>
          {ready.breaks.length > 0 ? (
            <ul className="protect-list" aria-label="Buildings that break the view">
              {ready.breaks.slice(0, VIEW_TOP).map((b) => (
                <li key={b.buildingId}>
                  <span
                    className="walk-swatch"
                    style={{ background: getColour(b.part === "front" ? "--protect-front" : "--protect-behind") }}
                    aria-hidden="true"
                  />
                  <span className="protect-name">{buildingName(byId.get(b.buildingId), landmarkNames)}</span>
                  <span>{b.part === "front" ? "in front" : "behind"}</span>
                  <span className="mono">{Math.round(b.overM)} m over</span>
                </li>
              ))}
            </ul>
          ) : null}
          <span className="ac-kicker">Your site</span>
          <div className="ac-seg" role="group" aria-label="Pick a site">
            {pickButton("site", "Pick a site building", "Click a building…")}
          </div>
          {site ? (
            <p className="ac-note mono">
              {site.status === "outside"
                ? "Outside the view cone"
                : `Max height here without breaking the view: ${Math.round(site.maxM)} m (now ${Math.round(site.nowM)} m)`}
            </p>
          ) : null}
          <p className="ac-note">Heights are CityCut's model heights, not survey. A check, not a planning assessment.</p>
        </>
      ) : null}
    </div>
  );
}
