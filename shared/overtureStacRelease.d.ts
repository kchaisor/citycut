export const OVERTURE_RELEASE_FALLBACK: string;

export function releaseIdFromStacHref(href: string | null | undefined): string | null;

export type StacReleaseCatalog = {
  latest?: string;
  links?: { rel: string; href: string; latest?: boolean }[];
};

export function listedReleaseFromStacCatalog(catalog: StacReleaseCatalog): string | null;

export function releaseFromStacCatalog(catalog: StacReleaseCatalog): string;
