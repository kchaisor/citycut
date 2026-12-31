import { describe, expect, it } from "vitest";
import { nswBikeType, nswFeatures, readDbf, vicBikeType, vicFeature } from "./bike-network-lib.mjs";

function dbf(fields, rows) {
  const headerLength = 32 + fields.length * 32 + 1;
  const recordLength = 1 + fields.reduce((sum, f) => sum + f.length, 0);
  const buffer = Buffer.alloc(headerLength + rows.length * recordLength, 0x20);
  buffer.fill(0, 0, headerLength);
  buffer.writeUInt32LE(rows.length, 4);
  buffer.writeUInt16LE(headerLength, 8);
  buffer.writeUInt16LE(recordLength, 10);
  fields.forEach((f, i) => {
    buffer.write(f.name, 32 + i * 32, "latin1");
    buffer[32 + i * 32 + 11] = 0x43;
    buffer[32 + i * 32 + 16] = f.length;
  });
  buffer[headerLength - 1] = 0x0d;
  rows.forEach((row, r) => {
    let offset = headerLength + r * recordLength + 1;
    for (const f of fields) {
      buffer.write(String(row[f.name] ?? "").padEnd(f.length), offset, "latin1");
      offset += f.length;
    }
  });
  return buffer;
}

describe("bike network build", () => {
  it("maps both states' types onto four kinds", () => {
    expect(vicBikeType("Shared use path (off-road)")).toBe("path");
    expect(vicBikeType("Protected bike lane (on-road)")).toBe("protected");
    expect(vicBikeType("Basic painted lane")).toBe("painted");
    expect(vicBikeType("Shared street (sharrows)")).toBe("shared");
    expect(vicBikeType("Something else")).toBe(null);
    expect(nswBikeType("Shared Use Path")).toBe("path");
    expect(nswBikeType("Separated Path")).toBe("protected");
    expect(nswBikeType("Bicycle Lane")).toBe("painted");
    expect(nswBikeType("Quietway")).toBe("shared");
    expect(nswBikeType("Vehicle (motor) Only")).toBe(null);
  });

  it("reads a dBase table", () => {
    const rows = readDbf(dbf([{ name: "facility", length: 20 }, { name: "infra", length: 10 }], [{ facility: "Bicycle Lane", infra: "Road" }]));
    expect(rows).toEqual([{ facility: "Bicycle Lane", infra: "Road" }]);
  });

  it("keeps NSW paths and lanes but not crossings", () => {
    const shapes = [[[[0, 0], [1, 1]]], [[[2, 2], [3, 3]]]];
    const rows = [
      { facility: "Bicycle Lane", infra: "Road", name: "King St" },
      { facility: "Shared Use Path", infra: "Unsignalised crossing", name: "" },
    ];
    const out = nswFeatures(shapes, rows, (p) => p);
    expect(out).toHaveLength(1);
    expect(out[0].properties).toEqual({ type: "painted", name: "King St", source: "nsw" });
  });

  it("turns a Victorian feature into a typed line", () => {
    const feature = vicFeature({
      properties: { InfraType: "Basic painted lane", Name: "Swanston Street" },
      geometry: { type: "LineString", coordinates: [[144.96, -37.81], [144.961, -37.811]] },
    });
    expect(feature.properties).toEqual({ type: "painted", name: "Swanston Street", source: "vic" });
    expect(feature.geometry.type).toBe("MultiLineString");
  });
});
