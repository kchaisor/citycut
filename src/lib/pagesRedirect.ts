const TARGET_ORIGIN = "https://citycut.kelvinchai.com";
const PAGES_HOST = "kchaisor.github.io";
const BASE = "/citycut";

export function pagesRedirectTarget(
  location: Pick<Location, "hostname" | "pathname" | "search" | "hash">,
  enabled: boolean,
): string | null {
  if (!enabled || location.hostname !== PAGES_HOST) return null;
  const { pathname } = location;
  if (pathname !== BASE && !pathname.startsWith(`${BASE}/`)) return null;
  return `${TARGET_ORIGIN}${pathname.slice(BASE.length) || "/"}${location.search}${location.hash}`;
}
