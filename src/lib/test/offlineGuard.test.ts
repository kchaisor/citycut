import { afterEach, describe, expect, it, vi } from "vitest";
import { guardFetch, isLocalUrl, takeBlockedRequests } from "./offlineGuard";

describe("offline guard", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("treats relative, localhost, data and blob URLs as local", () => {
    for (const u of ["/a.json", "a/b", "http://localhost:5173/x", "http://127.0.0.1/x", "data:text/plain,hi", "blob:abc", "file:///tmp/x"]) {
      expect(isLocalUrl(u), u).toBe(true);
    }
    for (const u of ["https://data.melbourne.vic.gov.au/api", "//example.com/x", "http://localhost.evil.com/"]) {
      expect(isLocalUrl(u), u).toBe(false);
    }
  });

  it("rejects with the fix-naming error on a live URL before reaching real fetch", async () => {
    const real = vi.fn(async () => new Response("ok"));
    const guarded = guardFetch(real as unknown as typeof fetch);
    await expect(guarded("https://data.melbourne.vic.gov.au/x")).rejects.toThrow(
      "Test tried a live request to https://data.melbourne.vic.gov.au/x. Stub fetch (vi.stubGlobal) or gate the test with networkTestsEnabled() from src/lib/test/networkTests.ts.",
    );
    expect(real).not.toHaveBeenCalled();
    expect(takeBlockedRequests()).toHaveLength(1);
  });

  it("passes local URLs through", async () => {
    const real = vi.fn(async () => new Response("ok"));
    await guardFetch(real as unknown as typeof fetch)("data:text/plain,hi");
    expect(real).toHaveBeenCalledOnce();
  });

  it("the installed global guard rejects live URLs and lets stubs through", async () => {
    await expect(fetch("https://example.com/")).rejects.toThrow("Test tried a live request");
    expect(takeBlockedRequests()).toHaveLength(1);
    const stub = vi.fn(async () => new Response("stubbed"));
    vi.stubGlobal("fetch", stub);
    await fetch("https://example.com/");
    expect(stub).toHaveBeenCalledOnce();
  });
});
