import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const SCRIPT_EXTENSIONS = [".mjs", ".js", ".ts", ".py", ".sh"];

const BASELINE: string[] = [
  "scripts/bench-create-full.mjs",
  "scripts/bench-create-model.mjs",
  "scripts/emit-tree-gltf.ts",
  "scripts/export-exploded-axo-pdf.mjs",
  "scripts/export-overture-building-use-json.mjs",
  "scripts/plan-export-artifacts.mjs",
  "scripts/render-exploded-axo-qa.mjs",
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
