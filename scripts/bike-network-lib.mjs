import proj4 from "proj4";

export const BIKE_PMTILES_NAME = "bike-network.pmtiles";
export const BIKE_MANIFEST_NAME = "bike-network-manifest.json";
export const BIKE_LAYER = "bike";
export const BIKE_ZOOM = 14;

export const VIC_BIKE_URL =
  "https://opendata.transport.vic.gov.au/dataset/6cb739f0-ccf1-47a2-b215-192daf1e501a/resource/93e3301d-c559-44df-9435-01dfcad10794/download/bicycle_infrastructure_network.geojson";
export const NSW_BIKE_URL =
  "https://opendata.transport.nsw.gov.au/data/dataset/14f72d42-b09d-4b8b-900a-9e4887991f38/resource/5290a9bd-0dc8-4cfc-b7db-354c5434a7eb/download/existing_bicycle_network.zip";

const VIC_TYPES = {
  "Shared use path (off-road)": "path",
  "Separated path (off-road)": "path",
  "Protected bike lane (on-road)": "protected",
  "Buffered painted lane": "painted",
  "Basic painted lane": "painted",
  "Shared bike/parking lane": "painted",
  "Shared street (sharrows)": "shared",
  "Intermittent/informal (on-road)": "shared",
};

const NSW_TYPES = {
  "Shared Use Path": "path",
  "Bicycle Path": "path",
  "Separated Path": "protected",
  "Bicycle Lane": "painted",
  "Parking Lane": "painted",
  "Contra-flow Permitted": "painted",
  "Quietway": "shared",
  "Mixed Traffic": "shared",
  "Shared Zone": "shared",
};

export function vicBikeType(infraType) {
  return VIC_TYPES[infraType] ?? null;
}

export function nswBikeType(facility) {
  return NSW_TYPES[facility] ?? null;
}

export function readDbf(buffer) {
  const count = buffer.readUInt32LE(4);
  const headerLength = buffer.readUInt16LE(8);
  const recordLength = buffer.readUInt16LE(10);
  const fields = [];
  for (let at = 32; buffer[at] !== 0x0d; at += 32) {
    const name = buffer.toString("latin1", at, at + 11).replace(/\0.*$/, "");
    fields.push({ name, length: buffer[at + 16] });
  }
  const rows = [];
  for (let i = 0; i < count; i++) {
    const start = headerLength + i * recordLength;
    let offset = start + 1;
    const row = {};
    for (const field of fields) {
      row[field.name] = buffer.toString("latin1", offset, offset + field.length).trim();
      offset += field.length;
    }
    rows.push(row);
  }
  return rows;
}

export function readPolylineShp(buffer) {
  const shapes = [];
  let at = 100;
  while (at + 8 <= buffer.length) {
    const contentBytes = buffer.readInt32BE(at + 4) * 2;
    const body = at + 8;
    const type = buffer.readInt32LE(body);
    if (type === 0) {
      shapes.push([]);
    } else {
      const numParts = buffer.readInt32LE(body + 36);
      const numPoints = buffer.readInt32LE(body + 40);
      const partsAt = body + 44;
      const pointsAt = partsAt + numParts * 4;
      const parts = [];
      for (let p = 0; p < numParts; p++) {
        const from = buffer.readInt32LE(partsAt + p * 4);
        const to = p + 1 < numParts ? buffer.readInt32LE(partsAt + (p + 1) * 4) : numPoints;
        const line = [];
        for (let k = from; k < to; k++) {
          line.push([buffer.readDoubleLE(pointsAt + k * 16), buffer.readDoubleLE(pointsAt + k * 16 + 8)]);
        }
        parts.push(line);
      }
      shapes.push(parts);
    }
    at = body + contentBytes;
  }
  return shapes;
}

export function projectorFromPrj(prjText) {
  const converter = proj4(prjText, "EPSG:4326");
  return ([x, y]) => converter.forward([x, y]);
}

const round = (n) => Math.round(n * 1e6) / 1e6;

export function bikeFeature(type, name, lines, source) {
  return {
    type: "Feature",
    properties: { type, name: name || "", source },
    geometry: { type: "MultiLineString", coordinates: lines.map((line) => line.map(([x, y]) => [round(x), round(y)])) },
  };
}

export function nswFeatures(shapes, rows, project) {
  const out = [];
  shapes.forEach((parts, i) => {
    const row = rows[i] ?? {};
    if (row.infra !== "Path" && row.infra !== "Road" && row.infra !== "Bridge/Boardwalk" && row.infra !== "Continuous path") return;
    const type = nswBikeType(row.facility);
    if (!type || parts.length === 0) return;
    out.push(bikeFeature(type, row.name, parts.map((line) => line.map(project)), "nsw"));
  });
  return out;
}

export function vicFeature(feature) {
  const type = vicBikeType(feature.properties?.InfraType);
  const geometry = feature.geometry;
  if (!type || !geometry) return null;
  const lines = geometry.type === "LineString" ? [geometry.coordinates] : geometry.type === "MultiLineString" ? geometry.coordinates : [];
  if (lines.length === 0) return null;
  return bikeFeature(type, feature.properties?.Name, lines, "vic");
}
