import { describe, expect, it } from "vitest";
import { ratchetProblems, readRepoFile, sourceFiles, tally } from "./ratchet.testutil";

const FONT_WEIGHTS = new Set(["400", "500", "600", "700"]);
const MIN_FONT_PX = 10;
const TOKEN_FONT = /^var\(--[\w-]+\)(\s*!important)?$/;

const css = () => sourceFiles("src", [".css"]);
const code = () => sourceFiles("src", [".ts", ".tsx"]);

const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "");
const stripRoot = (text: string) => stripComments(text).replace(/:root[^{]*\{[^}]*\}/g, "");
const lowerBaseline = "lower the baseline in designRules.test.ts";

function check(actual: Record<string, number>, baseline: Record<string, number>, noun: string, raise: string) {
  expect(ratchetProblems(actual, baseline, { noun, raise, lower: lowerBaseline })).toEqual([]);
}

function offScaleWeights(file: string): string[] {
  const text = readRepoFile(file);
  const pattern = file.endsWith(".css") ? /font-weight\s*:\s*([^;}]+)/g : /fontWeight\s*[:=]\s*\{?\s*["']?([\w.()-]+)/g;
  const values = [...stripComments(text).matchAll(pattern)].map((match) => match[1]!.trim());
  return values.filter((value) => !value.startsWith("var(") && (/^[\d.]+$/.test(value) || /^(normal|bold|bolder|lighter)$/.test(value)) && !FONT_WEIGHTS.has(value));
}

const WEIGHT_BASELINE: Record<string, number> = {
  "src/components/HeliodonPlanOverlay.tsx": 1,
  "src/components/WindRoseSvgChart.tsx": 1,
  "src/floating.css": 5,
  "src/index.css": 11,
};
const SMALL_TEXT_BASELINE: Record<string, number> = {
  "src/floating.css": 14,
};
const RAW_COLOUR_BASELINE: Record<string, number> = {
  "src/floating.css": 84,
  "src/index.css": 51,
};
const FONT_FAMILY_BASELINE: Record<string, number> = {
  "src/components/DrawingExplodedAxo.tsx": 4,
  "src/components/DrawingPlan.tsx": 3,
  "src/components/HeliodonPlanOverlay.tsx": 6,
  "src/components/NswPlanLayers.tsx": 1,
  "src/index.css": 1,
  "src/lib/viewStyleSegLayout.ts": 1,
};

describe("design rules (ratchet: counts may only go down)", () => {
  it("font weights are 400, 500, 600 or 700 (DESIGN-SYSTEM.md §10 item 14)", () => {
    const actual = tally([...css(), ...code()].flatMap((file) => offScaleWeights(file).map(() => file)));
    check(actual, WEIGHT_BASELINE, "off-scale font weights", "use 400, 500, 600 or 700.");
  });

  it(`font sizes in px are at least ${MIN_FONT_PX}px (DESIGN-SYSTEM.md §10 item 5)`, () => {
    const actual = tally(
      css().flatMap((file) =>
        [...stripComments(readRepoFile(file)).matchAll(/font-size\s*:\s*([\d.]+)px/g)]
          .filter((match) => Number(match[1]) < MIN_FONT_PX)
          .map(() => file),
      ),
    );
    check(actual, SMALL_TEXT_BASELINE, `font sizes under ${MIN_FONT_PX}px`, `use ${MIN_FONT_PX}px or larger, or a --font-size-… var from src/theme.css.`);
  });

  it("src/index.css and src/floating.css use colour tokens (DESIGN-SYSTEM.md §10 item 19)", () => {
    const actual = tally(
      ["src/index.css", "src/floating.css"].flatMap((file) =>
        [...stripRoot(readRepoFile(file)).matchAll(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g)].map(() => file),
      ),
    );
    check(actual, RAW_COLOUR_BASELINE, "raw colours", "use a token from src/colours.css or src/theme.css.");
  });

  it("font families come from a font token (--sans, --mono, --display) (DESIGN-SYSTEM.md §10 item 16)", () => {
    const families = (file: string): string[] => {
      const text = readRepoFile(file);
      const pattern = file.endsWith(".css") ? /font-family\s*:\s*([^;}]+)/g : /fontFamily\s*[:=]\s*\{?\s*(["'`][^"'`]*["'`])/g;
      const source = file.endsWith(".css") ? stripRoot(text) : text;
      return [...source.matchAll(pattern)]
        .map((match) => match[1]!.trim().replace(/^["'`]|["'`]$/g, ""))
        .filter((value) => !TOKEN_FONT.test(value));
    };
    const actual = tally([...css(), ...code()].flatMap((file) => families(file).map(() => file)));
    check(actual, FONT_FAMILY_BASELINE, "font families outside the tokens", "use var(--sans), var(--mono) or var(--display) from src/theme.css.");
  });
});
