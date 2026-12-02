import { EtagMismatch, type RangeResponse } from "pmtiles";

type RangeResult = RangeResponse & { data: ArrayBuffer };

const BUSY_CODES = new Set([429, 503]);
const BUSY_RETRY_DELAYS_MS = [2_000, 5_000];
const RETRY_AFTER_CAP_MS = 10_000;

export function busyRetryDelayMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter == null ? NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, RETRY_AFTER_CAP_MS);
  return BUSY_RETRY_DELAYS_MS[Math.min(attempt, BUSY_RETRY_DELAYS_MS.length - 1)]!;
}

export function busyMessage(url: string, status: number): string {
  const host = (() => {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  })();
  const reason = status === 429 ? "too many requests" : "server busy";
  return `${host} refused the map data (HTTP ${status}, ${reason}) after ${BUSY_RETRY_DELAYS_MS.length + 1} tries. Try again in a minute.`;
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function fetchWithBusyRetry(url: string, init: RequestInit & { signal?: AbortSignal }): Promise<Response> {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(url, init);
    if (!BUSY_CODES.has(response.status) || attempt >= BUSY_RETRY_DELAYS_MS.length) return response;
    await wait(busyRetryDelayMs(attempt, response.headers.get("Retry-After")), init.signal);
  }
}

const inflightRanges = new Map<string, Promise<RangeResult>>();

async function fetchRangeOnce(
  url: string,
  offset: number,
  length: number,
  signal?: AbortSignal,
  etag?: string,
  allowEmptyRetry = true,
): Promise<RangeResult> {
  const headers = new Headers();
  headers.set("range", `bytes=${offset}-${offset + length - 1}`);
  // No conditional header: "If-None-Match" makes GitHub Pages answer 304 with no body.
  // Like pmtiles' FetchSource, compare the returned ETag instead.
  // Omit Referer: tiles.overturemaps.org CloudFront WAF blocks *.vercel.app Referer headers with 403.
  const response = await fetchWithBusyRetry(url, { signal, headers, cache: "no-store", referrerPolicy: "no-referrer" });
  const rawEtag = response.headers.get("Etag");
  const responseEtag = rawEtag?.startsWith("W/") ? undefined : rawEtag ?? undefined;
  if (etag && responseEtag && responseEtag !== etag) {
    throw new EtagMismatch(`Server returned non-matching ETag ${etag}`);
  }
  if (BUSY_CODES.has(response.status)) {
    throw new Error(busyMessage(url, response.status));
  }
  if (response.status >= 300) {
    throw new Error(`Bad response code: ${response.status}`);
  }
  const data = await response.arrayBuffer();
  if (data.byteLength === 0 && length > 0 && allowEmptyRetry) {
    return fetchRangeOnce(url, offset, length, signal, etag, false);
  }
  return {
    data,
    etag: responseEtag,
    cacheControl: response.headers.get("Cache-Control") ?? undefined,
    expires: response.headers.get("Expires") ?? undefined,
  };
}

function dedupedRangeFetch(
  url: string,
  offset: number,
  length: number,
  signal?: AbortSignal,
  etag?: string,
): Promise<RangeResult> {
  const key = `${url}|${offset}|${length}`;
  let pending = inflightRanges.get(key);
  if (!pending) {
    pending = fetchRangeOnce(url, offset, length, signal, etag);
    inflightRanges.set(key, pending);
    pending
      .finally(() => {
        if (inflightRanges.get(key) === pending) inflightRanges.delete(key);
      })
      .catch(() => {});
  }
  return pending;
}

export class EnrichmentPmtilesSource {
  constructor(private readonly url: string) {}

  getKey(): string {
    return this.url;
  }

  getBytes(
    offset: number,
    length: number,
    signal?: AbortSignal,
    etag?: string,
  ): Promise<RangeResult> {
    return dedupedRangeFetch(this.url, offset, length, signal, etag);
  }
}
