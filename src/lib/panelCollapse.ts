

export const NARROW_PANEL_QUERY = "(max-width: 640px)";

export function resolvePanelCollapsed(stored: string | null, isNarrow: boolean): boolean {
  if (stored === "1" || stored === "true") return true;
  if (stored === "0" || stored === "false") return false;
  return isNarrow;
}

export function viewportIsNarrow(): boolean {
  try {
    return window.matchMedia(NARROW_PANEL_QUERY).matches;
  } catch {
    return false;
  }
}
