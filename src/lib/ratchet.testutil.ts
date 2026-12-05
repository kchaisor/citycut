import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

export const readRepoFile = (file: string) => readFileSync(path.join(root, file), "utf8");

const isTestFile = (file: string) =>
  /\.(test|testutil|playwright\.test)\.[tj]sx?$/.test(file) || file.includes("/e2e/") || file.includes("/__fixtures__/");

export function sourceFiles(dir: string, extensions: string[]): string[] {
  const found: string[] = [];
  const walk = (current: string) => {
    for (const name of readdirSync(path.join(root, current))) {
      const relative = `${current}/${name}`;
      if (statSync(path.join(root, relative)).isDirectory()) walk(relative);
      else if (extensions.some((ext) => name.endsWith(ext)) && !isTestFile(relative)) found.push(relative);
    }
  };
  walk(dir);
  return found.sort();
}

export function ratchetProblems(
  actual: Record<string, number>,
  baseline: Record<string, number>,
  rule: { noun: string; raise: string; lower: string },
): string[] {
  const problems: string[] = [];
  for (const file of new Set([...Object.keys(actual), ...Object.keys(baseline)])) {
    const now = actual[file] ?? 0;
    const allowed = baseline[file] ?? 0;
    if (now > allowed) problems.push(`${file}: ${now} ${rule.noun}, baseline ${allowed}. ${rule.raise}`);
    else if (now < allowed) problems.push(`${file}: ${now} ${rule.noun}, baseline ${allowed}. ${rule.lower}`);
  }
  return problems;
}

export function tally(entries: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const file of entries) counts[file] = (counts[file] ?? 0) + 1;
  return counts;
}
