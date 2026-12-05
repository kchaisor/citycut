#!/usr/bin/env node
import { execFileSync } from "node:child_process";

const base = process.argv[2] ?? "origin/main";
const body = process.env.PR_BODY ?? "";
const files = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { encoding: "utf8" }).split("\n").filter(Boolean);
const app = files.filter((f) => /^src\/.+\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$|\.testutil\.ts$/.test(f));
const spec = files.some((f) => /^docs\/specs\/.+\.md$/.test(f));
const optOut = /^Spec: none\b/m.test(body);

if (app.length && !spec && !optOut) {
  console.error(
    `This PR changes app code (${app.length} file(s), e.g. ${app[0]}) but no docs/specs/*.md.\n` +
      "Update the feature's spec, or add a line starting 'Spec: none' to the PR body saying why it needs none.",
  );
  process.exit(1);
}
console.log(app.length ? (spec ? "Spec updated." : "Spec: none (opted out in PR body).") : "No app code changed.");
