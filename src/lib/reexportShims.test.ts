import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const SELF = "src/lib/reexportShims.test.ts";

const BASELINE: string[] = [
  "src/lib/aiPlan.ts::ISOMETRIC_EXPORT_LAYERS",
  "src/lib/aiPlan.ts::IsometricExportOptions",
  "src/lib/aiPlan.ts::isometricDrawingChunks",
  "src/lib/aiPlan.ts::isometricDrawingPdf",
  "src/lib/aiPlan.ts::isometricDrawingSvg",
  "src/lib/buildingEdges.ts::BUILDING_EDGE_THRESHOLD_DEG",
  "src/lib/buildingSelectionVisual.ts::BuildingSelectionAudit",
  "src/lib/buildingSelectionVisual.ts::SELECTED_BUILDING_FILL_OPACITY",
  "src/lib/buildingSelectionVisual.ts::auditBuildingSelection",
  "src/lib/comBuildingHeights.ts::ComBuildingFootprint",
  "src/lib/comBuildingHeights.ts::paddedComFetchBounds",
  "src/lib/crs.ts::CRS_NOTE",
  "src/lib/crs.ts::mgaCrs",
  "src/lib/isometricDrawing.ts::DEFAULT_ISO_CORNER",
  "src/lib/isometricDrawing.ts::IsoCorner",
  "src/lib/isometricDrawingExport.ts::dashScreen",
  "src/lib/massingImport.ts::normaliseMassingColour",
  "src/lib/massingRuntime.ts::*",
  "src/lib/massingRuntime.ts::buildMassingGroup",
  "src/lib/massingRuntime.ts::loadRhino",
  "src/lib/massingRuntime.ts::massingAnalysisSide",
  "src/lib/massingRuntime.ts::massingDrawingBuildings",
  "src/lib/massingRuntime.ts::massingExtent",
  "src/lib/massingRuntime.ts::massingGroundField",
  "src/lib/massingRuntime.ts::massingUpperLevelPlanLines",
  "src/lib/massingRuntime.ts::mgaToLocal",
  "src/lib/massingRuntime.ts::projectLocal",
  "src/lib/overtureRelease.ts::OVERTURE_RELEASE_FALLBACK",
  "src/lib/overtureRelease.ts::releaseIdFromStacHref",
  "src/lib/rhinoExport.ts::loadRhino",
  "src/lib/wikidataLandmarks.ts::WikidataLandmark",
  "src/lib/windSheet.ts::PixelGrid",
  "src/lib/windSheet.ts::Rgb",
  "src/lib/windSheet.ts::SheetRect",
  "src/lib/windSheet.ts::WIND_SHEET_SIZES",
  "src/lib/windSheet.ts::containRect",
  "src/lib/windSheet.ts::contentBounds",
  "src/lib/windSheet.ts::trimmedFrame",
];

const ALLOW_LIST: Record<string, string> = {
  "src/lib/safePolygonClip.ts": "typed wrapper around the polygon-clipping package: callers get its types from the one file that also owns the safe clip functions",
};

type Shim = { file: string; name: string; from: string; typeOnly: boolean };

function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(path.join(root, dir))) {
    const relative = `${dir}/${name}`;
    if (statSync(path.join(root, relative)).isDirectory()) found.push(...sourceFiles(relative));
    else if (/\.tsx?$/.test(name) && relative !== SELF) found.push(relative);
  }
  return found.sort();
}

const isPackage = (specifier: string) => !specifier.startsWith(".") && !specifier.startsWith("/");
const isExported = (node: ts.Node) =>
  ts.canHaveModifiers(node) && (ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);

function countIdentifier(node: ts.Node, name: string): number {
  let count = ts.isIdentifier(node) && node.text === name ? 1 : 0;
  ts.forEachChild(node, (child) => {
    count += countIdentifier(child, name);
  });
  return count;
}

function findShims(file: string, text: string): Shim[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const imported = new Map<string, { from: string; name: string; typeOnly: boolean }>();
  const shims: Shim[] = [];
  for (const node of source.statements) {
    if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier) || !node.importClause) continue;
    const { importClause } = node;
    const from = node.moduleSpecifier.text;
    if (importClause.name) imported.set(importClause.name.text, { from, name: "default", typeOnly: importClause.isTypeOnly });
    const bindings = importClause.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) imported.set(bindings.name.text, { from, name: "*", typeOnly: importClause.isTypeOnly });
    else if (bindings) {
      for (const element of bindings.elements) {
        imported.set(element.name.text, {
          from,
          name: (element.propertyName ?? element.name).text,
          typeOnly: importClause.isTypeOnly || element.isTypeOnly,
        });
      }
    }
  }
  for (const node of source.statements) {
    if (ts.isExportDeclaration(node)) {
      const clause = node.exportClause;
      if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        const from = node.moduleSpecifier.text;
        if (!clause) shims.push({ file, name: "*", from, typeOnly: node.isTypeOnly });
        else if (ts.isNamespaceExport(clause)) shims.push({ file, name: clause.name.text, from, typeOnly: node.isTypeOnly });
        else for (const element of clause.elements) shims.push({ file, name: element.name.text, from, typeOnly: node.isTypeOnly || element.isTypeOnly });
      } else if (clause && ts.isNamedExports(clause)) {
        for (const element of clause.elements) {
          const origin = imported.get((element.propertyName ?? element.name).text);
          if (origin) shims.push({ file, name: element.name.text, from: origin.from, typeOnly: node.isTypeOnly || element.isTypeOnly || origin.typeOnly });
        }
      }
    } else if (ts.isVariableStatement(node) && isExported(node)) {
      for (const declaration of node.declarationList.declarations) {
        const alias = declaration.initializer && ts.isIdentifier(declaration.initializer) ? imported.get(declaration.initializer.text) : undefined;
        if (alias && ts.isIdentifier(declaration.name) && countIdentifier(source, declaration.name.text) === 1) {
          shims.push({ file, name: declaration.name.text, from: alias.from, typeOnly: false });
        }
      }
    }
  }
  return shims;
}

const key = (shim: Shim) => `${shim.file}::${shim.name}`;
const allowed = (shim: Shim) => shim.typeOnly && isPackage(shim.from) && shim.file in ALLOW_LIST;

function allShims(): Shim[] {
  return sourceFiles("src").flatMap((file) => findShims(file, readFileSync(path.join(root, file), "utf8")));
}

describe("re-export shims (ratchet: the baseline may only shrink)", () => {
  it("finds every form of shim", () => {
    const found = findShims(
      "src/fixture.ts",
      [
        'import { a, b as c } from "./x";',
        'import type { T } from "./y";',
        'import d, * as e from "./z";',
        'export { a, c as renamed };',
        "export type { T };",
        "export { d, e };",
        "export const alias = a;",
        "export const role = c;",
        "console.log(role);",
        'export { f } from "./f";',
        'export type { G } from "./g";',
        'export * from "./h";',
        'export * as ns from "./i";',
        "export const own = 1;",
      ].join("\n"),
    );
    expect(found.map((shim) => `${shim.name}<-${shim.from}`)).toEqual([
      "a<-./x",
      "renamed<-./x",
      "T<-./y",
      "d<-./z",
      "e<-./z",
      "alias<-./x",
      "f<-./f",
      "G<-./g",
      "*<-./h",
      "ns<-./i",
    ]);
  });

  it("no module forwards something another module owns", () => {
    const shims = allShims();
    const actual = new Map(shims.filter((shim) => !allowed(shim)).map((shim) => [key(shim), shim]));
    const baseline = new Set(BASELINE);
    const problems: string[] = [];
    for (const [id, shim] of actual) {
      if (!baseline.has(id)) {
        problems.push(
          `${shim.file} re-exports ${shim.name} from ${shim.from}. Import ${shim.name} from "${shim.from}" where it is used and delete the re-export (code that moves must not leave a forwarding export behind).`,
        );
      }
    }
    for (const id of baseline) {
      if (!actual.has(id)) problems.push(`${id} is no longer a re-export shim: remove it from BASELINE in reexportShims.test.ts`);
    }
    for (const file of Object.keys(ALLOW_LIST)) {
      if (!shims.some((shim) => shim.file === file && allowed(shim))) problems.push(`${file} no longer re-exports package types: remove it from ALLOW_LIST in reexportShims.test.ts`);
    }
    expect(problems).toEqual([]);
  });

  it("keeps BASELINE sorted", () => {
    expect(BASELINE).toEqual([...BASELINE].sort());
  });
});
