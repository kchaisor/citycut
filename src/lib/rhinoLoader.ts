import rhino3dm from "rhino3dm/rhino3dm.module.js";
import type { RhinoModuleOptions } from "rhino3dm";

type Rhino = Awaited<ReturnType<typeof rhino3dm>>;

let rhinoPromise: Promise<Rhino> | null = null;

async function rhinoOptions(): Promise<RhinoModuleOptions> {
  // Vitest runs in Node, where the bundler URL for the wasm file is not a path
  // rhino3dm can read. The browser build drops this branch.
  if (import.meta.env.VITEST) {
    const { readFile } = await import("node:fs/promises");
    const { createRequire } = await import("node:module");
    const require = createRequire(import.meta.url);
    const wasmPath = require.resolve("rhino3dm/rhino3dm.wasm");
    return { wasmBinary: await readFile(wasmPath) };
  }
  const wasmUrl = (await import("rhino3dm/rhino3dm.wasm?url")).default;
  return { locateFile: () => wasmUrl };
}

export function loadRhino(): Promise<Rhino> {
  if (!rhinoPromise) {
    rhinoPromise = rhinoOptions().then((options) => rhino3dm(options));
  }
  return rhinoPromise;
}
