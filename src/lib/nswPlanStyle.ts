import type { ColourKey } from "./colours";

export function nswZoneColourKey(code: string): ColourKey {
  const c = code.trim().toUpperCase();
  if (/^RU/.test(c)) return "--nsw-zone-ru";
  if (/^RE/.test(c)) return "--nsw-zone-re";
  if (/^R\d/.test(c)) return "--nsw-zone-r";
  if (/^MU/.test(c) || /^B\d/.test(c)) return "--nsw-zone-mu";
  if (/^E\d/.test(c)) return "--nsw-zone-e";
  if (/^IN/.test(c)) return "--nsw-zone-in";
  if (/^SP/.test(c)) return "--nsw-zone-sp";
  if (/^C\d/.test(c)) return "--nsw-zone-c";
  if (/^W\d/.test(c)) return "--nsw-zone-w";
  return "--nsw-zone-other";
}
