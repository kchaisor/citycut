import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readRepoFile } from "./ratchet.testutil";

const SKILLS = [".claude/skills/verify-citycut/SKILL.md", ".cursor/skills/verify-citycut/SKILL.md"];
const DOCS = ["AGENTS.md", "CLAUDE.md", ...SKILLS];
const bytes = (file: string) => Buffer.byteLength(readRepoFile(file), "utf8");

const mentions = (file: string) => [...readRepoFile(file).matchAll(/`([^`\n]+)`/g)].map((match) => match[1]!);

describe("agent docs", () => {
  it("keeps the two verify-citycut skills identical", () => {
    expect(readRepoFile(SKILLS[1]!), `copy ${SKILLS[0]} to ${SKILLS[1]}`).toBe(readRepoFile(SKILLS[0]!));
  });

  it("only names files that exist", () => {
    const missing = DOCS.flatMap((doc) =>
      mentions(doc)
        .filter((text) => /^(src|scripts|docs|\.github|\.claude|\.cursor)\/[\w./-]+$/.test(text))
        .filter((text) => !existsSync(path.join(process.cwd(), text)))
        .map((text) => `${doc} mentions ${text}, which does not exist: fix the path or delete the mention`),
    );
    expect(missing).toEqual([]);
  });

  it("only names npm scripts that exist", () => {
    const scripts = JSON.parse(readRepoFile("package.json")).scripts as Record<string, string>;
    const missing = DOCS.flatMap((doc) =>
      mentions(doc)
        .map((text) => /^npm run ([\w:-]+)/.exec(text)?.[1])
        .filter((name): name is string => !!name && !(name in scripts))
        .map((name) => `${doc} mentions npm run ${name}, which is not in package.json scripts: fix the name or delete the mention`),
    );
    expect(missing).toEqual([]);
  });

  it("has CLAUDE.md import AGENTS.md instead of copying it", () => {
    const claude = readRepoFile("CLAUDE.md");
    expect(claude.split("\n"), "add the line @AGENTS.md to CLAUDE.md").toContain("@AGENTS.md");
    expect(claude, "Working rules live only in AGENTS.md: delete the copy from CLAUDE.md").not.toMatch(/^## Working rules/m);
  });

  it("keeps the root prose small", () => {
    const ceilings: [string, number][] = [["AGENTS.md", 3000], ["CLAUDE.md", 1500], ...SKILLS.map((file): [string, number] => [file, 1200])];
    const over = ceilings
      .filter(([file, max]) => bytes(file) > max)
      .map(([file, max]) => `${file} is ${bytes(file)} bytes, ceiling ${max}: move what a check can enforce into a test and delete prose that restates code`);
    expect(over).toEqual([]);
  });
});
