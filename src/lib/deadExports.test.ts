import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const SOURCE_DIRS = ["src", "scripts", "shared", "tests", "pipeline", "e2e"];
const CODE = /\.(?:[cm]?[jt]sx?)$/;

const BASELINE: string[] = [
  "src/lib/aiNative.ts::nativeAiHeaderExcerpt",
  "src/lib/buildingSelectionAudit.ts::selectionAuditOk",
  "src/lib/colours.ts::COLOUR_GROUPS",
  "src/lib/colours.ts::COLOUR_LABELS",
  "src/lib/colours.ts::colourCssText",
  "src/lib/comBuildingHeightsMatch.ts::applyComBuildingHeightsClipOnly",
  "src/lib/comBuildingHeightsMatch.ts::applyComBuildingHeightsLegacyOsmOnlyFastPath",
  "src/lib/comBuildingHeightsMatch.ts::classifyComHeightApplication",
  "src/lib/comBuildingHeightsMatch.ts::classifyComHeightApplicationLegacy",
  "src/lib/download.ts::ExportId",
  "src/lib/download.ts::downloadSectionDrawing",
  "src/lib/download.ts::downloadViewAi",
  "src/lib/explodedAxo.ts::AXO_LEGACY_LAYER_IDS",
  "src/lib/explodedAxo.ts::axoLayerLabelAnchorBase",
  "src/lib/nswPlanExport.ts::nswPlanChunks",
  "src/lib/terrain.ts::TERRAIN_ATTRIBUTION_URL",
  "src/lib/terrain.ts::TERRAIN_TILE_TEMPLATE",
  "src/lib/windRoseSvg.ts::renderWindRoseSvgMarkup",
  "src/lib/windRoseSvg.ts::windRoseArrowLines",
  "src/lib/windRoseSvg.ts::windRoseWedgePaths",
  "src/lib/windSheet.ts::WindSheetKind",
  "src/lib/windSheet.ts::readWindSheetStyle",
];

const isTest = (file: string) => /\.test\.[cm]?[jt]sx?$/.test(file);

function walk(dir: string): string[] {
  if (!existsSync(path.join(root, dir))) return [];
  const found: string[] = [];
  for (const name of readdirSync(path.join(root, dir))) {
    if (name === "node_modules" || name === "dist") continue;
    const relative = `${dir}/${name}`;
    if (statSync(path.join(root, relative)).isDirectory()) found.push(...walk(relative));
    else if (CODE.test(name)) found.push(relative);
  }
  return found.sort();
}

function identifierCounts(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const [name] of text.matchAll(/[A-Za-z_$][\w$]*/g)) counts.set(name, (counts.get(name) ?? 0) + 1);
  return counts;
}

function exportedNames(file: string, text: string): string[] {
  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, kind);
  const names: string[] = [];
  const bindingNames = (name: ts.BindingName) => {
    if (ts.isIdentifier(name)) names.push(name.text);
    else for (const element of name.elements) if (ts.isBindingElement(element)) bindingNames(element.name);
  };
  for (const statement of source.statements) {
    const exported = ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    const isDefault = ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
    if (exported && !isDefault) {
      if (ts.isVariableStatement(statement)) statement.declarationList.declarations.forEach((d) => bindingNames(d.name));
      else if (
        (ts.isFunctionDeclaration(statement) ||
          ts.isClassDeclaration(statement) ||
          ts.isInterfaceDeclaration(statement) ||
          ts.isTypeAliasDeclaration(statement) ||
          ts.isEnumDeclaration(statement)) &&
        statement.name
      ) {
        names.push(statement.name.text);
      }
    } else if (ts.isExportDeclaration(statement) && !statement.moduleSpecifier && statement.exportClause && ts.isNamedExports(statement.exportClause)) {
      for (const specifier of statement.exportClause.elements) names.push(specifier.name.text);
    }
  }
  return [...new Set(names)];
}

function deadExports(): string[] {
  const files = [...SOURCE_DIRS.flatMap(walk), ...readdirSync(root).filter((name) => CODE.test(name))].filter(
    (file) => file !== "src/lib/deadExports.test.ts",
  );
  const texts = new Map(files.map((file) => [file, readFileSync(path.join(root, file), "utf8")]));
  const counts = new Map([...texts].map(([file, text]) => [file, identifierCounts(text)]));
  const total = new Map<string, number>();
  for (const perFile of counts.values()) for (const [name, n] of perFile) total.set(name, (total.get(name) ?? 0) + n);
  const dead: string[] = [];
  for (const [file, text] of texts) {
    if (!file.startsWith("src/") || isTest(file) || file.endsWith(".d.ts")) continue;
    for (const name of exportedNames(file, text)) {
      if (total.get(name) === 1) dead.push(`${file}::${name}`);
    }
  }
  return dead.sort();
}

describe("dead exports (ratchet: the baseline may only shrink)", () => {
  it("every exported name in src is used somewhere else in the repo", () => {
    const actual = new Set(deadExports());
    const baseline = new Set(BASELINE);
    const problems: string[] = [];
    for (const entry of actual) {
      if (baseline.has(entry)) continue;
      const [file, name] = entry.split("::");
      problems.push(
        `${file} exports ${name} but nothing imports it. Delete it (and its tests), or stop exporting it if it is only used in this file.`,
      );
    }
    for (const entry of baseline) {
      const [file] = entry.split("::");
      if (!existsSync(path.join(root, file))) problems.push(`${entry} is deleted: remove it from BASELINE in deadExports.test.ts`);
      else if (!actual.has(entry)) problems.push(`${entry} is no longer dead: remove it from BASELINE in deadExports.test.ts`);
    }
    expect(problems).toEqual([]);
  });
});
