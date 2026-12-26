import { describe, expect, it } from "vitest";
import { computeNeeds, NEED_IDS } from "./needs";
import { loadNeedsData } from "./needsSources";
import { networkTestsEnabled } from "./test/networkTests";

const SITES = [
  { name: "Melbourne CBD", origin: { lat: -37.8136, lon: 144.9631 }, region: "vic" as const, state: "Vicmap" },
  { name: "Parramatta", origin: { lat: -33.815, lon: 151.0011 }, region: "nsw" as const, state: "NSW Spatial Services" },
];

describe.skipIf(!networkTestsEnabled())("15-minute needs, live sources", () => {
  for (const site of SITES) {
    it(`finds every need within 15 minutes in ${site.name}`, async () => {
      const data = await loadNeedsData(site.origin, site.region, [0, 0]);
      expect(data.unavailable).toEqual({});
      const result = computeNeeds(data.roads, { kind: "centre", at: [0, 0] }, data.places, data.unavailable, data.notes);
      if (result.status !== "ready") throw new Error(result.status);
      expect(result.metCount).toBe(NEED_IDS.length);
      expect(result.rows.find((row) => row.need === "school")!.nearest!.source).toBe(site.state);
    }, 120_000);
  }
});
