import { useEffect, useState } from "react";
import { attachShiftPickPass } from "../../lib/shiftPickPass";
import { BuildingHeightPopover, ImportedBuildingPopover } from "../BuildingHeightPopover";
import { LoadingHudPill } from "../LoadingHudPill";
import { LandmarkLabelLayer } from "../LandmarkLabelLayer";

import { TreeInspectHud, TerrainInspectHud } from "../SceneInspectHud";import { DrawingPlan } from "../DrawingPlan";

import { DrawingExplodedAxo } from "../DrawingExplodedAxo";
import { DrawingIsometric } from "../DrawingIsometric";
import { SatellitePane } from "../SatellitePane";import { Scene3D } from "../Scene3D";

import { sceneSelectionBuildingId } from "../../lib/sceneInspectPick";
import { explodeLayerOfSelectionKind } from "../../lib/modelExplode";
import { qaHideHeightPopoverFromSearch } from "../../lib/qaCameraBridge";
import { sunStudyMutedOn, toggleSelection } from "../../lib/sunStudyPlan";
import { SceneBoundary } from "../SceneBoundary";
import { solarSettingsForActiveAnalysis, solarStudyViewActive, windDiagramActive, windFlowActive } from "../../lib/solarStudyView";



import { shouldShowIntroBridgePill } from "./shouldShowIntroBridgePill";
import { planGroundOverlay, planPointPick } from "./planPointOverlays";

export function ModelPageViewportTabs({ vm }: { vm: import("./useModelPage").ModelPageViewModel }) {
  const {
    analyses,
    axoSettings,
    cameraMemory,
    cameraRestore,
    onCameraRestored,
    introPlayed,
    colourByUse,
    displayModel,
    windModel,
    analysisModel,
    windPlanOutlineModel,
    drawing,
    drawingLandmarkSources,
    drawingModel,
    effectiveSunStudyCasters,
    explodedViewport,
    figureScale,
    fitCounter,
    hiddenMatch,
    hiddenStore,
    hideSelectedBuildings,
    hideSelection,
    inspectAnchor,
    inspectHudPosition,
    isoDrawingViewport,
    landmarkByBuilding,
    landmarkLabelsOn,
    landmarkScreens,
    landmarkSources,
    diagramArrows,
    walkability,
    needs,
    bikeLinks,
    windowGaps,
    skyAngle,
    vistas,
    rain,
    openSpace,
    heatStress,
    landmarkNames,
    lineStyles,
    massing,
    model,
    onExportReady,
    onScale,
    overrideResult,
    persistHidden,
    showAllInCut,
    planHeliodonForSiteExport,
    planShadowInput,
    pickedBuilding,
    pickedTree,
    pickedImported,
    selectImportedBuilding,
    clearImportedSelection,
    planViewport,
    renderQuality,
    resetBuildingHeight,
    saveBuildingHeight,
    sceneSelection,
    selectForHide,
    setAxoLayerLift,
    setCompassHeadingDeg,
    setExplodedViewport,
    setHideSelection,
    setInspectHudScreen,
    setLandmarkScreens,
    setIsoDrawingViewport,
    setPlanViewport,
    setSceneSelection,
    setSolar,
    setSunStudySelected,
    showManualEdits,
    showSource,
    snapId,
    solar,
    sunHoursGround,
    sunHoursPlan,
    sunStudyDate,
    sunStudySelected,
    tab,
    view,
    view3dDisplay,
    walk,
    walkDrawing,
    masterPlanDrawing,
    masterPlanPanelOpen,
    masterPlan,
    windMotion,
    windStreams,
    windStreaksOn,
    windSpreadRadiusM,
    sunDome,
    windSettings,
    designWind,
    windPlan,
    siteWind,
  } = vm;
  const planTools = {
    openSpace: analyses.open && drawing === "site" && openSpace.result ? openSpace : null,
    heatStress: analyses.heat && drawing === "site" && heatStress.result ? heatStress : null,
  };
  const viewSolar = solarSettingsForActiveAnalysis(solar, analyses);
  const selectedBlock = masterPlan.selectedBlock;
  const selectedBlockId = selectedBlock
    ? (displayModel.buildings.find((b) => b.proposed?.parcelId === selectedBlock.parcelId && b.proposed.index === selectedBlock.index)?.id ?? null)
    : null;
  const sunHoursOnPlan = Boolean(viewSolar.sunHours) && drawing === "site";
  const [keep3d, setKeep3d] = useState(tab === "3d");
  useEffect(() => {
    if (tab === "3d") setKeep3d(true);
  }, [tab]);
  useEffect(() => attachShiftPickPass(), []);
  const pickMasterPlanBlock = (selection: { kind: string; buildingId?: number | string }): boolean => {
    if (!masterPlanPanelOpen) return false;
    const feat = selection.kind === "building" ? displayModel.buildings.find((item) => item.id === selection.buildingId) : undefined;
    if (feat?.proposed) {
      masterPlan.select(feat.proposed.parcelId);
      masterPlan.selectBlock({ parcelId: feat.proposed.parcelId, index: feat.proposed.index ?? 0 });
      return true;
    }
    masterPlan.selectBlock(null);
    return false;
  };

  const importedPopover = pickedImported ? (
    <ImportedBuildingPopover
      building={pickedImported.building}
      fileName={pickedImported.massing.name}
      onClose={clearImportedSelection}
      floatingScreen={inspectHudPosition}
    />
  ) : null;

  return (
    <>
        {(tab === "3d" || keep3d) && (
          <div className={tab === "3d" ? "fill" : "fill is-parked"} aria-hidden={tab === "3d" ? undefined : true}>
            {shouldShowIntroBridgePill() && (() => {
              const samples = typeof window !== "undefined" ? window.__citycutProgressSamples : undefined;
              const currentPct = Array.isArray(samples) && samples.length > 0 ? (samples[samples.length - 1] ?? 0) : 0;
              return (
                <LoadingHudPill
                  className="loading-card is-model-bridge"
                  label="Building 3D site cut · LiDAR + Vicmap…"
                  progress={currentPct / 100}
                  aria-hidden="true"
                  data-progress-pct={currentPct}
                />
              );
            })()}
            {model.heightSourceLoadWarnings?.map((line) => (
              <p key={line} className="height-source-notice" role="status">
                {line}
              </p>
            ))}
            <SceneBoundary>
              <Scene3D
                model={displayModel}
                windModel={windModel}
                analysisModel={analysisModel}
                windPlanOutlineModel={windPlanOutlineModel}
                uniformBuildings={!colourByUse && !showSource}
                colourBySource={showSource}
                showManualEdits={showManualEdits}
                projection={view.projection}
                corner={view.corner}
                freeRotate={view.freeRotate}
                snapId={snapId}
                solar={viewSolar}
                windEnabled={windFlowActive(windSettings.enabled, analyses)}
                siteWind={siteWind}
                windPeriod={windSettings.period}
                windDesignWind={designWind}
                windSector={windPlan.sector}
                windAnimateStreaks={windMotion.animateStreaks}
                windDiagramStreams={windDiagramActive(windStreaksOn, analyses) ? windStreams : null}
                windSpreadRadiusM={windSpreadRadiusM}
                sunDomeRadiusM={sunDome.radiusM}
                windPlan={windPlan.active ? windPlan : null}
                onExportReady={onExportReady}
                onSceneInspectPick={(selection) => {
                  if (pickMasterPlanBlock(selection)) return;
                  setSceneSelection(selection);
                  setInspectHudScreen({ clientX: selection.clientX, clientY: selection.clientY, inView: true });
                  if (selection.kind === "building") {
                    selectForHide(selection.buildingId, selection.additive);
                  } else {
                    setHideSelection([]);
                  }
                }}
                onClearSceneInspect={() => {
                  setSceneSelection(null);
                  setInspectHudScreen(null);
                  setHideSelection([]);
                }}
                inspectAnchor={inspectAnchor}
                onInspectHudScreen={setInspectHudScreen}
                onCompassHeading={setCompassHeadingDeg}
                heightEditBuildingId={sceneSelectionBuildingId(sceneSelection)}
                selectedTreeId={sceneSelection?.kind === "tree" ? sceneSelection.treeId : null}
                selectedBuildingIds={
                  selectedBlockId !== null
                    ? [selectedBlockId]
                    : hideSelection.length > 0
                    ? hideSelection
                    : sceneSelectionBuildingId(sceneSelection) != null
                      ? [sceneSelectionBuildingId(sceneSelection)!]
                      : []
                }
                cameraMemory={cameraMemory}
                cameraRestore={cameraRestore}
                onCameraRestored={onCameraRestored}
                introPlayed={introPlayed}
                active={tab === "3d"}
                display={view3dDisplay}
                importedMassing={massing.group}
                importedExtent={massing.extent}
                walkLayer={walk.layer.root}
                onScenePoint={masterPlanDrawing ? (masterPlan.picking ? masterPlan.pickAt : masterPlan.addPoint) : walkDrawing ? walk.addPoint : massing.onScenePoint}
                onSceneHover={masterPlanDrawing && masterPlan.picking ? masterPlan.hoverAt : null}
                masterPlanLayer={masterPlan.layer.root}
                masterPlanPlayback={masterPlan.search.playback}
                masterPlanPlaying={masterPlan.search.playingId !== null}
                masterPlanEdit={masterPlanPanelOpen && masterPlan.selectedBlock ? { handles: masterPlan.handles, onCommit: masterPlan.commitDrag } : null}
                quality={renderQuality}
                sunHoursGroundGrid={viewSolar.sunHours ? sunHoursGround.grid : null}
                sunHoursDirectOverlay={viewSolar.sunHours ? sunHoursGround.overlay : null}
                sunHoursScaleMax={viewSolar.sunHours ? sunHoursGround.scaleMaxHours : 0}
                solarAnalysisActive={solarStudyViewActive(analyses)}
                landmarkSources={landmarkSources}
                landmarkLabelsOn={landmarkLabelsOn}
                onLandmarkScreens={setLandmarkScreens}
                exploded={vm.exploded}
                explodeGapM={vm.explodeGap.gapM}
                inspectAnchorLayer={explodeLayerOfSelectionKind(sceneSelection?.kind)}
                diagramArrows={{ state: diagramArrows.state, dispatch: diagramArrows.dispatch }}
              />
              {tab === "3d" && masterPlan.search.pill && (
                <div className="master-plan-pill" role="status" aria-live="polite">
                  {masterPlan.search.pill}
                </div>
              )}
              {tab === "3d" && landmarkLabelsOn && (
                <LandmarkLabelLayer
                  state={landmarkScreens}
                  hiddenId={pickedBuilding ? pickedBuilding.id : null}
                  onSelect={(label) => {
                    const building = displayModel.buildings.find((item) => item.id === label.buildingId);
                    setSceneSelection({
                      kind: "building",
                      buildingId: label.buildingId,
                      clientX: label.x,
                      clientY: label.y,
                      world: { east: label.east, north: label.north, up: label.roofUp - (building?.height ?? 0) },
                    });
                    setInspectHudScreen({ clientX: label.x, clientY: label.y, inView: true });
                    selectForHide(label.buildingId, false);
                  }}
                />
              )}
              {pickedBuilding && !qaHideHeightPopoverFromSearch(window.location.search) && (
                <BuildingHeightPopover
                  building={pickedBuilding}
                  landmark={landmarkByBuilding.get(pickedBuilding.id) ?? null}
                  center={displayModel.center}
                  allBuildings={displayModel.buildings}
                  damRecords={displayModel.developmentDamRecords ?? []}
                  onSave={(heightM) => saveBuildingHeight(pickedBuilding.id, heightM)}
                  onReset={() => resetBuildingHeight(pickedBuilding.id)}
                  onClose={() => {
                    setSceneSelection(null);
                    setInspectHudScreen(null);
                    setHideSelection([]);
                  }}
                  selectedCount={Math.max(1, hideSelection.length)}
                  hiddenCount={hiddenMatch.size}
                  onHideSelected={hideSelectedBuildings}
                  onShowAll={() => persistHidden(showAllInCut(hiddenStore, hiddenMatch.values()))}
                  floatingScreen={inspectHudPosition}
                />
              )}
              {tab === "3d" && importedPopover}
              {pickedTree && (
                <TreeInspectHud
                  tree={pickedTree}
                  model={displayModel}
                  screen={inspectHudPosition}
                  onClose={() => {
                    setSceneSelection(null);
                    setInspectHudScreen(null);
                  }}
                />
              )}
              {sceneSelection?.kind === "terrain" && (
                <TerrainInspectHud
                  east={sceneSelection.world.east}
                  north={sceneSelection.world.north}
                  terrain={displayModel.terrain}
                  sideM={displayModel.sideM}
                  center={displayModel.center}
                  screen={inspectHudPosition}
                  onClose={() => {
                    setSceneSelection(null);
                    setInspectHudScreen(null);
                  }}
                />
              )}
            </SceneBoundary>
          </div>
        )}
        {tab === "drawing" && (
          <div className="fill is-plan">
            {drawing === "exploded-axo" ? (
              <DrawingExplodedAxo
                model={drawingModel}
                settings={axoSettings}
                onScale={onScale}
                viewport={explodedViewport}
                onViewportChange={setExplodedViewport}
                onLayerLiftChange={setAxoLayerLift}
                fitCounter={fitCounter}
              />
            ) : drawing === "isometric" ? (
              <DrawingIsometric
                model={drawingModel}
                corner={view.corner}
                display={view3dDisplay}
                planScale={figureScale}
                onScale={onScale}
                viewport={isoDrawingViewport}
                onViewportChange={setIsoDrawingViewport}
                fitCounter={fitCounter}
              />
            ) : (
              <DrawingPlan
                model={drawingModel}
                kind={drawing}
                onScale={onScale}
                lineStyle={lineStyles}
                planScale={figureScale}
                heliodon={planHeliodonForSiteExport()}
                castShadows={solar.castShadows}
                shadowInput={planShadowInput()}
                sunStudy={sunStudyDate}
                sunStudyMuted={sunStudyMutedOn(solar.sunStudy, solar.sunStudyMuted)}
                sunStudyCasters={effectiveSunStudyCasters}
                sunStudySelected={sunStudySelected}
                onSunStudyPick={(id) =>
                  setSunStudySelected((current) => {
                    const next = toggleSelection(current, id);
                    setSolar((prev) => ({
                      ...prev,
                      sunStudyCasters: next.length > 0 ? "selected" : "all",
                    }));
                    return next;
                  })
                }
                uniformBuildings={!colourByUse && !showSource}
                colourBySource={showSource}
                highlightManual={showManualEdits && overrideResult.manualCount > 0}
                viewport={planViewport}
                onViewportChange={setPlanViewport}
                fitCounter={fitCounter}
                sunHoursGroundGrid={sunHoursOnPlan ? sunHoursPlan.grid : null}
                sunHoursGroundScaleMax={sunHoursOnPlan ? sunHoursPlan.scaleMaxHours : 0}
                sunHoursRoofPlanRaster={sunHoursOnPlan ? sunHoursPlan.roofPlanRaster : null}
                diagramArrows={drawing === "site" ? diagramArrows : null}
                walk={analyses.walk && walkability.result?.status === "ready" ? walkability.result : null}
                onBuildingPick={
                  analyses.walk && walkability.picking
                    ? walkability.pickBuilding
                    : analyses.needs && needs.picking
                      ? needs.pickBuilding
                      : analyses.rain && rain.picking
                        ? rain.pickBuilding
                        : null
                }
                rain={
                  analyses.rain && drawing === "site" && rain.result
                    ? { result: rain.result, site: rain.site, siteRing: rain.siteRing, flood: rain.flood?.ok ? rain.flood.polygons : [] }
                    : null
                }
                onWalkMove={analyses.walk && !walkability.picking ? walkability.moveSite : null}
                through={
                  analyses.walk && walkability.throughOn && walkability.through.result
                    ? { result: walkability.through.result, circle: walkability.throughRadius === "circle" }
                    : null
                }
                needs={analyses.needs && needs.result?.status === "ready" ? needs.result : null}
                bike={analyses.bike && bikeLinks.load.state === "ready" ? bikeLinks.load : null}
                windowGaps={analyses.gaps && drawing === "site" && windowGaps.result ? windowGaps.result : null}
                windowGapsPicked={windowGaps.picked}
                onGapPick={analyses.gaps && drawing === "site" ? windowGaps.pickAt : null}
                skyAngle={analyses.sky && drawing === "site" && skyAngle.scene ? skyAngle : null}
                onSkyPick={analyses.sky && drawing === "site" && skyAngle.picking ? skyAngle.pickAt : null}
                vistas={analyses.vistas && drawing === "site" && vistas.result ? vistas : null}
                onVistaPick={analyses.vistas && drawing === "site" && vistas.protect.picking ? vistas.protect.pick : null}
                landmarkNames={landmarkNames}
                groundOverlay={planGroundOverlay(planTools)}
                onPointPick={planPointPick(planTools)}
                landmarkLabels={drawing === "site" || drawing === "figure-ground" ? drawingLandmarkSources : []}
                onImportedPick={(ref, clientX, clientY) =>
                  selectImportedBuilding(ref.fileId, ref.buildingId, clientX, clientY)
                }
              />
            )}
            {importedPopover}
          </div>
        )}
        {tab === "satellite" && (
          <div className="fill">
            <SatellitePane model={displayModel} viewport={planViewport} onViewportChange={setPlanViewport} />
          </div>
        )}
    </>
  );
}
