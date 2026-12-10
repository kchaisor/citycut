import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const MIN_BODY_LENGTH = 60;

const BASELINE: string[] = [
  "aiRgb/psRgb@src/lib/aiNative.ts,src/lib/aiNativePdfFallback.ts",
  "annularSectorPath@src/lib/windRoseChart.ts,src/lib/windRoseSvg.ts",
  "applyByLayerAttributes@src/lib/planRhinoExport.ts,src/lib/rhinoExport.ts",
  "area/signedArea@src/lib/geo.ts,src/lib/rhinoExtrusion.ts",
  "asLonLat@src/lib/useCascade.ts,src/lib/vicmapWfs.ts",
  "bboxContains/bboxCovers@src/lib/treesPrebake.ts,src/lib/wikidataMatch.ts",
  "boxOf@src/lib/figureGround.ts,src/lib/roadFill.ts",
  "boxOf@src/lib/planCarParks.ts,src/lib/roadMedianFill.ts",
  "clearDocumentSelection@src/components/DrawingExplodedAxo.tsx,src/components/DrawingIsometric.tsx",
  "cross@src/lib/aiView.ts,src/lib/isoCamera.ts",
  "dedupe@src/lib/drawnContours.ts,src/lib/isometricDrawing.ts,src/lib/nswContours.ts,src/lib/svgPlan.ts,src/lib/vicmapContours.ts",
  "ensureMaterial@src/lib/planRhinoExport.ts,src/lib/rhinoExport.ts",
  "esc/escapeHtml@src/lib/dataCredits.ts,src/lib/sectionKnife/sectionExport.ts",
  "escapePs@src/lib/aiNative.ts,src/lib/aiNativePdfFallback.ts",
  "footprintArea/footprintAreaM2@src/lib/landmarkBuildingPick.ts,src/lib/layerDuplicateAudit.ts",
  "forEachStandardMaterial@src/lib/buildingViewportColor.ts,src/lib/primaryViewport.ts,src/lib/sunStudySurfaceViewport.ts,src/lib/uniformViewport.ts,src/lib/whiteCardViewport.ts",
  "fromClipperPath@src/lib/polygonOffset.ts,src/lib/safePolygonClip.ts",
  "inRing/pointInRing/ringContains@src/lib/nswLayers.ts,src/lib/nswModel.ts,src/lib/viewshed.ts",
  "iso@src/lib/explodedAxoCanopies.ts,src/lib/explodedAxoMassing.ts",
  "layerBlock@src/lib/aiNative.ts,src/lib/aiNativePdfFallback.ts",
  "mapPoint/sheetPoint@src/lib/heliodonPlanExport.ts,src/lib/nswPlanExport.ts,src/lib/planFrameAnnotations.ts,src/lib/sectionKnife/sectionMarkerPlanChunk.ts,src/lib/windExport.ts",
  "matchesBuildingId@src/lib/buildingHeightEditVisibility.ts,src/lib/buildingSelectionAudit.ts",
  "nextFrame@src/components/model/useNamedViews.ts,src/components/model/useSolarSheetExport.ts,src/components/model/useWindSheetExport.ts",
  "prefersReducedMotion/systemPrefersReducedMotion@src/lib/modelExplode.ts,src/lib/sunHoursProgress.ts,src/lib/windStreakMotion.ts",
  "psNum@src/lib/aiNative.ts,src/lib/aiNativePdfFallback.ts",
  "ringBBox/ringBounds@src/lib/treeTiers.ts,src/lib/useCascade.ts",
  "segmentDistance@src/lib/roadMedianFill.ts,src/lib/windObstacleModel.ts",
  "solidSegments/solidSiteBoundaryPositions@src/lib/dashedTransportLines.ts,src/lib/siteBoundaryDash3d.ts",
  "storageOrNull@src/components/CommandBar.tsx,src/components/SelectChrome.tsx",
  "subscribe/subscribeColours@src/lib/colours.ts,src/lib/windStreakDensity.ts",
  "toClipperPath@src/lib/polygonOffset.ts,src/lib/safePolygonClip.ts",
  "underTallerPart@src/lib/sunHoursDirectSample.ts,src/lib/sunHoursRoofFootprint.ts",
];

function walk(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(path.join(root, dir))) {
    const relative = `${dir}/${name}`;
    if (statSync(path.join(root, relative)).isDirectory()) found.push(...walk(relative));
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts")) found.push(relative);
  }
  return found.sort();
}

type Helper = { name: string; file: string };

function helpersIn(file: string): { body: string; helper: Helper }[] {
  const source = ts.createSourceFile(file, readFileSync(path.join(root, file), "utf8"), ts.ScriptTarget.Latest, true);
  const found: { body: string; helper: Helper }[] = [];
  const add = (name: string, body: ts.Node) => {
    const text = body.getText(source).replace(/\s+/g, " ").trim();
    if (text.length >= MIN_BODY_LENGTH) found.push({ body: text, helper: { name, file } });
  };
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name && statement.body) {
      add(statement.name.text, statement.body);
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        const init = declaration.initializer;
        if (ts.isIdentifier(declaration.name) && init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
          add(declaration.name.text, init.body);
        }
      }
    }
  }
  return found;
}

function duplicateGroups(): { key: string; names: string[]; files: string[] }[] {
  const byBody = new Map<string, Helper[]>();
  for (const file of walk("src")) {
    for (const { body, helper } of helpersIn(file)) byBody.set(body, [...(byBody.get(body) ?? []), helper]);
  }
  return [...byBody.values()]
    .filter((helpers) => helpers.length > 1)
    .map((helpers) => {
      const names = [...new Set(helpers.map((helper) => helper.name))].sort();
      const files = [...new Set(helpers.map((helper) => helper.file))].sort();
      return { key: `${names.join("/")}@${files.join(",")}`, names, files };
    })
    .sort((a, b) => a.key.localeCompare(b.key));
}

function describeGroup(group: { names: string[]; files: string[] }): string {
  const files = group.files.length > 1 ? `${group.files.slice(0, -1).join(", ")} and ${group.files.at(-1)}` : group.files[0];
  return `${group.names.join("/")} is defined identically in ${files}. Keep one copy, export it from the module that owns the concept, import it in the others.`;
}

describe("duplicate helpers", () => {
  const groups = duplicateGroups();

  it("has no pasted copy of a helper outside the baseline", () => {
    const fresh = groups.filter((group) => !BASELINE.includes(group.key));
    expect(fresh.map(describeGroup)).toEqual([]);
  });

  it("keeps the baseline sorted and shrinking", () => {
    expect([...BASELINE].sort((a, b) => a.localeCompare(b))).toEqual(BASELINE);
    const live = new Set(groups.map((group) => group.key));
    const stale = BASELINE.filter((key) => !live.has(key));
    expect(stale.map((key) => `${key} is no longer duplicated. Remove it from BASELINE.`)).toEqual([]);
  });
});
