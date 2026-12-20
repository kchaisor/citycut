import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

const maxLines = { max: 800, skipBlankLines: true, skipComments: true };

const legacyOversized = [
  "src/App.tsx",
  "src/components/Scene3D.tsx",
  "src/components/model/useModelPage.tsx",
  "src/lib/aiPlan.ts",
  "src/lib/aiView.ts",
  "src/lib/buildCity.ts",
  "src/lib/colours.ts",
  "src/lib/explodedAxo.ts",
  "src/lib/isometricDrawing.ts",
  "src/lib/rhinoExport.ts",
  "src/lib/terrain.ts",
];

const legacyHandRolledAbort = ["src/lib/explodedAxoPt.ts"];

const abortMessage = "Use throwIfAborted(signal) from src/lib/http.ts instead of hand-rolling the AbortError.";
const sleepMessage = "Use sleep(ms, signal) from src/lib/http.ts instead of hand-rolling the setTimeout promise.";
const abortSyntax = [
  {
    selector: "NewExpression[callee.name='DOMException']:matches([arguments.0.value='Aborted'], [arguments.1.value='AbortError'])",
    message: abortMessage,
  },
];
const sleepSyntax = [
  {
    selector: "NewExpression[callee.name='Promise'] > ArrowFunctionExpression > CallExpression[callee.name='setTimeout']",
    message: sleepMessage,
  },
  {
    selector: "NewExpression[callee.name='Promise']:has(CallExpression[callee.name='setTimeout']):has(CallExpression[callee.property.name='addEventListener'][arguments.0.value='abort'])",
    message: sleepMessage,
  },
];

export default [
  {
    linterOptions: { reportUnusedDisableDirectives: "warn" },
  },
  {
    ignores: ["dist/**", "node_modules/**", "scripts/**", "pipeline/**"],
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      "@typescript-eslint": tseslint.plugin,
      "react-hooks": reactHooks,
    },
    rules: {
      "max-lines": ["error", maxLines],
      "react-hooks/exhaustive-deps": "off",
      "no-restricted-syntax": ["error", ...abortSyntax, ...sleepSyntax],
      "@typescript-eslint/ban-ts-comment": [
        "error",
        {
          "ts-nocheck": true,
          "ts-ignore": true,
          "ts-expect-error": "allow-with-description",
          "minimumDescriptionLength": 8,
        },
      ],
    },
  },
  {
    files: legacyOversized,
    rules: {
      "max-lines": ["warn", maxLines],
    },
  },
  {
    files: ["src/lib/http.ts", "**/*.test.{ts,tsx}"],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    files: legacyHandRolledAbort,
    rules: { "no-restricted-syntax": ["error", ...sleepSyntax] },
  },
];
