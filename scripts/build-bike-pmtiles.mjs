import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { pick } from "stream-json/filters/pick.js";
import { streamArray } from "stream-json/streamers/stream-array.js";
import {
  BIKE_LAYER,
  BIKE_MANIFEST_NAME,
  BIKE_PMTILES_NAME,
  BIKE_ZOOM,
  NSW_BIKE_URL,
  VIC_BIKE_URL,
  nswFeatures,
  projectorFromPrj,
  readDbf,
  readPolylineShp,
  vicFeature,
} from "./bike-network-lib.mjs";

const CACHE = process.env.BIKE_CACHE ?? "tmp/bike-cache";
const OUT = process.env.BIKE_PUBLIC_DIR ?? "public";

async function download(url, dest) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed ${url}: HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(dest));
  return response.headers.get("last-modified");
}

async function main() {
  mkdirSync(CACHE, { recursive: true });
  mkdirSync(OUT, { recursive: true });
  const vicPath = join(CACHE, "vic.geojson");
  const nswZip = join(CACHE, "nsw.zip");
  const stamps = { vic: null, nsw: null };
  if (!process.env.SKIP_BIKE_DOWNLOAD) {
    console.log("Downloading the Victorian bicycle infrastructure network…");
    stamps.vic = await download(VIC_BIKE_URL, vicPath);
    console.log("Downloading the NSW existing bicycle network…");
    stamps.nsw = await download(NSW_BIKE_URL, nswZip);
  }
  const unzip = spawnSync("unzip", ["-o", "-q", nswZip, "-d", join(CACHE, "nsw")], { stdio: "inherit" });
  if (unzip.status !== 0) throw new Error("unzip failed for the NSW bicycle network");

  const merged = join(CACHE, "bike.geojson");
  const out = createWriteStream(merged);
  const counts = { vic: 0, nsw: 0 };
  out.write('{"type":"FeatureCollection","features":[');
  let first = true;
  const put = (feature) => {
    out.write((first ? "" : ",") + JSON.stringify(feature));
    first = false;
  };
  await pipeline(createReadStream(vicPath), pick.withParserAsStream({ filter: "features" }), streamArray.asStream(), async function (source) {
    for await (const { value } of source) {
      const feature = vicFeature(value);
      if (!feature) continue;
      put(feature);
      counts.vic += 1;
    }
  });
  const base = join(CACHE, "nsw", "Existing_Bicycle_Network");
  const project = projectorFromPrj(readFileSync(`${base}.prj`, "utf8"));
  for (const feature of nswFeatures(readPolylineShp(readFileSync(`${base}.shp`)), readDbf(readFileSync(`${base}.dbf`)), project)) {
    put(feature);
    counts.nsw += 1;
  }
  out.end("]}");
  await new Promise((resolve) => out.on("finish", resolve));
  if (counts.vic === 0 || counts.nsw === 0) throw new Error(`Bike network came out empty (vic ${counts.vic}, nsw ${counts.nsw})`);

  const tiles = join(OUT, BIKE_PMTILES_NAME);
  const tippecanoe = process.env.TIPPECANOE || "tippecanoe";
  const result = spawnSync(
    tippecanoe,
    ["-o", tiles, "-l", BIKE_LAYER, "--force", "--quiet", `-z${BIKE_ZOOM}`, `-Z${BIKE_ZOOM}`, "--no-simplification-of-shared-nodes", "--no-feature-limit", "--no-tile-size-limit", merged],
    { stdio: "inherit" },
  );
  if (result.status !== 0) throw new Error("tippecanoe failed for the bike network");
  const bytes = readFileSync(tiles);
  const manifest = {
    schema: 1,
    generatedAt: new Date().toISOString(),
    zoom: BIKE_ZOOM,
    counts,
    sources: {
      vic: { url: VIC_BIKE_URL, lastModified: stamps.vic, licence: "Department of Transport and Planning, built from OpenStreetMap (ODbL)" },
      nsw: { url: NSW_BIKE_URL, lastModified: stamps.nsw, licence: "Transport for NSW, CC BY 4.0" },
    },
    pmtilesSha256: createHash("sha256").update(bytes).digest("hex"),
  };
  writeFileSync(join(OUT, BIKE_MANIFEST_NAME), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`[bike] ${counts.vic} Vic and ${counts.nsw} NSW features, ${bytes.length} bytes`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
