import {
  OVERTURE_RELEASE_FALLBACK,
  listedReleaseFromStacCatalog,
  releaseFromStacCatalog as releaseFromStacCatalogShared,
  releaseIdFromStacHref,
} from "../../shared/overtureStacRelease.js";

export { OVERTURE_RELEASE_FALLBACK, releaseIdFromStacHref };

const STAC_CATALOG_URL = "https://stac.overturemaps.org/catalog.json";
export const OVERTURE_RELEASE_STORAGE_KEY = "citycut:overture-release";
export const OVERTURE_RELEASE_STORAGE_TTL_MS = 24 * 60 * 60 * 1000;
const RELEASE_ID = /^\d{4}-\d{2}-\d{2}\.\d+$/;

export type OvertureReleaseResolution = {
  release: string;
  stacWarning: string | null;
};

type StacLink = { rel: string; href: string; title?: string; latest?: boolean };

type StacCatalog = {
  stac_version?: string;
  latest?: string;
  links?: StacLink[];
};

type StoredRelease = { release: string; fetchedAt: number };

let cachedResolution: OvertureReleaseResolution | null = null;

export function overtureBuildingsUrl(release: string): string {
  return `https://tiles.overturemaps.org/${release}/buildings.pmtiles`;
}

export function overtureTransportationUrl(release: string): string {
  return `https://tiles.overturemaps.org/${release}/transportation.pmtiles`;
}

export function overtureBaseUrl(release: string): string {
  return `https://tiles.overturemaps.org/${release}/base.pmtiles`;
}

export function releaseFromStacCatalog(catalog: StacCatalog): string {
  return releaseFromStacCatalogShared(catalog);
}

function readStoredRelease(now: number): string | null {
  try {
    const raw = globalThis.localStorage?.getItem(OVERTURE_RELEASE_STORAGE_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Partial<StoredRelease>;
    if (typeof stored.release !== "string" || !RELEASE_ID.test(stored.release)) return null;
    if (typeof stored.fetchedAt !== "number" || !Number.isFinite(stored.fetchedAt)) return null;
    const age = now - stored.fetchedAt;
    if (age < 0 || age >= OVERTURE_RELEASE_STORAGE_TTL_MS) return null;
    return stored.release;
  } catch {
    return null;
  }
}

function writeStoredRelease(release: string, now: number): void {
  try {
    const stored: StoredRelease = { release, fetchedAt: now };
    globalThis.localStorage?.setItem(OVERTURE_RELEASE_STORAGE_KEY, JSON.stringify(stored));
  } catch {
    return;
  }
}

export async function resolveOvertureReleaseWithMeta(
  signal?: AbortSignal,
): Promise<OvertureReleaseResolution> {
  if (cachedResolution) return cachedResolution;
  const stored = readStoredRelease(Date.now());
  if (stored) {
    cachedResolution = { release: stored, stacWarning: null };
    return cachedResolution;
  }
  try {
    const response = await fetch(STAC_CATALOG_URL, { signal, referrerPolicy: "no-referrer" });
    if (!response.ok) {
      cachedResolution = {
        release: OVERTURE_RELEASE_FALLBACK,
        stacWarning: `Overture STAC catalog HTTP ${response.status}; using pinned release ${OVERTURE_RELEASE_FALLBACK}.`,
      };
      return cachedResolution;
    }
    const catalog = (await response.json()) as StacCatalog;
    const listed = listedReleaseFromStacCatalog(catalog);
    if (listed) writeStoredRelease(listed, Date.now());
    cachedResolution = { release: listed ?? OVERTURE_RELEASE_FALLBACK, stacWarning: null };
    return cachedResolution;
  } catch {
    cachedResolution = {
      release: OVERTURE_RELEASE_FALLBACK,
      stacWarning: `Overture STAC catalog unavailable (network error); using pinned release ${OVERTURE_RELEASE_FALLBACK}.`,
    };
    return cachedResolution;
  }
}

export async function resolveOvertureReleaseForApp(
  manifest: { overtureRelease?: string } | null | undefined,
  signal?: AbortSignal,
): Promise<OvertureReleaseResolution> {
  const baked = manifest?.overtureRelease?.trim();
  if (baked && RELEASE_ID.test(baked)) {
    return { release: baked, stacWarning: null };
  }
  return resolveOvertureReleaseWithMeta(signal);
}

export async function resolveOvertureRelease(signal?: AbortSignal): Promise<string> {
  return (await resolveOvertureReleaseWithMeta(signal)).release;
}

export function clearOvertureReleaseCache(): void {
  cachedResolution = null;
}
