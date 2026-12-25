import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test as base } from "@playwright/test";

export { expect, type Locator, type Page } from "@playwright/test";

const STAC_CATALOG_URL = "https://stac.overturemaps.org/catalog.json";
const STAC_CATALOG_BODY = readFileSync(
  fileURLToPath(new URL("./fixtures/overture-stac-catalog.json", import.meta.url)),
  "utf8",
);

const VICMAP_WFS_URL = "https://opendata.maps.vic.gov.au/geoserver/wfs**";
const VICMAP_WFS_BODY = JSON.stringify({ type: "FeatureCollection", features: [] });

export const test = base.extend<{ overtureStacCatalog: void; vicmapWfs: void }>({
  vicmapWfs: [
    async ({ page }, use) => {
      await page.route(VICMAP_WFS_URL, (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: VICMAP_WFS_BODY,
        }),
      );
      await use();
    },
    { auto: true },
  ],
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
});
