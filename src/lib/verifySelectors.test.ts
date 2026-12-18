import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readRepoFile, sourceFiles } from "./ratchet.testutil";

const SELECTOR_CALL =
  /(?:\.|\b)(querySelectorAll|querySelector|locator|waitForSelector|\$\$eval|\$eval|\$\$|\$|closest|matches|click|hover|fill|isVisible|textContent|innerText|getAttribute)\(\s*(["'`])((?:\\.|(?!\2)[^\\])*)\2/g;

const THIRD_PARTY_CLASS_PREFIXES: Record<string, string> = {
  "maplibregl-": "MapLibre GL adds these classes to its own DOM; src/ never defines them",
};

export function selectorClasses(script: string): { call: string; selector: string; className: string }[] {
  const found: { call: string; selector: string; className: string }[] = [];
  for (const match of script.matchAll(SELECTOR_CALL)) {
    const selector = match[3].replace(/\$\{[^}]*\}/g, "");
    const bare = selector.replace(/\[[^\]]*\]/g, "").replace(/"[^"]*"|'[^']*'/g, "");
    for (const cls of bare.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
      if (/^\d/.test(cls[1])) continue;
      found.push({ call: match[1], selector: match[3], className: cls[1] });
    }
  }
  return found;
}

const verifyScripts = () =>
  readdirSync("scripts")
    .filter((name) => /^verify-.*\.mjs$/.test(name))
    .map((name) => `scripts/${name}`)
    .sort();

const definedInSrc = (className: string, sources: string) =>
  new RegExp(`(?<![\\w-])${className.replace(/[-\\^$*+?.()|[\]{}]/g, "\\$&")}(?![\\w-])`).test(sources);

describe("verify scripts only query classes that exist in src/", () => {
  it("every class selector in scripts/verify-*.mjs is defined in src/", () => {
    const sources = sourceFiles("src", [".ts", ".tsx", ".css"])
      .map((file) => readRepoFile(file))
      .join("\n");
    const problems: string[] = [];
    for (const script of verifyScripts()) {
      const seen = new Set<string>();
      for (const { className } of selectorClasses(readRepoFile(script))) {
        if (seen.has(className)) continue;
        seen.add(className);
        if (Object.keys(THIRD_PARTY_CLASS_PREFIXES).some((prefix) => className.startsWith(prefix))) continue;
        if (!definedInSrc(className, sources)) {
          problems.push(
            `${script} queries .${className} but nothing in src/ defines it. Update the selector in the same PR as the UI change.`,
          );
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it("extracts classes from compound selectors and ignores attribute values", () => {
    const script = `page.locator(".a .b.c:hover"); document.querySelector('button.d[aria-label="x.y"]'); page.$$(\`.e-\${n} .f\`)`;
    expect(selectorClasses(script).map((s) => s.className)).toEqual(["a", "b", "c", "d", "e-", "f"]);
  });
});
