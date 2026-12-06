import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test as base } from "@playwright/test";

export { expect, type Locator, type Page } from "@playwright/test";

const STAC_CATALOG_URL = "https://stac.overturemaps.org/catalog.json";
const STAC_CATALOG_BODY = readFileSync(
  fileURLToPath(new URL("./fixtures/overture-stac-catalog.json", import.meta.url)),
  "utf8",
);

export const test = base.extend<{ overtureStacCatalog: void }>({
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
