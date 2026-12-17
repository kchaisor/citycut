declare global {
  interface Window {
    umami?: { track: (name: string, data?: Record<string, string | number | boolean>) => void };
  }
}

const SCRIPT_SRC = "https://cloud.umami.is/script.js";
const DOMAINS = "citycut.kchaisor.com,citycut-kchai.vercel.app,kchaisor.github.io";

export type ExportKind =
  | "3dm"
  | "ai"
  | "svg"
  | "png"
  | "sun-zip"
  | "solar-sheets"
  | "wind-sheets"
  | "views-zip"
  | "section"
  | "json"
  | "other";

export function initAnalytics(): void {
  const websiteId = import.meta.env.VITE_UMAMI_WEBSITE_ID;
  if (!websiteId || document.querySelector(`script[src="${SCRIPT_SRC}"]`)) return;
  const script = document.createElement("script");
  script.defer = true;
  script.src = SCRIPT_SRC;
  script.dataset.websiteId = websiteId;
  script.dataset.domains = DOMAINS;
  script.dataset.doNotTrack = "true";
  document.head.appendChild(script);
}

export function track(name: string, data?: Record<string, string | number | boolean>): void {
  try {
    window.umami?.track(name, data);
  } catch {
    return;
  }
}

export function exportKind(filename: string): ExportKind {
  if (/-section-[^/]*\.(svg|3dm)$/i.test(filename)) return "section";
  if (/_SunStudy_.*\.zip$/i.test(filename)) return "sun-zip";
  if (/_SunHours_.*\.(png|zip)$/i.test(filename)) return "solar-sheets";
  if (/_Wind_.*\.(png|zip)$/i.test(filename)) return "wind-sheets";
  if (/-views\.zip$/i.test(filename)) return "views-zip";
  if (/\.3dm$/i.test(filename)) return "3dm";
  if (/\.ai$/i.test(filename)) return "ai";
  if (/\.svg$/i.test(filename)) return "svg";
  if (/\.json$/i.test(filename)) return "json";
  if (/^citycut-.*\.png$/.test(filename)) return "png";
  if (/\.png$/i.test(filename)) return "views-zip";
  return "other";
}
