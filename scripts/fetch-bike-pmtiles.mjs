import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BIKE_MANIFEST_NAME, BIKE_PMTILES_NAME } from "./bike-network-lib.mjs";
import { resolvePrebakedDeploy } from "./fetch-trees-lib.mjs";

const release = process.env.BIKE_RELEASE?.trim() || "bike-network-latest";
const publicDir = process.env.BIKE_PUBLIC_DIR ?? "public";
const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN ?? "";
const tempDir = mkdtempSync(join(tmpdir(), "citycut-bike-"));
const clear = () => {
  rmSync(join(publicDir, BIKE_PMTILES_NAME), { force: true });
  rmSync(join(publicDir, BIKE_MANIFEST_NAME), { force: true });
};
try {
  let download = { status: 1, stderr: "no GH_TOKEN" };
  if (token) {
    download = spawnSync("gh", ["release", "download", release, "-p", BIKE_PMTILES_NAME, "-p", BIKE_MANIFEST_NAME, "-D", tempDir, "--clobber"], {
      encoding: "utf8",
      env: { ...process.env, GH_TOKEN: token },
    });
  }
  const result = resolvePrebakedDeploy({
    tempDir,
    downloadOk: download.status === 0,
    downloadError: download.stderr || download.stdout || "",
    release,
    pmtilesName: BIKE_PMTILES_NAME,
    manifestName: BIKE_MANIFEST_NAME,
  });
  if (result.ok) {
    mkdirSync(publicDir, { recursive: true });
    copyFileSync(join(tempDir, BIKE_PMTILES_NAME), join(publicDir, BIKE_PMTILES_NAME));
    copyFileSync(join(tempDir, BIKE_MANIFEST_NAME), join(publicDir, BIKE_MANIFEST_NAME));
    console.info(`[bike] Installed ${release} (${result.bytes} bytes, built ${result.generatedAt}) into ${publicDir}/`);
  } else {
    clear();
    console.warn(`[bike] ${result.message}; bike links will fall back to Overture paths.`);
  }
} catch (err) {
  clear();
  console.warn(`[bike] install failed (${err instanceof Error ? err.message : err}); bike links will fall back to Overture paths.`);
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
