import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

export function buildForPreview(repoRoot: string): Promise<void> {
  if (process.env.CITYCUT_SKIP_E2E_BUILD === "1" && existsSync(path.join(repoRoot, "dist", "index.html"))) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const build = spawn("npm", ["run", "build"], { cwd: repoRoot, stdio: "ignore" });
    build.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`build exited ${code}`))));
  });
}
