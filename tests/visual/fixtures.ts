import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test as base } from "@playwright/test";

export { expect, type Locator, type Page } from "@playwright/test";

const STAC_CATALOG_URL = "https://stac.overturemaps.org/catalog.json";
const STAC_CATALOG_BODY = readFileSync(
  fileURLToPath(new URL("./fixtures/overture-stac-catalog.json", import.meta.url)),
  "utf8",
);

const VICMAP_HAR = fileURLToPath(new URL("./fixtures/vicmap.har", import.meta.url));
const VICMAP_URLS = /^https:\/\/(opendata\.maps\.vic\.gov\.au\/|services-ap1\.arcgis\.com\/P744lA0wf4LlBZ84\/ArcGIS\/rest\/services\/Vicmap_)/;
const RECORD_VICMAP = process.env.CITYCUT_RECORD_VICMAP === "1";

export const test = base.extend<{ overtureStacCatalog: void; vicmapResponses: void }>({
  overtureStacCatalog: [
    async ({ page }, use) => {
      await page.route(STAC_CATALOG_URL, (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: STAC_CATALOG_BODY,
        }),
      );
      await use();
    },
    { auto: true },
  ],
  vicmapResponses: [
    async ({ page }, use) => {
      if (!RECORD_VICMAP && existsSync(VICMAP_HAR)) {
        const har = JSON.parse(readFileSync(VICMAP_HAR, "utf8")) as { log: { entries: { response: { status: number }; request: { url: string } }[] } };
        const bad = har.log.entries.filter((entry) => entry.response.status < 200 || entry.response.status >= 400);
        if (bad.length > 0) throw new Error(`vicmap.har holds failed responses; re-record: ${bad.map((entry) => entry.request.url.slice(0, 120)).join(", ")}`);
      }
      if (RECORD_VICMAP || existsSync(VICMAP_HAR)) {
        await page.routeFromHAR(VICMAP_HAR, {
          url: VICMAP_URLS,
          update: RECORD_VICMAP,
          updateContent: "embed",
          updateMode: "minimal",
          notFound: "fallback",
        });
      }
      await use();
    },
    { auto: true },
  ],
});
