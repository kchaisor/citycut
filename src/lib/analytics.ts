declare global {
  interface Window {
    umami?: { track: (name: string, data?: Record<string, string | number | boolean>) => void };
  }
}

const SCRIPT_SRC = "https://cloud.umami.is/script.js";
export const DEFAULT_UMAMI_WEBSITE_ID = "2537d60f-a8b8-498f-a471-666e8e71081e";
export const ANALYTICS_HOSTS = ["citycut.kelvinchai.com", "citycut.kchaisor.com", "citycut-kchai.vercel.app"] as const;

export type UmamiScriptConfig = { src: string; websiteId: string; domains: string };

export function umamiScriptConfig(input: { prod: boolean; hostname: string; websiteId?: string }): UmamiScriptConfig | null {
  if (!input.prod || !(ANALYTICS_HOSTS as readonly string[]).includes(input.hostname)) return null;
  return { src: SCRIPT_SRC, websiteId: input.websiteId || DEFAULT_UMAMI_WEBSITE_ID, domains: ANALYTICS_HOSTS.join(",") };
}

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
  const config = umamiScriptConfig({
    prod: import.meta.env.PROD,
    hostname: location.hostname,
    websiteId: import.meta.env.VITE_UMAMI_WEBSITE_ID,
  });
  if (!config || document.querySelector(`script[src="${config.src}"]`)) return;
  const script = document.createElement("script");
  script.defer = true;
  script.src = config.src;
  script.dataset.websiteId = config.websiteId;
  script.dataset.domains = config.domains;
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
