import ts from "typescript";
import { describe, expect, it } from "vitest";
import { ratchetProblems, readRepoFile, sourceFiles } from "./ratchet.testutil";

const EXEMPT = /^\/\/\/\s*<reference|eslint-(disable|enable)|@ts-expect-error/;

function commentLines(file: string): number {
  const text = readRepoFile(file);
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const seen = new Set<number>();
  let lines = 0;
  const take = (ranges: ts.CommentRange[] | undefined) => {
    for (const range of ranges ?? []) {
      if (seen.has(range.pos)) continue;
      seen.add(range.pos);
      const comment = text.slice(range.pos, range.end);
      if (EXEMPT.test(comment) || /^\/\*\s*(eslint-|@ts-expect-error)/.test(comment)) continue;
      lines += comment.split("\n").length;
    }
  };
  const visit = (node: ts.Node) => {
    take(ts.getLeadingCommentRanges(text, node.getFullStart()));
    take(ts.getTrailingCommentRanges(text, node.getEnd()));
    ts.forEachChild(node, visit);
  };
  visit(source);
  take(ts.getLeadingCommentRanges(text, source.endOfFileToken.getFullStart()));
  return lines;
}

const BASELINE: Record<string, number> = {
  "src/App.tsx": 2,
  "src/components/Scene3D.tsx": 1,
  "src/components/SceneBackdrop.tsx": 1,
  "src/components/model/useModelPage.tsx": 1,
  "src/lib/arcgisQuery.ts": 23,
  "src/lib/buildingHeightResolve.ts": 21,
  "src/lib/buildingUse.ts": 5,
  "src/lib/comDevelopmentFloors.ts": 5,
  "src/lib/comTreesCredit.ts": 6,
  "src/lib/crs.ts": 5,
  "src/lib/enrichmentPmtilesSource.ts": 3,
  "src/lib/explodedAxoCadastre.ts": 2,
  "src/lib/gda.ts": 1,
  "src/lib/hiddenBuildings.ts": 4,
  "src/lib/lineweights.ts": 26,
  "src/lib/massingImport.ts": 7,
  "src/lib/mgaGrid.ts": 1,
  "src/lib/mgaGridLayer.ts": 8,
  "src/lib/nswLayers.ts": 4,
  "src/lib/nswTransport.ts": 10,
  "src/lib/placeLabel.ts": 10,
  "src/lib/preloadErrorGuard.ts": 1,
  "src/lib/qaCameraBridge.ts": 1,
  "src/lib/rhinoExport.ts": 14,
  "src/lib/rhinoLoader.ts": 2,
  "src/lib/roadFill.ts": 1,
  "src/lib/roundabouts.ts": 4,
  "src/lib/site.ts": 1,
  "src/lib/sources/nsw.ts": 20,
  "src/lib/terrain.ts": 20,
  "src/lib/test/networkTests.ts": 5,
  "src/lib/treeSourceFetch.ts": 12,
  "src/lib/treeTiers.ts": 1,
  "src/lib/useCascade.ts": 4,
  "src/lib/vicmapContours.ts": 16,
  "src/lib/vicmapSiteParcel.ts": 7,
  "src/lib/vicmapTrees.ts": 6,
  "src/lib/vicmapWfs.ts": 1,
  "src/lib/windPrevailingStreams.ts": 1,
  "src/types.ts": 7,
};

describe("code comment budget (ratchet: counts may only go down)", () => {
  it("non-test src files do not gain comment lines", () => {
    const actual: Record<string, number> = {};
    for (const file of sourceFiles("src", [".ts", ".tsx"])) {
      const count = commentLines(file);
      if (count > 0) actual[file] = count;
    }
    const problems = ratchetProblems(actual, BASELINE, {
      noun: "comment lines",
      raise:
        "No code comments: rename or extract so the code says it. Only an external data/API/browser quirk, a non-obvious invariant or a licence header may be a comment; if so, raise this file's baseline in commentBudget.test.ts in the same PR.",
      lower: "lower the baseline in commentBudget.test.ts",
    });
    expect(problems).toEqual([]);
  });
});
