import { networkTestsEnabled } from "./networkTests";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const LOCAL_PROTOCOLS = new Set(["data:", "blob:", "file:"]);

export function isLocalUrl(url: string): boolean {
  if (!/^[a-z][a-z0-9+.-]*:|^\/\//i.test(url)) return true;
  let parsed: URL;
  try {
    parsed = new URL(url, "http://localhost/");
  } catch {
    return true;
  }
  if (LOCAL_PROTOCOLS.has(parsed.protocol)) return true;
  return LOCAL_HOSTS.has(parsed.hostname);
}

const ALLOW_LISTED_TESTS =
  /src\/components\/(DrawingExplodedAxo|ModelPage\.(display3d|explodedAxo|imported\w+|namedViews|roadColour))\.test\.tsx$/;

export function isAllowListedTest(testPath: string): boolean {
  return ALLOW_LISTED_TESTS.test(testPath);
}

const blocked: Error[] = [];

export function takeBlockedRequests(): Error[] {
  return blocked.splice(0);
}

function block(url: string): Error {
  const err = liveRequestError(url);
  blocked.push(err);
  return err;
}

export function liveRequestError(url: string): Error {
  return new Error(
    `Test tried a live request to ${url}. Stub fetch (vi.stubGlobal) or gate the test with networkTestsEnabled() from src/lib/test/networkTests.ts.`,
  );
}

type FetchFn = typeof fetch;

export function guardFetch(real: FetchFn): FetchFn {
  return async function guardedFetch(input, init) {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!networkTestsEnabled() && !isLocalUrl(url)) throw block(url);
    return real(input, init);
  };
}

export function installOfflineGuard(): void {
  const g = globalThis as { fetch?: FetchFn; XMLHttpRequest?: { prototype: { open: (...a: unknown[]) => unknown } } };
  if (typeof g.fetch === "function") g.fetch = guardFetch(g.fetch.bind(globalThis));
  const xhr = g.XMLHttpRequest?.prototype;
  if (xhr) {
    const open = xhr.open;
    xhr.open = function guardedOpen(this: unknown, method: unknown, url: unknown, ...rest: unknown[]) {
      const href = String(url);
      if (!networkTestsEnabled() && !isLocalUrl(href)) throw block(href);
      return open.call(this, method, url, ...rest);
    };
  }
}
