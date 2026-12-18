import { describe, expect, it } from "vitest";
import { readRepoFile, sourceFiles } from "./ratchet.testutil";

const OWNER = "src/lib/download.ts";
const ALLOWED: Record<string, string> = {};
const CREATES_DOWNLOAD = [/\.download\s*=/, /setAttribute\(\s*["']download["']/, /createObjectURL\s*\(/, /<a\b[^>]*\sdownload\b/];

describe("every download is tracked", () => {
  it("only src/lib/download.ts creates downloads", () => {
    const offenders = sourceFiles("src", [".ts", ".tsx"]).filter(
      (file) =>
        file !== OWNER &&
        !(file in ALLOWED) &&
        CREATES_DOWNLOAD.some((pattern) => pattern.test(readRepoFile(file))),
    );
    expect(
      offenders,
      `${offenders.join(", ")}: Route this download through downloadBlob/downloadBytes in src/lib/download.ts so it is tracked`,
    ).toEqual([]);
  });
});
