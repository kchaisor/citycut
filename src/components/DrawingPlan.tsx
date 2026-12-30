import { useEffect, useMemo, useRef, useState, type Dispatch } from "react";
import type { Pt } from "../types";
import { arrowToolRightClickAction, initialArrowToolState, type ArrowToolAction, type ArrowToolState } from "../lib/diagramArrowsTool";
import { DiagramArrowsDrawing, useDrawingArrowClicks } from "./DiagramArrowsDrawing";
import {
  haloMm,
  footpathEdgeSvgAttrs,
  readDrawingStyle,
  screenPenAttrs,
  type LineStyles,
  type StrokeStyle,
} from "../lib/drawingStyle";
import { figureGroundModelPaths, scaleBarMetres } from "../lib/figureGround";
import { circleRing, DEFAULT_SITE_FRAME_SHAPE, pointInSiteFrame } from "../lib/siteFrame";
import { openRing } from "../lib/geo";
import { LINE_MM, screenPx } from "../lib/lineweights";
import {
  importedMassingStrokeStyle,
  importedMassingUpperStrokeStyle,
  planBuildingStrokeStyle,
} from "../lib/planBuildingFill";
import { planPaths, svgPolyline, svgRings } from "../lib/svgPlan";
import { getColour } from "../lib/colours";
import { themeColor } from "../lib/themeColor";
import { useColourRevision } from "../lib/useColourRevision";
import type { BuildingFeat, CityModel, ImportedBuildingRef } from "../types";
import type { SectionKnifeToolState } from "../lib/sectionKnife/state";
import { SectionKnifePlanMarkers } from "./SectionKnifePlanMarkers";
import { HeliodonPlanOverlay } from "./HeliodonPlanOverlay";
import { WalkPlanReach } from "./WalkPlanOverlay";
import { WalkPlanTop, type ThroughOnPlan, type WalkOnPlan } from "./ThroughPlanOverlay";
import { NeedsPlanMarks, NeedsPlanReach } from "./NeedsPlanOverlay";
import { BikePlanOverlay } from "./BikePlanOverlay";
import type { BikeLoad } from "./model/useBikeLinks";
import type { NeedsResult } from "../lib/needs";
import { WindowGapsPlanOverlay } from "./WindowGapsPlanOverlay";
import type { WindowGapsResult } from "../lib/windowGaps";
import { SkyAnglePlanOverlay } from "./SkyAnglePlanOverlay";
import type { SkyAngle } from "./model/useSkyAngle";
import { VistasPlan } from "./ProtectedViewPlanOverlay";
import { RainPlanOverlay, type RainOnPlan } from "./RainPlanOverlay";
import type { Vistas } from "./model/useVistas";
import { OpenSpaceHeat, OpenSpaceSpot } from "./OpenSpacePlanOverlay";
import { importedPlanShadowRings, planShadowRings, type PlanShadowInput } from "../lib/buildingShadows";
import type { HeliodonDiagramInput } from "../lib/heliodonDiagram";
import { modelFrameSize } from "../lib/modelFrame";
import { planViewportExtentRect, type PlanViewport } from "../lib/planViewport";
import {
  SINGLE_SHADOW_OPACITY,
  SUN_STUDY_SHADOW_OPACITY,
  SUN_STUDY_TREE_OPACITY,
  estimatedHeightLabels,
  isClick,
  pickBuilding,
  sunStudyCasterModel,
  type SunStudyCasters,
  type SunStudyDate,
} from "../lib/sunStudyPlan";
import { heliodonLabelFontMetres } from "../lib/heliodonDiagram";
import { useSunStudyShadows } from "./useSunStudyShadows";
import { SunHoursGroundPlanOverlay } from "./SunHoursGroundPlanOverlay";
import { SunHoursRoofPlanOverlay } from "./SunHoursRoofPlanOverlay";
import { DrawingLandmarkLabels } from "./DrawingLandmarkLabels";
import type { LandmarkLabelSource } from "../lib/landmarkLabels";
import type { SunHoursGroundRaster } from "../lib/sunHoursGroundRaster";
import type { SunHoursGroundGrid } from "../lib/sunHoursGroundPlan";

const NO_SELECTION: readonly number[] = [];
const NO_LANDMARKS: readonly LandmarkLabelSource[] = [];
const NO_LANDMARK_NAMES: ReadonlyMap<number, string> = new Map();

export type DrawingKind = "site" | "figure-ground" | "exploded-axo" | "isometric";

function CasedLine({ d, stroke, paper }: { d: string; stroke: StrokeStyle; paper: string }) {
  if (!(stroke.mm > 0) || !d) return null;
  const halo = haloMm(stroke.mm);
  return (
    <g>
      {halo > stroke.mm && (
        <path
          d={d}
          fill="none"
          stroke={paper}
          strokeWidth={screenPx(halo)}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
      <path d={d} fill="none" {...screenPenAttrs(stroke)} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

const NO_ARROW_STATE = initialArrowToolState();
const noopArrowDispatch = () => undefined;

export function DrawingPlan({
  model,
  kind = "site",
  onScale,
  lineStyle,
  planScale = 1000,
  heliodon = null,
  castShadows = false,
  shadowInput = null,
  uniformBuildings = false,
  colourBySource = false,
  highlightManual = false,
  viewport,
  onViewportChange,
  fitCounter = 0,
  sunStudy = null,
  sunStudyMuted = false,
  sunStudyCasters = "all",
  sunStudySelected = NO_SELECTION,
  onSunStudyPick,
  onImportedPick,
  sectionKnife,
  sunHoursGroundGrid = null,
  sunHoursGroundScaleMax = 0,
  sunHoursRoofPlanRaster = null,
  landmarkLabels = NO_LANDMARKS,
  diagramArrows = null,
  walk = null,
  onBuildingPick,
  onWalkMove,
  through,
  needs = null,
  rain = null,
  openSpace = null,
  bike = null,
  windowGaps = null,
  windowGapsPicked = null,
  onGapPick,
  skyAngle = null,
  onSkyPick,
  vistas = null,
  onVistaPick,
  landmarkNames = NO_LANDMARK_NAMES,
}: {
  model: CityModel;
  kind?: DrawingKind;
  onScale?: (widthM: number) => void;
  lineStyle?: LineStyles;
  planScale?: number;
  heliodon?: HeliodonDiagramInput | null;
  castShadows?: boolean;
  shadowInput?: PlanShadowInput | null;
  uniformBuildings?: boolean;
  colourBySource?: boolean;
  highlightManual?: boolean;
  viewport?: PlanViewport;
  onViewportChange?: (view: PlanViewport) => void;
  fitCounter?: number;
  sunStudy?: SunStudyDate | null;
  sunStudyMuted?: boolean;
  sunStudyCasters?: SunStudyCasters;
  sunStudySelected?: readonly number[];
  onSunStudyPick?: (buildingId: number) => void;
  onImportedPick?: (ref: ImportedBuildingRef, clientX: number, clientY: number) => void;
  sectionKnife?: SectionKnifeToolState | null;
  sunHoursGroundGrid?: SunHoursGroundGrid | null;
  sunHoursGroundScaleMax?: number;
  sunHoursRoofPlanRaster?: SunHoursGroundRaster | null;
  landmarkLabels?: readonly LandmarkLabelSource[];
  diagramArrows?: { state: ArrowToolState; dispatch: Dispatch<ArrowToolAction> } | null;
  walk?: WalkOnPlan | null;
  onBuildingPick?: ((building: BuildingFeat) => void) | null;
  onWalkMove?: ((at: Pt) => void) | null;
  through?: ThroughOnPlan | null;
  needs?: Extract<NeedsResult, { status: "ready" }> | null;
  rain?: RainOnPlan | null;
  openSpace?: import("./model/useOpenSpace").OpenSpace | null;
  bike?: Extract<BikeLoad, { state: "ready" }> | null;
  windowGaps?: WindowGapsResult | null;
  windowGapsPicked?: number | null;
  onGapPick?: ((at: Pt) => void) | null;
  skyAngle?: SkyAngle | null;
  onSkyPick?: ((at: Pt) => void) | null;
  vistas?: Vistas | null;
  onVistaPick?: ((at: Pt, building: BuildingFeat | null) => void) | null;
  landmarkNames?: ReadonlyMap<number, string>;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [arrowHover, setArrowHover] = useState<Pt | null>(null);
  const drag = useRef<{ px: number; py: number; view: PlanViewport } | null>(null);
  const figure = kind === "figure-ground";
  const colourTick = useColourRevision();
  const style = useMemo(() => lineStyle ?? readDrawingStyle(), [lineStyle, colourTick]);
  const plan = useMemo(
    () =>
      planPaths(
        model,
        style.pathWidthM,
        style.contourIndexEvery,
        planScale,
        style.contourCoarseIntervalM,
        style.contourCoarseFromScale,
        {
          buildingColour: {
            colourByUse: !uniformBuildings && !colourBySource,
            uniformBuildings,
            colourBySource,
          },
          highlightManual,
          pathFilletM: style.pathFilletM,
        },
      ),
    [
      model,
      style.pathWidthM,
      style.contourIndexEvery,
      style.contourCoarseIntervalM,
      style.contourCoarseFromScale,
      planScale,
      uniformBuildings,
      colourBySource,
      highlightManual,
      style.pathFilletM,
      colourTick,
    ],
  );
  const frameShape = model.frameShape ?? DEFAULT_SITE_FRAME_SHAPE;
  const figurePaths = useMemo(
    () => (figure ? figureGroundModelPaths(model.buildings, model.sideM, frameShape) : []),
    [figure, model, frameShape],
  );
  const frameSize = useMemo(() => modelFrameSize(model), [model.sideM, model.widthM, model.heightM]);
  const fitted = useMemo(
    () => planViewportExtentRect(frameSize.widthM, frameSize.heightM),
    [frameSize.widthM, frameSize.heightM],
  );
  const [internalView, setInternalView] = useState<PlanViewport>(fitted);
  const view = viewport ?? internalView;
  const arrowClick = useDrawingArrowClicks({
    state: diagramArrows?.state ?? NO_ARROW_STATE,
    dispatch: diagramArrows?.dispatch ?? noopArrowDispatch,
    svgRef,
    viewWidthM: view.w,
  });
  const arrowToolOn = Boolean(diagramArrows?.state.active);
  const applyView = (next: PlanViewport | ((current: PlanViewport) => PlanViewport)) => {
    const resolved = typeof next === "function" ? next(viewport ?? internalView) : next;
    if (onViewportChange) onViewportChange(resolved);
    else setInternalView(resolved);
  };

  useEffect(() => {
    if (fitCounter > 0) applyView(fitted);
  }, [fitCounter, fitted]);

  useEffect(() => {
    if (viewport === undefined) setInternalView(fitted);
  }, [model.sideM, model.frameShape, fitted, viewport]);

  useEffect(() => {
    onScale?.(view.w);
  }, [onScale, view.w]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      const pixels = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      const factor = Math.exp(pixels * 0.0012);
      applyView((current) => {
        const w = current.w * factor;
        const h = current.h * factor;
        if (w < model.sideM * 0.04 || w > model.sideM * 6) return current;
        return {
          x: current.x + (current.w - w) * px,
          y: current.y + (current.h - h) * py,
          w,
          h,
        };
      });
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [model.sideM, view, internalView, onViewportChange]);

  const halfW = frameSize.widthM / 2;
  const halfH = frameSize.heightM / 2;
  const half = Math.max(halfW, halfH);
  const framePathD = useMemo(() => {
    if (frameShape === "circle") return svgPolyline(openRing(circleRing(model.sideM / 2)), true);
    return `M ${-halfW} ${-halfH} L ${halfW} ${-halfH} L ${halfW} ${halfH} L ${-halfW} ${halfH} Z`;
  }, [frameShape, frameSize.widthM, frameSize.heightM, model.sideM]);

  const empty = figure
    ? figurePaths.length === 0
    : model.buildings.length === 0 &&
      model.roads.length === 0 &&
      model.areas.length === 0 &&
      model.trees.length === 0 &&
      plan.contours.length === 0;
  const framePx = screenPx(LINE_MM.frame);
  const notePx = screenPx(LINE_MM.annotation);
  const barMetres = scaleBarMetres(model.sideM);
  const barThickness = Math.max(model.sideM * 0.005, 0.6);
  const barY = half + model.sideM * 0.028;
  const northR = model.sideM * 0.0155;
  const northCx = half - northR - model.sideM * 0.004;
  const northCy = -half - model.sideM * 0.033;
  const northTick = northR * 0.32;
  const northApexY = northCy - northR * 1.28;
  const northWingW = northR * 0.52;
  const northWingY = northCy + northR * 0.68;
  const northNotchY = northCy + northR * 0.32;
  const canvas = useMemo(() => themeColor("--drawing-bg"), [colourTick]);
  const figureFill = getColour("--figure-fill");
  const blockFill = getColour("--block-plan");
  const greenFill = getColour("--green-fill");
  const waterFill = getColour("--water-fill");
  const treeFill = getColour("--tree-fill");
  const planEmpty = getColour("--plan-empty");
  const shadowFill = getColour("--shadow-fill");
  const study = figure ? null : sunStudy;
  const casterModel = useMemo(
    () => sunStudyCasterModel(model, sunStudyCasters, sunStudySelected),
    [model, sunStudyCasters, sunStudySelected],
  );
  const studyShadows = useSunStudyShadows(casterModel, study);
  const selectedIds = useMemo(() => new Set(sunStudySelected), [sunStudySelected]);
  const estFont = heliodonLabelFontMetres(planScale, 5);
  const estLabels = useMemo(
    () => (study ? estimatedHeightLabels(casterModel.buildings, sunStudySelected, estFont) : []),
    [study, casterModel, sunStudySelected, estFont],
  );
  const studyShadowFill = getColour("--sun-study-shadow");
  const upperStroke = useMemo(() => importedMassingUpperStrokeStyle(style), [style]);
  const studySunFill = getColour("--sun-study-sun");
  const muted = Boolean(study) && sunStudyMuted;
  const mutedFill = (key: Parameters<typeof getColour>[0], normal: string) => (muted ? getColour(key) : normal);
  const annotationInk = figure ? figureFill : getColour("--sun-compass-label");
  const shadowRings = useMemo(() => {
    if (!shadowInput || figure || study) return [];
    return planShadowRings(casterModel, shadowInput, castShadows);
  }, [castShadows, figure, casterModel, shadowInput, study]);
  const importedShadowReady = useMemo(() => {
    if (!shadowInput) return false;
    return importedPlanShadowRings(casterModel, shadowInput, true).length > 0;
  }, [casterModel, shadowInput]);
  const annotations = (
    <>
      <g aria-hidden="true" className="plan-north-arrow">
        <circle
          cx={northCx}
          cy={northCy}
          r={northR}
          fill="none"
          stroke={annotationInk}
          strokeWidth={1.2}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={northCx - northR - northTick}
          y1={northCy}
          x2={northCx - northR * 0.55}
          y2={northCy}
          stroke={annotationInk}
          strokeWidth={notePx}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={northCx + northR * 0.55}
          y1={northCy}
          x2={northCx + northR + northTick}
          y2={northCy}
          stroke={annotationInk}
          strokeWidth={notePx}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={northCx}
          y1={northCy + northR * 0.45}
          x2={northCx}
          y2={northCy + northR + northTick}
          stroke={annotationInk}
          strokeWidth={notePx}
          vectorEffect="non-scaling-stroke"
        />
        <polygon
          points={`${northCx},${northApexY} ${northCx - northWingW},${northWingY} ${northCx},${northNotchY}`}
          fill={annotationInk}
          stroke={annotationInk}
          strokeWidth={1}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <polygon
          points={`${northCx},${northApexY} ${northCx + northWingW},${northWingY} ${northCx},${northNotchY}`}
          fill={canvas}
          stroke={annotationInk}
          strokeWidth={1}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <text
          x={northCx}
          y={northApexY - northR * 0.38}
          textAnchor="middle"
          fontSize={model.sideM * 0.016}
          fontWeight={700}
          letterSpacing="0.08em"
          fill={annotationInk}
          fontFamily="Inter, Helvetica, Arial, sans-serif"
        >
          N
        </text>
      </g>
      <g aria-hidden="true" className="plan-scale-bar">
        <rect x={-half} y={barY} width={barMetres / 2} height={barThickness} fill={annotationInk} />
        <rect
          x={-half}
          y={barY}
          width={barMetres}
          height={barThickness}
          fill="none"
          stroke={annotationInk}
          strokeWidth={notePx}
          vectorEffect="non-scaling-stroke"
        />
        <text
          x={-half + barMetres + model.sideM * 0.012}
          y={barY + barThickness * 0.85}
          fontSize={model.sideM * 0.02}
          fill={annotationInk}
          fontFamily="Helvetica, Arial, sans-serif"
        >
          {barMetres} m
        </text>
      </g>
    </>
  );

  return (
    <svg
      ref={svgRef}
      className={figure ? "plan figure-ground" : "plan"}
      viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
      role="img"
      aria-label={figure ? "Figure-ground plan" : "Vector site plan"}
      style={{ userSelect: "none", WebkitUserSelect: "none" }}
      onDoubleClick={() => {
        if (!arrowToolOn) applyView(fitted);
      }}
      onContextMenu={(event) => {
        if (arrowToolOn && diagramArrows?.state.draft) event.preventDefault();
      }}
      onMouseDown={(event) => {
        event.preventDefault();
        window.getSelection?.()?.removeAllRanges?.();
      }}
      onPointerDown={(event) => {
        event.preventDefault();
        window.getSelection?.()?.removeAllRanges?.();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        drag.current = { px: event.clientX, py: event.clientY, view };
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        const svg = svgRef.current;
        if (arrowToolOn && svg && !start) {
          const ctm = svg.getScreenCTM?.();
          if (ctm) {
            const local = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
            setArrowHover([local.x, -local.y]);
          }
        }
        if (!start || !svg) return;
        event.preventDefault();
        window.getSelection?.()?.removeAllRanges?.();
        const rect = svg.getBoundingClientRect();
        const dx = ((event.clientX - start.px) / rect.width) * start.view.w;
        const dy = ((event.clientY - start.py) / rect.height) * start.view.h;
        const next = { ...start.view, x: start.view.x - dx, y: start.view.y - dy };
        if (onViewportChange) onViewportChange(next);
        else setInternalView(next);
      }}
      onPointerUp={(event) => {
        const start = drag.current;
        drag.current = null;
        const svg = svgRef.current;
        if (!start || !svg) return;
        if (arrowToolOn && isClick(event.clientX - start.px, event.clientY - start.py)) {
          if (onViewportChange) onViewportChange(start.view);
          else setInternalView(start.view);
          if (event.button === 2) {
            const action = arrowToolRightClickAction(diagramArrows!.state);
            if (action) diagramArrows!.dispatch(action);
            return;
          }
          arrowClick(event.clientX, event.clientY);
          return;
        }
        const pickSunStudy = study && onSunStudyPick;
        if (!pickSunStudy && !onImportedPick && !onBuildingPick && !onGapPick && !onSkyPick && !onVistaPick && !openSpace?.picking) return;
        if (!isClick(event.clientX - start.px, event.clientY - start.py)) return;
        const ctm = svg.getScreenCTM?.();
        let x: number;
        let y: number;
        if (ctm) {
          const local = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
          x = local.x;
          y = local.y;
        } else {
          const rect = svg.getBoundingClientRect();
          x = start.view.x + ((event.clientX - rect.left) / rect.width) * start.view.w;
          y = start.view.y + ((event.clientY - rect.top) / rect.height) * start.view.h;
        }
        if (onViewportChange) onViewportChange(start.view);
        else setInternalView(start.view);
        if (onVistaPick) {
          onVistaPick([x, -y], pickBuilding(model.buildings, [x, -y]));
          return;
        }
        if (onBuildingPick) {
          const hit = pickBuilding(model.buildings, [x, -y]);
          if (hit) onBuildingPick(hit);
          return;
        }
        const pointPick = (openSpace?.picking ? openSpace.pickAt : null) ?? onSkyPick ?? onGapPick;
        if (pointPick) {
          pointPick([x, -y]);
          return;
        }
        if (!pickSunStudy) {
          const importedHit = pickBuilding(
            model.buildings.filter((building) => building.importedBuilding && !building.importedMassingShadowCaster),
            [x, -y],
          );
          if (importedHit?.importedBuilding) onImportedPick!(importedHit.importedBuilding, event.clientX, event.clientY);
          return;
        }
        const hit = pickBuilding(model.buildings, [x, -y]);
        if (hit) onSunStudyPick(hit.id);
      }}
    >
      <rect x={view.x} y={view.y} width={view.w} height={view.h} fill={canvas} />
      <rect
        data-cut-frame="1"
        x={-halfW}
        y={-halfH}
        width={frameSize.widthM}
        height={frameSize.heightM}
        fill={canvas}
      />
      {figure ? (
        <>
          {figurePaths.map((d, index) => (
            <path key={`f${index}`} d={d} fill={figureFill} fillRule="evenodd" />
          ))}
          {plan.importedUpperLevels.map((level, levelIndex) => (
            <g key={`fig-imu${levelIndex}`} aria-hidden="true">
              {level.lines.map((line, lineIndex) => (
                <path
                  key={`fig-imul${lineIndex}`}
                  d={svgPolyline(openRing(line), true)}
                  fill="none"
                  stroke={getColour("--imported-massing-upper-stroke")}
                  strokeWidth={screenPx(upperStroke.mm)}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </g>
          ))}
          <path
            d={framePathD}
            fill="none"
            stroke={figureFill}
            strokeWidth={framePx}
            vectorEffect="non-scaling-stroke"
          />
          {annotations}
        </>
      ) : (
        <>
            {plan.blocks.map((rings, index) => (
              <path key={`b${index}`} d={svgRings(rings)} fill={mutedFill("--sun-study-block", blockFill)} />
            ))}
            {plan.green.map((rings, index) => (
              <path key={`g${index}`} d={svgRings(rings)} fill={mutedFill("--sun-study-green", greenFill)} {...screenPenAttrs(style.green)} />
            ))}
            {plan.water.map((rings, index) => (
              <path key={`w${index}`} d={svgRings(rings)} fill={mutedFill("--sun-study-water", waterFill)} {...screenPenAttrs(style.water)} />
            ))}
            {plan.pathFill.length > 0 && (
              <path
                d={plan.pathFill.map((polygon) => svgRings(polygon)).join(" ")}
                fill={mutedFill("--sun-study-path", style.pathFill)}
                fillRule="evenodd"
                {...(muted
                  ? { stroke: getColour("--sun-study-path-edge"), strokeWidth: screenPx(0.1), vectorEffect: "non-scaling-stroke" as const }
                  : footpathEdgeSvgAttrs(style))}
              />
            )}
            {plan.contours.map((line, index) => (
              <path
                key={`c${index}`}
                d={svgPolyline(line, false)}
                fill="none"
                {...screenPenAttrs(
                  plan.contourIndex[index] ? { ...style.contour, mm: style.contourIndexMm } : style.contour,
                  "miter",
                )}
              />
            ))}
            {plan.roadFill.length > 0 && (
              <path
                d={plan.roadFill.map((polygon) => svgRings(polygon)).join(" ")}
                fill={
                  muted
                    ? mutedFill("--sun-study-road", style.roadFill)
                    : uniformBuildings
                      ? getColour("--uniform-road")
                      : style.roadFill
                }
                fillRule="evenodd"
                {...(style.kerbOn ? screenPenAttrs(style.kerb) : { stroke: "none" })}
              />
            )}
            {plan.rails.map((rail, index) => (
              <CasedLine key={`l${index}`} d={svgPolyline(rail, false)} stroke={style.rail} paper={canvas} />
            ))}
            {plan.trams.map((tram, index) => (
              <path key={`tr${index}`} d={svgPolyline(tram, false)} fill="none" {...screenPenAttrs(style.tram)} strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {importedShadowReady ? <g aria-hidden="true" data-imported-shadow="true" /> : null}
            {study &&
              studyShadows.layers.map((layer) => (
                <g key={`ss${layer.hour}`} data-shadow-hour={layer.hour}>
                  {layer.rings.map((rings, index) => (
                    <path
                      key={index}
                      d={svgRings(rings)}
                      fill={studyShadowFill}
                      fillOpacity={SUN_STUDY_SHADOW_OPACITY}
                      fillRule="evenodd"
                      stroke="none"
                    />
                  ))}
                </g>
              ))}
            {shadowRings.map((rings, index) => (
              <path
                key={`sh${index}`}
                data-plan-shadow="single"
                d={svgRings(rings)}
                fill={shadowFill}
                fillOpacity={SINGLE_SHADOW_OPACITY}
                fillRule="evenodd"
                stroke="none"
              />
            ))}
            {sunHoursGroundGrid && (
              <SunHoursGroundPlanOverlay
                grid={sunHoursGroundGrid}
                scaleMaxHours={sunHoursGroundScaleMax || sunHoursGroundGrid.maxSunHours}
              />
            )}
            {openSpace?.result ? <OpenSpaceHeat result={openSpace.result} /> : null}
            {walk && !through ? <WalkPlanReach result={walk} /> : null}
            {needs ? <NeedsPlanReach result={needs} framePathD={framePathD} /> : null}
            {plan.buildings.map((building, index) => (
              <path
                key={`b${index}`}
                {...(building.imported ? { "data-imported-podium": true } : {})}
                d={svgRings(building.rings)}
                fill={
                  sunHoursRoofPlanRaster
                    ? "none"
                    : muted && !building.site
                      ? getColour("--sun-study-building")
                      : building.fill
                }
                fillRule="evenodd"
                {...screenPenAttrs(
                  building.imported
                    ? importedMassingStrokeStyle(style)
                    : building.site
                      ? style.siteBuilding
                      : planBuildingStrokeStyle(style, uniformBuildings, false),
                  "miter",
                )}
              />
            ))}
            {sunHoursRoofPlanRaster ? <SunHoursRoofPlanOverlay raster={sunHoursRoofPlanRaster} /> : null}
            {plan.importedUpperLevels.map((level, levelIndex) => (
              <g key={`imu${levelIndex}`} data-upper-z={level.z} aria-hidden="true">
                {level.lines.map((line, lineIndex) => (
                  <path
                    key={`imul${lineIndex}`}
                    data-imported-upper-outline="true"
                    d={svgPolyline(openRing(line), true)}
                    fill="none"
                    {...screenPenAttrs(upperStroke, "miter")}
                  />
                ))}
              </g>
            ))}
            {study &&
              model.buildings
                .filter((building) => selectedIds.has(building.id))
                .map((building) => (
                  <path
                    key={`sel${building.id}`}
                    data-selected-building={building.id}
                    d={svgRings([building.ring, ...building.holes])}
                    fill={studySunFill}
                    fillOpacity={0.85}
                    fillRule="evenodd"
                    stroke={annotationInk}
                    strokeWidth={screenPx(0.35)}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
            {(model.siteBoundaryLines ?? []).map((line, index) => (
              <path
                key={`sb${index}`}
                d={svgPolyline(line, false)}
                fill="none"
                {...screenPenAttrs(style.siteBoundary)}
              />
            ))}
            {plan.trees.map((tree, index) => (
              <circle
                key={`t${index}`}
                cx={tree.east}
                cy={-tree.north}
                r={tree.r}
                fill={mutedFill("--sun-study-tree", treeFill)}
                fillOpacity={muted ? SUN_STUDY_TREE_OPACITY : style.treeFillOpacity}
                {...screenPenAttrs(style.tree)}
              />
            ))}
            {sectionKnife?.active ? (
              <SectionKnifePlanMarkers
                model={model}
                tool={sectionKnife}
                svgRef={svgRef}
                viewWidthM={view.w}
              />
            ) : null}
            {rain ? <RainPlanOverlay rain={rain} model={model} paper={canvas} /> : null}
            {bike ? <BikePlanOverlay load={bike} framePathD={framePathD} planScale={planScale} /> : null}
            <path d={framePathD} fill="none" {...screenPenAttrs(style.frame, "miter")} />
            {vistas ? <VistasPlan vistas={vistas} model={model} landmarkNames={landmarkNames} planScale={planScale} paper={canvas} /> : null}
            {skyAngle?.scene ? (
              <SkyAnglePlanOverlay scene={skyAngle.scene} section={skyAngle.section} allWalls={skyAngle.allWalls} />
            ) : null}
            {openSpace?.spot ? <OpenSpaceSpot spot={openSpace.spot} /> : null}
            {windowGaps ? <WindowGapsPlanOverlay result={windowGaps} picked={windowGapsPicked} planScale={planScale} /> : null}
            <WalkPlanTop walk={walk} through={through} svgRef={svgRef} onMove={onWalkMove} framePathD={framePathD} />
            {needs ? (
              <NeedsPlanMarks
                result={needs}
                framePathD={framePathD}
                planScale={planScale}
                inCut={(place) => pointInSiteFrame(place.at, model.sideM, frameShape, frameSize)}
              />
            ) : null}
            {heliodon && <HeliodonPlanOverlay input={heliodon} planScale={planScale} sideM={model.sideM} sunStudy={study} />}
            {study && annotations}
            {estLabels.length > 0 && (
              <g className="sun-study-est" aria-hidden="true" fontFamily="Helvetica, Arial, sans-serif">
                {estLabels.map((label) => (
                  <text
                    key={label.id}
                    x={label.at[0]}
                    y={-label.at[1]}
                    fontSize={estFont}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={annotationInk}
                  >
                    {label.text}
                  </text>
                ))}
              </g>
            )}
        </>
      )}
      {figure && heliodon && (
        <HeliodonPlanOverlay input={heliodon} planScale={planScale} sideM={model.sideM} />
      )}
      {diagramArrows && (
        <DiagramArrowsDrawing
          model={model}
          state={diagramArrows.state}
          dispatch={diagramArrows.dispatch}
          svgRef={svgRef}
          viewWidthM={view.w}
          viewHeightM={view.h}
          hover={arrowHover}
        />
      )}
      {landmarkLabels.length > 0 && <DrawingLandmarkLabels labels={landmarkLabels} view={view} svgRef={svgRef} />}
      {empty && (
        <text x={0} y={0} textAnchor="middle" fontSize={model.sideM * 0.04} fill={planEmpty}>
          {figure ? "No building footprints in this frame" : "Nothing mapped in this frame"}
        </text>
      )}
    </svg>
  );
}
