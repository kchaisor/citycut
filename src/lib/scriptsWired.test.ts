import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const SCRIPT_EXTENSIONS = [".mjs", ".js", ".ts", ".py", ".sh"];

const BASELINE: string[] = [
  "scripts/bench-2km-compare.mjs",
  "scripts/bench-2km-create.mjs",
  "scripts/bench-3d-perspective.mjs",
  "scripts/bench-com-clip.mjs",
  "scripts/bench-create-full.mjs",
  "scripts/bench-create-model.mjs",
  "scripts/bench-fair-com.mjs",
  "scripts/bench-height-overrides-cbd.mjs",
  "scripts/bench-model-build-east-melbourne.mjs",
  "scripts/bench-overture-create.mjs",
  "scripts/bench-plan-1km.mjs",
  "scripts/bench-site-load.mjs",
  "scripts/blast-radius-manual-heights.mjs",
  "scripts/blast-radius-seven-items.mjs",
  "scripts/blast-radius-site.mjs",
  "scripts/blast-radius-six-items.mjs",
  "scripts/blast-radius-wind.mjs",
  "scripts/box-hill-site-overlap.mjs",
  "scripts/build-com-enrichment-fallback.mjs",
  "scripts/build-nsw-domains.mjs",
  "scripts/capture-box-hill-orbit.mjs",
  "scripts/capture-cleeland-uniform-drawing.mjs",
  "scripts/capture-cleeland-visual-fixes.mjs",
  "scripts/capture-cut-handle-preview.mjs",
  "scripts/capture-full-3d.mjs",
  "scripts/capture-ground-wind-design.mjs",
  "scripts/capture-heights.mjs",
  "scripts/capture-perf-screenshots.mjs",
  "scripts/capture-primary-ao-cleeland.mjs",
  "scripts/capture-section-drawing-set.mjs",
  "scripts/capture-section-knife-artifacts.mjs",
  "scripts/capture-section-knife-mont-albert.mjs",
  "scripts/capture-site-screenshots.mjs",
  "scripts/capture-topbar-rozelle.mjs",
  "scripts/capture-topbar-vercel.mjs",
  "scripts/com-count-compare.mjs",
  "scripts/com-count.mjs",
  "scripts/diagnose-orbit-flicker.mjs",
  "scripts/emit-tree-gltf.ts",
  "scripts/export-exploded-axo-pdf.mjs",
  "scripts/export-overture-building-use-json.mjs",
  "scripts/height-outlier-review.mjs",
  "scripts/height-outliers-export.mjs",
  "scripts/height-tier-census.mjs",
  "scripts/measure-fitzroy-trees.mjs",
  "scripts/network-log-create.mjs",
  "scripts/plan-export-artifacts.mjs",
  "scripts/qa-b5-batch.mjs",
  "scripts/qa-b5-compare-footpath.mjs",
  "scripts/qa-b5-contours-live.mjs",
  "scripts/qa-b5-followup.mjs",
  "scripts/qa-b5-footpath-fillet.mjs",
  "scripts/qa-b5-footpath-fitzroy.mjs",
  "scripts/qa-b5-footpath-live.mjs",
  "scripts/qa-b5-part2.mjs",
  "scripts/qa-building-selection-3d-click.mjs",
  "scripts/qa-building-selection-before-after.mjs",
  "scripts/qa-clipper-offset-fix.mjs",
  "scripts/qa-eleven-items-part2.mjs",
  "scripts/qa-eleven-items-popup-fitzroy.mjs",
  "scripts/qa-eleven-items.mjs",
  "scripts/qa-exploded-axo-live.mjs",
  "scripts/qa-exploded-axo-richmond-crops.mjs",
  "scripts/qa-exploded-axo-richmond.mjs",
  "scripts/qa-exploded-axo-screenshot.mjs",
  "scripts/qa-footpath-fillet-east-melbourne.mjs",
  "scripts/qa-manual-height-screenshots.mjs",
  "scripts/qa-plan-view-toggle.mjs",
  "scripts/qa-pr60-blockers.mjs",
  "scripts/qa-pr60-reshoot.mjs",
  "scripts/qa-seven-items-batch.mjs",
  "scripts/qa-six-items-screenshots.mjs",
  "scripts/render-building-elevation.mjs",
  "scripts/render-exploded-axo-qa.mjs",
  "scripts/render-site-plan-crop.mjs",
  "scripts/report-com-commit-delta.mjs",
  "scripts/report-east-melbourne-census.mjs",
  "scripts/report-tower-heights.mjs",
  "scripts/run-plan-regression.sh",
  "scripts/sample-plinth-frontal.mjs",
  "scripts/smoke-site-parcel.mjs",
  "scripts/tower-max-heights.mjs",
  "scripts/verify-ground-wind-ready.mjs",
  "scripts/verify-section-knife-gizmo-preview.mjs",
  "scripts/wind-mont-albert-stats.mjs",
  "scripts/wind-motion-diff.mjs",
];

const read = (file: string) => readFileSync(path.join(root, file), "utf8");

function walk(dir: string, keep: (file: string) => boolean): string[] {
  if (!existsSync(path.join(root, dir))) return [];
  const found: string[] = [];
  for (const name of readdirSync(path.join(root, dir))) {
    const relative = `${dir}/${name}`;
    if (statSync(path.join(root, relative)).isDirectory()) found.push(...walk(relative, keep));
    else if (keep(relative)) found.push(relative);
  }
  return found.sort();
}

const isTest = (file: string) => /\.test\.[tj]sx?$|\.test\.mjs$/.test(file);
const isScript = (file: string) => SCRIPT_EXTENSIONS.some((ext) => file.endsWith(ext));
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function mentions(text: string, script: string): boolean {
  const name = path.basename(script);
  const withExtension = new RegExp(`(^|[^\\w.-])${escape(name)}(?![\\w-])`);
  const bareImport = new RegExp(`/${escape(name.replace(/\.[^.]+$/, ""))}["']`);
  return withExtension.test(text) || (name.endsWith(".ts") && bareImport.test(text));
}

function orphans(): string[] {
  const all = walk("scripts", isScript).filter((file) => !file.startsWith("scripts/fixtures/"));
  const needsWiring = all.filter((file) => !isTest(file));
  const rootDocs = readdirSync(root).filter((name) => name.endsWith(".md"));
  const rootTexts = [
    read("package.json"),
    ...(existsSync(path.join(root, "vercel.json")) ? [read("vercel.json")] : []),
    ...walk(".github", () => true).map(read),
    ...rootDocs.map(read),
    ...walk("docs", (file) => file.endsWith(".md")).map(read),
    ...walk("scripts", (file) => /\/README/.test(file)).map(read),
    ...walk("src", (file) => /\.[tj]sx?$/.test(file) && !file.endsWith("/scriptsWired.test.ts")).map(read),
  ];
  const runners = all.filter(isTest).map(read);
  const wired = new Set<string>();
  const queue: string[] = [];
  const wire = (texts: string[]) => {
    for (const script of needsWiring) {
      if (!wired.has(script) && texts.some((text) => mentions(text, script))) {
        wired.add(script);
        queue.push(script);
      }
    }
  };
  wire([...rootTexts, ...runners]);
  for (let script = queue.pop(); script; script = queue.pop()) {
    wire([read(script).replace(new RegExp(`^.*${escape(path.basename(script))}.*$`, "gm"), "")]);
  }
  return needsWiring.filter((file) => !wired.has(file));
}

describe("scripts/ wiring (ratchet: the orphan baseline may only shrink)", () => {
  it("every script is run by package.json, CI, a doc or another wired script", () => {
    const actual = new Set(orphans());
    const baseline = new Set(BASELINE);
    const problems: string[] = [];
    for (const file of actual) {
      if (!baseline.has(file)) {
        problems.push(
          `${file} is not run by package.json, CI or another wired script. Wire it as an npm script, or keep it out of the repo (attach one-off captures to the PR). git history keeps old scripts.`,
        );
      }
    }
    for (const file of baseline) {
      if (!existsSync(path.join(root, file))) problems.push(`${file} is deleted: remove it from BASELINE in scriptsWired.test.ts`);
      else if (!actual.has(file)) problems.push(`${file} is now wired: remove it from BASELINE in scriptsWired.test.ts`);
    }
    expect(problems).toEqual([]);
  });
});
