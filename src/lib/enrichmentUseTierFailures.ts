import type { UseTierFailure } from "../types";

export const LIVE_ZONES_COVERED_BY_TILES =
  "Live Vicmap zone check unavailable; zones come from the building use tiles";

export function buildEnrichmentUseTierFailures(input: {
  baseFailures: UseTierFailure[];
  enrichmentError: string | null;
  coverageMessage: string | null;
  zonesFetchIncomplete?: boolean;
}): UseTierFailure[] {
  const tilesCoverCut = !input.enrichmentError && !input.coverageMessage;
  const failures = input.baseFailures.map((failure) =>
    failure.tier === "zone" && tilesCoverCut
      ? { ...failure, message: LIVE_ZONES_COVERED_BY_TILES, coveredByTiles: true }
      : failure,
  );
  if (input.zonesFetchIncomplete) {
    failures.push({
      id: "enrichment_zones_wfs_incomplete",
      tier: "enrichment_tiles",
      message:
        "Offline zone bake missed Vicmap WFS pages; buildings without a zone match may show as unclassified until tiles are rebuilt",
    });
  }
  if (input.enrichmentError) {
    failures.push({
      id: "enrichment_tiles_fetch",
      tier: "enrichment_tiles",
      message: `Building enrichment tiles unavailable (${input.enrichmentError}); live Vicmap zones used for use`,
    });
  }
  if (input.coverageMessage) {
    failures.push({
      id: "enrichment_coverage",
      tier: "enrichment_coverage",
      message: input.coverageMessage,
    });
  }
  return failures;
}
