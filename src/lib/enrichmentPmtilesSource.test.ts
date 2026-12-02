import { afterEach, describe, expect, it, vi } from "vitest";
import { EtagMismatch } from "pmtiles";
import { busyMessage, busyRetryDelayMs, EnrichmentPmtilesSource } from "./enrichmentPmtilesSource";

describe("EnrichmentPmtilesSource", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("dedupes concurrent range reads for the same url, offset, and length", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        await new Promise((r) => setTimeout(r, 20));
        return new Response(new Uint8Array([1, 2, 3]).buffer, {
          status: 206,
          headers: { "content-length": "3" },
        });
      }),
    );
    const source = new EnrichmentPmtilesSource("https://example.test/enrichment.pmtiles");
    const [a, b] = await Promise.all([
      source.getBytes(100, 50),
      source.getBytes(100, 50),
    ]);
    expect(calls).toBe(1);
    expect(a.data.byteLength).toBe(3);
    expect(b.data).toBe(a.data);
  });

  it("retries once when a ranged response has an empty body", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        const body = calls === 1 ? new ArrayBuffer(0) : new Uint8Array([9]).buffer;
        return new Response(body, {
          status: 206,
          headers: { "content-length": String(body.byteLength || 184691) },
        });
      }),
    );
    const source = new EnrichmentPmtilesSource("https://example.test/enrichment.pmtiles");
    const result = await source.getBytes(2100602, 184691);
    expect(calls).toBe(2);
    expect(result.data.byteLength).toBe(1);
  });

  it("uses cache no-store and referrerPolicy no-referrer on range fetches (avoids CloudFront 403 on *.vercel.app)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        expect(init?.cache).toBe("no-store");
        expect(init?.referrerPolicy).toBe("no-referrer");
        return new Response(new Uint8Array([0]).buffer, { status: 206 });
      }),
    );
    const source = new EnrichmentPmtilesSource("https://tiles.overturemaps.org/2026-10-21.0/buildings.pmtiles");
    await source.getBytes(0, 1);
  });

  it("never sends conditional headers (GitHub Pages answers If-None-Match with 304)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const h = new Headers(init?.headers);
        if (h.has("if-none-match") || h.has("if-modified-since")) {
          return new Response(null, { status: 304, headers: { etag: '"abc"' } });
        }
        return new Response(new Uint8Array([7, 8]).buffer, { status: 206, headers: { etag: '"abc"' } });
      }),
    );
    const source = new EnrichmentPmtilesSource("https://example.test/enrichment.pmtiles");
    const result = await source.getBytes(500, 2, undefined, '"abc"');
    expect(result.data.byteLength).toBe(2);
    expect(result.etag).toBe('"abc"');
  });

  it("throws EtagMismatch when the file changed under a known etag", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new Uint8Array([1]).buffer, { status: 206, headers: { etag: '"new"' } })),
    );
    const source = new EnrichmentPmtilesSource("https://example.test/enrichment.pmtiles");
    await expect(source.getBytes(900, 1, undefined, '"old"')).rejects.toBeInstanceOf(EtagMismatch);
  });

  it("waits and retries when the tile server is rate limiting, then reads the tile", async () => {
    vi.useFakeTimers();
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        if (calls === 1) return new Response(null, { status: 429, headers: { "Retry-After": "1" } });
        return new Response(new Uint8Array([7]).buffer, { status: 206 });
      }),
    );
    const read = new EnrichmentPmtilesSource("https://tiles.example.test/busy-once.pmtiles").getBytes(0, 1);
    await vi.advanceTimersByTimeAsync(1_000);
    const result = await read;
    expect(calls).toBe(2);
    expect(result.data.byteLength).toBe(1);
    vi.useRealTimers();
  });

  it("stops after three refusals with a plain message naming the server", async () => {
    vi.useFakeTimers();
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        return new Response(null, { status: 429 });
      }),
    );
    const read = new EnrichmentPmtilesSource("https://tiles.example.test/busy-always.pmtiles").getBytes(0, 1);
    const outcome = expect(read).rejects.toThrow("tiles.example.test refused the map data (HTTP 429, too many requests) after 3 tries. Try again in a minute.");
    await vi.advanceTimersByTimeAsync(10_000);
    await outcome;
    expect(calls).toBe(3);
    vi.useRealTimers();
  });

  it("does not retry other errors", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        return new Response(null, { status: 404 });
      }),
    );
    await expect(new EnrichmentPmtilesSource("https://tiles.example.test/missing.pmtiles").getBytes(0, 1)).rejects.toThrow("Bad response code: 404");
    expect(calls).toBe(1);
  });

  it("follows the server's Retry-After within a 10 s cap, and backs off 2 s then 5 s without one", () => {
    expect(busyRetryDelayMs(0, "3")).toBe(3_000);
    expect(busyRetryDelayMs(0, "600")).toBe(10_000);
    expect(busyRetryDelayMs(0, null)).toBe(2_000);
    expect(busyRetryDelayMs(1, "Wed, 21 Oct 2026 07:28:00 GMT")).toBe(5_000);
    expect(busyMessage("https://tiles.overturemaps.org/x/buildings.pmtiles", 503)).toContain("tiles.overturemaps.org refused the map data (HTTP 503, server busy)");
  });
});
