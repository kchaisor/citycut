import { terrainMeshHeight } from "./terrainDrape";
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildCityGroup, disposeObject } from "./buildCity";
import { SURFACE } from "./surfaceLayers";
import { planPaths } from "./svgPlan";
import {
  clampHeightOutliers,
  contourInterval,
  contourLevels,
  contourLines,
  decodeTerrarium,
  DRAWN_CONTOUR_INTERVAL_M,
  footprintBase,
  heightFieldFromTiles,
  MAX_GRID_NODES,
  metresPerPixel,
  preferredTerrainZoom,
  sampleTerrain,
  TERRAIN_ELEVATION_MAX_M,
  TERRAIN_ELEVATION_MIN_M,
  TERRAIN_SPIKE_M,
  terrariumHeight,
  terrainNote,
  basePlinthBottomY,
  basePlinthBuffers,
  basePlinthThicknessM,
  terrainBuffers,
  terrainFetchBBox,
  terrainGridSize,
  TERRAIN_TILE_SIZE,
  tilesForBBox,
  webMercatorPixel,
  type DecodedTile,
} from "./terrain";
import { squareBBox } from "./geo";
import { SITE_FRAME_CIRCLE_SEGMENTS } from "./siteFrame";
import type { CityModel, TerrainField } from "../types";

const melbourne = { lon: 144.9631, lat: -37.8136 };

describe("terrarium decoding", () => {
  it("uses the MapLibre terrarium formula, not mapbox terrain-RGB", () => {
    expect(terrariumHeight(128, 0, 0)).toBe(0);
    expect(terrariumHeight(128, 20, 128)).toBeCloseTo(20.5, 5);
    const mapbox = -10000 + (128 * 65536 + 20 * 256 + 128) * 0.1;
    expect(terrariumHeight(128, 20, 128)).not.toBeCloseTo(mapbox, 0);
  });

  it("decodes a packed RGBA tile, ignoring alpha", () => {
    const rgba = Uint8ClampedArray.of(128, 0, 0, 255, 128, 10, 0, 128);
    const heights = decodeTerrarium(rgba, 2, 1);
    expect(heights[0]).toBe(0);
    expect(heights[1]).toBe(10);
  });

  it("turns one noised red byte into a 256 m spike before the filter", () => {
    const rgba = new Uint8ClampedArray(5 * 5 * 4);
    for (let i = 0; i < 25; i++) {
      rgba[i * 4] = 128;
      rgba[i * 4 + 1] = 20;
      rgba[i * 4 + 2] = 0;
      rgba[i * 4 + 3] = 255;
    }
    rgba[(2 * 5 + 2) * 4] = 128 ^ 1;
    const heights = decodeTerrarium(rgba, 5, 5);
    expect(heights[12]).toBeCloseTo(276, 5);
    const counts = clampHeightOutliers(heights, 5, 5);
    expect(counts.spikes).toBe(1);
    expect(counts.clamped).toBe(0);
    for (const height of heights) expect(height).toBeCloseTo(20, 5);
  });
});

describe("elevation outliers", () => {
  it("removes isolated ±256 m and ±512 m needles and keeps a plane", () => {
    const cols = 9;
    const rows = 7;
    const heights = new Float32Array(cols * rows);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) heights[row * cols + col] = col * 4;
    }
    const at = (col: number, row: number) => row * cols + col;
    heights[at(2, 1)] = 8 + 256;
    heights[at(2, 5)] = 8 - 256;
    heights[at(6, 3)] = 24 + 512;
    const counts = clampHeightOutliers(heights, cols, rows);
    expect(counts.spikes).toBe(3);
    expect(heights[at(2, 1)]).toBeCloseTo(8, 5);
    expect(heights[at(2, 5)]).toBeCloseTo(8, 5);
    expect(heights[at(6, 3)]).toBeCloseTo(24, 5);
    for (let col = 0; col < cols; col++) {
      expect(heights[at(col, 0)]).toBeCloseTo(col * 4, 5);
      expect(heights[at(col, 6)]).toBeCloseTo(col * 4, 5);
    }
  });

  it("keeps a modest bump and a real slope, and drops a single vertex past the threshold", () => {
    const gentle = Float32Array.of(10, 10, 10, 10, 10 + 14, 10, 10, 10, 10);
    expect(clampHeightOutliers(gentle, 3, 3)).toEqual({ spikes: 0, clamped: 0 });
    expect(gentle[4]).toBe(24);

    const slope = new Float32Array(5 * 3);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) slope[row * 5 + col] = col * 12;
    }
    expect(clampHeightOutliers(slope, 5, 3)).toEqual({ spikes: 0, clamped: 0 });
    expect(slope[4]).toBe(48);

    const steep = new Float32Array(5 * 3);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) steep[row * 5 + col] = col * 40;
    }
    clampHeightOutliers(steep, 5, 3);
    expect(steep[5 + 2]).toBe(80);

    const needle = Float32Array.of(10, 10, 10, 10, 10 + TERRAIN_SPIKE_M + 1, 10, 10, 10, 10);
    expect(clampHeightOutliers(needle, 3, 3).spikes).toBe(1);
    expect(needle[4]).toBe(10);
  });

  it("floors a smooth hollow at the Victorian minimum without calling it a spike", () => {
    const hollow = new Float32Array(4 * 4).fill(-80);
    const counts = clampHeightOutliers(hollow, 4, 4);
    expect(counts.spikes).toBe(0);
    expect(counts.clamped).toBe(16);
    for (const height of hollow) expect(height).toBe(TERRAIN_ELEVATION_MIN_M);
    const peak = new Float32Array(3 * 3).fill(TERRAIN_ELEVATION_MAX_M + 40);
    expect(clampHeightOutliers(peak, 3, 3).clamped).toBe(9);
    expect(peak[4]).toBe(TERRAIN_ELEVATION_MAX_M);
  });

  it("does not let noised tile pixels into the heightfield or the mesh", () => {
    const zoom = 14;
    const pixel = webMercatorPixel(melbourne.lon, melbourne.lat, zoom);
    const tileHeights = new Float32Array(TERRAIN_TILE_SIZE * TERRAIN_TILE_SIZE).fill(20);
    let planted = 0;
    for (let row = 2; row < TERRAIN_TILE_SIZE - 2; row += 4) {
      for (let col = 2; col < TERRAIN_TILE_SIZE - 2; col += 4) {
        tileHeights[row * TERRAIN_TILE_SIZE + col] = row % 8 === 2 ? 20 + 256 : 20 - 256;
        planted += 1;
      }
    }
    const tile: DecodedTile = {
      x: Math.floor(pixel.x / TERRAIN_TILE_SIZE),
      y: Math.floor(pixel.y / TERRAIN_TILE_SIZE),
      width: TERRAIN_TILE_SIZE,
      height: TERRAIN_TILE_SIZE,
      heights: tileHeights,
    };
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    try {
      const field = heightFieldFromTiles([tile], melbourne, 400, zoom);
      expect(field.max).toBeLessThan(30);
      expect(field.min).toBeGreaterThan(10);
      const buffers = terrainBuffers(field, 400);
      let maxY = -Infinity;
      let minY = Infinity;
      for (let i = 1; i < buffers.positions.length; i += 3) {
        maxY = Math.max(maxY, buffers.positions[i]);
        minY = Math.min(minY, buffers.positions[i]);
      }
      expect(maxY).toBeLessThan(30);
      expect(minY).toBeGreaterThan(10);
      const logged = spy.mock.calls.map((call) => String(call[0])).join(" ");
      expect(logged).toContain(String(planted));
      expect(logged).toContain("neighbourhood median");
    } finally {
      spy.mockRestore();
    }
  });
});

describe("height sampling", () => {
  it("picks zoom 14 at Melbourne for a 5 m target", () => {
    expect(preferredTerrainZoom(melbourne.lat)).toBe(14);
    expect(metresPerPixel(melbourne.lat, 14)).toBeGreaterThan(3.5);
    expect(metresPerPixel(melbourne.lat, 14)).toBeLessThan(4.2);
    const tiles = tilesForBBox(squareBBox(melbourne, 500), 14);
    expect(tiles.length).toBeGreaterThan(0);
    expect(tiles.length).toBeLessThanOrEqual(4);
  });

  it("resamples a constant tile into a flat heightfield", () => {
    const zoom = 14;
    const pixel = webMercatorPixel(melbourne.lon, melbourne.lat, zoom);
    const tile: DecodedTile = {
      x: Math.floor(pixel.x / TERRAIN_TILE_SIZE),
      y: Math.floor(pixel.y / TERRAIN_TILE_SIZE),
      width: TERRAIN_TILE_SIZE,
      height: TERRAIN_TILE_SIZE,
      heights: new Float32Array(TERRAIN_TILE_SIZE * TERRAIN_TILE_SIZE).fill(42),
    };
    const field = heightFieldFromTiles([tile], melbourne, 120, zoom);
    expect(field.min).toBeCloseTo(42, 4);
    expect(field.max).toBeCloseTo(42, 4);
    expect(sampleTerrain(field, 0, 0, 120)).toBeCloseTo(42, 4);
    expect(sampleTerrain(field, -60, 60, 120)).toBeCloseTo(42, 4);
  });

  it("reads an east-west gradient off the tile columns", () => {
    const zoom = 14;
    const pixel = webMercatorPixel(melbourne.lon, melbourne.lat, zoom);
    const heights = new Float32Array(TERRAIN_TILE_SIZE * TERRAIN_TILE_SIZE);
    for (let row = 0; row < TERRAIN_TILE_SIZE; row++) {
      for (let col = 0; col < TERRAIN_TILE_SIZE; col++) heights[row * TERRAIN_TILE_SIZE + col] = col;
    }
    const tile: DecodedTile = {
      x: Math.floor(pixel.x / TERRAIN_TILE_SIZE),
      y: Math.floor(pixel.y / TERRAIN_TILE_SIZE),
      width: TERRAIN_TILE_SIZE,
      height: TERRAIN_TILE_SIZE,
      heights,
    };
    const field = heightFieldFromTiles([tile], melbourne, 80, zoom);
    expect(sampleTerrain(field, 30, 0, 80)).toBeGreaterThan(sampleTerrain(field, -30, 0, 80) + 5);
  });

  it("bilinear-samples the grid and uses the lowest footprint vertex", () => {
    const heights = new Float32Array([0, 10, 20, 0, 10, 20, 0, 10, 20]);
    const field: TerrainField = {
      cols: 3,
      rows: 3,
      heights,
      min: 0,
      max: 20,
      spacingM: 50,
      zoom: 14,
      metresPerPixel: 4,
      source: "Mapterhorn",
    };
    expect(sampleTerrain(field, -50, -50, 100)).toBeCloseTo(0, 5);
    expect(sampleTerrain(field, 50, 50, 100)).toBeCloseTo(20, 5);
    expect(sampleTerrain(field, 0, 0, 100)).toBeCloseTo(10, 5);
    const base = footprintBase(
      field,
      [
        [-10, -10],
        [10, -10],
        [10, 10],
        [-10, 10],
      ],
      100,
    );
    expect(base).toBeCloseTo(sampleTerrain(field, -10, -10, 100), 5);
    expect(base).toBeLessThan(sampleTerrain(field, 10, 10, 100));
  });
});

describe("terrain grid keeps the native posting", () => {
  const sites = [
    { name: "Rozelle", lon: 151.1704, lat: -33.867518 },
    { name: "Southbank", lon: 144.9646, lat: -37.8216 },
  ];
  const sides = [500, 1000, 2000];

  for (const site of sites) {
    for (const sideM of sides) {
      it(`keeps ${site.name} ${sideM / 1000} km at the z14 source posting`, () => {
        const zoom = preferredTerrainZoom(site.lat);
        expect(zoom).toBe(14);
        const source = metresPerPixel(site.lat, zoom);
        const nativeCols = Math.ceil(sideM / source) + 1;
        const grid = terrainGridSize(site.lat, sideM, zoom);
        expect(source).toBeGreaterThan(3.7);
        expect(source).toBeLessThan(4.0);
        expect(Math.abs(grid.cols - nativeCols)).toBeLessThanOrEqual(1);
        expect(grid.rows).toBe(grid.cols);
        expect(grid.spacingM).toBeCloseTo(sideM / (grid.cols - 1), 10);
        expect(grid.spacingM).toBeLessThanOrEqual(source + 0.15);
        expect(grid.spacingM).toBeGreaterThan(3.7);
      });
    }
  }

  it("never caps below the native node count of a 2 km cut", () => {
    for (const site of sites) {
      const source = metresPerPixel(site.lat, preferredTerrainZoom(site.lat));
      expect(MAX_GRID_NODES).toBeGreaterThanOrEqual(Math.ceil(2000 / source) + 1);
    }
  });

  it("coarsens cuts bigger than 2 km at the cap", () => {
    expect(MAX_GRID_NODES).toBeLessThanOrEqual(600);
    const grid = terrainGridSize(sites[1].lat, 5000, 14);
    expect(grid.cols).toBe(MAX_GRID_NODES);
    expect(grid.spacingM).toBeCloseTo(5000 / (MAX_GRID_NODES - 1), 10);
  });

  it("builds a 2 km heightfield from tiles at the native posting", () => {
    const site = sites[1];
    const sideM = 2000;
    const zoom = preferredTerrainZoom(site.lat);
    const decoded: DecodedTile[] = tilesForBBox(terrainFetchBBox(site, sideM, zoom), zoom).map(({ x, y }) => ({
      x,
      y,
      width: TERRAIN_TILE_SIZE,
      height: TERRAIN_TILE_SIZE,
      heights: new Float32Array(TERRAIN_TILE_SIZE * TERRAIN_TILE_SIZE).fill(12),
    }));
    const field = heightFieldFromTiles(decoded, site, sideM, zoom);
    expect(field.cols).toBeGreaterThan(500);
    expect(field.spacingM).toBeLessThanOrEqual(field.metresPerPixel + 0.15);
    expect(field.heights.length).toBe(field.cols * field.rows);
    expect(sampleTerrain(field, 900, -900, sideM)).toBeCloseTo(12, 4);
  });
});

describe("contours", () => {
  it("chooses 1, 2, 5, or 10 m from the relief", () => {
    expect(contourInterval(3)).toBe(1);
    expect(contourInterval(8)).toBe(2);
    expect(contourInterval(24)).toBe(2);
    expect(contourInterval(25)).toBe(5);
    expect(contourInterval(79)).toBe(5);
    expect(contourInterval(80)).toBe(10);
    expect(contourLevels(10.2, 14.8, 2)).toEqual([12, 14]);
  });

  it("draws DEM contours every 1 m even where relief once picked 2, 5 or 10 m", () => {
    expect(DRAWN_CONTOUR_INTERVAL_M).toBe(1);
    const field: TerrainField = {
      cols: 2,
      rows: 2,
      heights: Float32Array.of(0, 28, 0, 28),
      min: 0,
      max: 28,
      spacingM: 100,
      zoom: 14,
      metresPerPixel: 4,
      source: "Mapterhorn",
    };
    expect(contourInterval(28)).toBe(5);
    expect(contourLines(field, 100, DRAWN_CONTOUR_INTERVAL_M)).toHaveLength(27);
    expect(terrainNote(field, true)).toContain("Contours are every 1 m on the site plan.");
  });

  it("draws a level line across a north-south ramp", () => {
    const field: TerrainField = {
      cols: 2,
      rows: 2,
      heights: Float32Array.of(0, 0, 2, 2),
      min: 0,
      max: 2,
      spacingM: 10,
      zoom: 14,
      metresPerPixel: 4,
      source: "Mapterhorn",
    };
    const lines = contourLines(field, 10, 1);
    expect(lines).toHaveLength(1);
    for (const [, north] of lines[0]) expect(north).toBeCloseTo(0, 4);
    const eastings = lines[0].map((point) => point[0]);
    expect(Math.min(...eastings)).toBeCloseTo(-5, 4);
    expect(Math.max(...eastings)).toBeCloseTo(5, 4);
  });

  it("closes a loop around a peak", () => {
    const field: TerrainField = {
      cols: 3,
      rows: 3,
      heights: Float32Array.of(1, 1, 1, 1, 8, 1, 1, 1, 1),
      min: 1,
      max: 8,
      spacingM: 10,
      zoom: 14,
      metresPerPixel: 4,
      source: "Mapterhorn",
    };
    const lines = contourLines(field, 20, 2);
    expect(lines.length).toBeGreaterThan(0);
    const loop = lines.find((line) => {
      const a = line[0];
      const b = line[line.length - 1];
      return Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.2;
    });
    expect(loop).toBeTruthy();
  });
});

function slopedModel(): CityModel {
  const heights = new Float32Array([0, 10, 20, 0, 10, 20, 0, 10, 20]);
  return {
    placeLabel: "Slope",
    center: melbourne,
    sideM: 100,
    layers: { buildings: true, roads: true, waterGreen: true, trees: true },
    buildings: [
      {
        id: 1,
        ring: [
          [-10, -10],
          [10, -10],
          [10, 10],
          [-10, 10],
          [-10, -10],
        ],
        holes: [],
        height: 12,
        use: "unclassified",
        source: "none",
      },
    ],
    roads: [{ id: 2, line: [[-40, 0], [40, 0]], width: 6, kind: "road" }],
    areas: [
      {
        id: 3,
        ring: [
          [-40, -40],
          [-15, -40],
          [-15, -15],
          [-40, -15],
          [-40, -40],
        ],
        holes: [],
        kind: "green",
      },
    ],
    trees: [
      {
        id: 4,
        at: [10, 0],
        height_m: 14,
        crown_diameter_m: 6,
        trunk_diameter_m: 0.3,
        sizeSource: "osm",
      },
    ],
    roadKm: 0.08,
    buildingCapHit: false,
    sourceNote: "test",
    contours: true,
    terrain: {
      cols: 3,
      rows: 3,
      heights,
      min: 0,
      max: 20,
      spacingM: 50,
      zoom: 14,
      metresPerPixel: 4,
      source: "Mapterhorn",
    },
  };
}

describe("terrain in the model", () => {
  it("replaces the flat slab and seats buildings, trees, and roads on the DEM", () => {
    const model = slopedModel();
    const field = model.terrain!;
    const base = footprintBase(field, model.buildings[0].ring, model.sideM);
    const group = buildCityGroup(model);
    try {
      expect(group.getObjectByName("Ground")).toBeUndefined();
      const terrain = group.getObjectByName("Terrain") as THREE.Mesh;
      expect(terrain).toBeTruthy();
      const position = terrain.geometry.getAttribute("position");
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < position.count; i++) {
        minY = Math.min(minY, position.getY(i));
        maxY = Math.max(maxY, position.getY(i));
      }
      expect(maxY).toBeCloseTo(20, 4);
      expect(minY).toBeCloseTo(0, 4);
      expect(position.count % 3).toBe(0);
      expect(position.count).toBeGreaterThanOrEqual(2 * 3 * (field.cols - 1) * (field.rows - 1));

      let buildings: THREE.Mesh | undefined;
      group.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh && mesh.name.startsWith("Buildings")) buildings = mesh;
      });
      expect(buildings).toBeTruthy();
      const buildingMesh = buildings as THREE.Mesh;
      buildingMesh.updateWorldMatrix(true, true);
      const buildingPosition = buildingMesh.geometry.getAttribute("position");
      let buildingMin = Infinity;
      let buildingMax = -Infinity;
      for (let i = 0; i < buildingPosition.count; i++) {
        const y = buildingPosition.getY(i);
        buildingMin = Math.min(buildingMin, y);
        buildingMax = Math.max(buildingMax, y);
      }
      expect(buildingMin).toBeCloseTo(base + SURFACE.building.lift, 4);
      expect(buildingMax).toBeCloseTo(base + 12 + SURFACE.building.lift, 4);

      const treeGroup = group.getObjectByName("Trees");
      expect(treeGroup).toBeTruthy();
      treeGroup!.updateWorldMatrix(true, true);
      let treeBaseY = Infinity;
      treeGroup!.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.computeBoundingBox();
        const box = mesh.geometry.boundingBox;
        if (!box) return;
        treeBaseY = Math.min(treeBaseY, box.min.y);
      });
      expect(treeBaseY).toBeCloseTo(sampleTerrain(field, 10, 0, 100), 4);

      const roads = group.getObjectByName("Roads") as THREE.Mesh;
      const roadPosition = roads.geometry.getAttribute("position");
      let sawLow = false;
      let sawHigh = false;
      let minNormalY = Infinity;
      for (let i = 0; i + 2 < roadPosition.count; i += 3) {
        for (const vertex of [i, i + 1, i + 2]) {
          const y = roadPosition.getY(vertex);
          if (y < base + 1) sawLow = true;
          if (y > sampleTerrain(field, 40, 0, 100)) sawHigh = true;
        }
        const e1z = roadPosition.getZ(i + 1) - roadPosition.getZ(i);
        const e1x = roadPosition.getX(i + 1) - roadPosition.getX(i);
        const e2z = roadPosition.getZ(i + 2) - roadPosition.getZ(i);
        const e2x = roadPosition.getX(i + 2) - roadPosition.getX(i);
        minNormalY = Math.min(minNormalY, e1z * e2x - e1x * e2z);
      }
      expect(sawLow).toBe(true);
      expect(sawHigh).toBe(true);
      expect(minNormalY).toBeGreaterThan(0);
    } finally {
      disposeObject(group);
    }
  });

  it("keeps a single flat ground surface when terrain is absent", () => {
    const model = slopedModel();
    model.terrain = null;
    model.contours = true;
    const group = buildCityGroup(model);
    try {
      const ground = group.getObjectByName("Ground") as THREE.Mesh;
      expect(ground).toBeTruthy();
      expect(group.getObjectByName("Terrain")).toBeUndefined();
      expect(ground.position.y).toBe(0);
      const groundPosition = ground.geometry.getAttribute("position");
      expect(groundPosition.count).toBe(4);
      for (let i = 0; i < groundPosition.count; i++) expect(groundPosition.getY(i)).toBeCloseTo(0, 5);
      expect(planPaths(model).contours).toHaveLength(0);
    } finally {
      disposeObject(group);
    }
  });

  it("adds contour lines only when requested", () => {
    const model = slopedModel();
    expect(planPaths(model).contours.length).toBeGreaterThan(0);
    expect(planPaths({ ...model, contours: false }).contours).toHaveLength(0);
  });

  it("points the heightfield normal upward", () => {
    const field: TerrainField = {
      cols: 2,
      rows: 2,
      heights: Float32Array.of(5, 5, 5, 5),
      min: 5,
      max: 5,
      spacingM: 10,
      zoom: 12,
      metresPerPixel: 15,
      source: "Mapterhorn",
    };
    const buffers = terrainBuffers(field, 10);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(buffers.positions, 3));
    geometry.setIndex(new THREE.BufferAttribute(buffers.indices, 1));
    geometry.computeVertexNormals();
    const normal = geometry.getAttribute("normal");
    expect(normal.getY(0)).toBeGreaterThan(0.9);
    expect(buffers.positions.length / 3).toBe(field.cols * field.rows);
    expect(buffers.indices.length).toBe((field.cols - 1) * (field.rows - 1) * 6);
    for (let i = 0; i < buffers.positions.length; i += 3) {
      expect(buffers.positions[i + 1]).toBeGreaterThanOrEqual(field.min - 1e-4);
      expect(buffers.positions[i + 1]).toBeLessThanOrEqual(field.max + 1e-4);
    }
  });

  it("clips circle terrain triangles to the frame circle instead of whole grid cells", () => {
    const field: TerrainField = {
      cols: 5,
      rows: 5,
      heights: Float32Array.from({ length: 25 }, (_, i) => i),
      min: 0,
      max: 24,
      spacingM: 10,
      zoom: 12,
      metresPerPixel: 15,
      source: "Mapterhorn",
    };
    const sideM = 40;
    const half = sideM / 2;
    const circle = terrainBuffers(field, sideM, "circle");
    expect(circle.indices.length).toBeGreaterThan(0);
    let rim = 0;
    let outside = 0;
    for (let i = 0; i < circle.positions.length; i += 3) {
      const east = circle.positions[i]!;
      const north = -circle.positions[i + 2]!;
      const r = Math.hypot(east, north);
      if (r > half + 0.2) outside += 1;
      if (r > half - 2 && r <= half + 0.15) rim += 1;
    }
    expect(outside).toBe(0);
    expect(rim).toBeGreaterThan(6);
  });

  it("covers the whole frame circle on a fine grid without gaps or overlap", () => {
    const cols = 161;
    const sideM = 2000;
    const field: TerrainField = {
      cols,
      rows: cols,
      heights: new Float32Array(cols * cols).fill(5),
      min: 5,
      max: 5,
      spacingM: sideM / (cols - 1),
      zoom: 14,
      metresPerPixel: 3.8,
      source: "Mapterhorn",
    };
    const circle = terrainBuffers(field, sideM, "circle");
    let area = 0;
    for (let i = 0; i < circle.indices.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => circle.indices[i + k]! * 3);
      const ax = circle.positions[a]!;
      const az = circle.positions[a + 2]!;
      area += Math.abs(
        (circle.positions[b]! - ax) * (circle.positions[c + 2]! - az) -
          (circle.positions[c]! - ax) * (circle.positions[b + 2]! - az),
      ) / 2;
    }
    const half = sideM / 2;
    const polygonArea = (SITE_FRAME_CIRCLE_SEGMENTS / 2) * half * half * Math.sin((2 * Math.PI) / SITE_FRAME_CIRCLE_SEGMENTS);
    expect(Math.abs(area - polygonArea) / polygonArea).toBeLessThan(0.001);
  });

  it("builds a watertight 3D BasePlinth matching terrainMeshHeight along the perimeter down to basePlinthBottomY", () => {
    const model = slopedModel();
    const field = model.terrain!;
    const group = buildCityGroup(model);
    try {
      const plinth = group.getObjectByName("BasePlinth") as THREE.Mesh;
      expect(plinth).toBeTruthy();
      expect(plinth.userData.skipRhinoExport).toBe(true);
      expect(plinth.userData.noScenePick).toBe(true);
      const expectedThickness = basePlinthThicknessM(model.sideM);
      const expectedBottomY = basePlinthBottomY(model.sideM, field);
      expect(expectedThickness).toBeGreaterThanOrEqual(12);
      expect(plinth.userData.plinthBottomY).toBeCloseTo(expectedBottomY, 5);

      const pos = plinth.geometry.getAttribute("position");
      const norm = plinth.geometry.getAttribute("normal");
      let minY = Infinity;
      let maxY = -Infinity;
      let topRimCount = 0;
      let bottomCapCount = 0;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        if (Math.abs(y - expectedBottomY) < 1e-4) {
          if (norm.getY(i) < -0.9) bottomCapCount += 1;
        } else {
          const expectedTopY = terrainMeshHeight(field, model.sideM, x, -z);
          expect(y).toBeCloseTo(expectedTopY, 4);
          topRimCount += 1;
        }
      }
      expect(minY).toBeCloseTo(expectedBottomY, 4);
      expect(maxY).toBeCloseTo(field.max, 4);
      expect(topRimCount).toBeGreaterThan(8);
      expect(bottomCapCount).toBe(6);
      expect((plinth.userData.plinthEdgePositions as Float32Array).length).toBeGreaterThan(24);
    } finally {
      disposeObject(group);
    }
  });

  it("draws no terrain, ground or BasePlinth when the cut is groundless", () => {
    for (const model of [slopedModel(), { ...slopedModel(), terrain: null }]) {
      const group = buildCityGroup({ ...model, groundless: true });
      for (const name of ["Terrain", "Ground", "BasePlinth"]) expect(group.getObjectByName(name)).toBeUndefined();
      disposeObject(group);
    }
  });

  it("builds a solid 3D BasePlinth for flat ground and circle cuts", () => {
    const flatModel = { ...slopedModel(), terrain: null, sideM: 1000 };
    const flatGroup = buildCityGroup(flatModel);
    const circleGroup = buildCityGroup({ ...slopedModel(), frameShape: "circle" });
    try {
      const flatPlinth = flatGroup.getObjectByName("BasePlinth") as THREE.Mesh;
      expect(flatPlinth).toBeTruthy();
      flatPlinth.geometry.computeBoundingBox();
      expect(flatPlinth.geometry.boundingBox!.max.y).toBeCloseTo(0, 4);
      expect(flatPlinth.geometry.boundingBox!.min.y).toBeCloseTo(-22, 4);

      const circlePlinth = circleGroup.getObjectByName("BasePlinth") as THREE.Mesh;
      expect(circlePlinth).toBeTruthy();
      circlePlinth.geometry.computeBoundingBox();
      expect(circlePlinth.geometry.boundingBox!.min.y).toBeCloseTo(
        basePlinthBottomY(slopedModel().sideM, slopedModel().terrain),
        4,
      );
      expect(circlePlinth.geometry.boundingBox!.max.y).toBeGreaterThan(0);
      const circleBuf = basePlinthBuffers(slopedModel().sideM, slopedModel().terrain, "circle");
      expect(circleBuf.positions.length).toBeGreaterThan(300);
    } finally {
      disposeObject(flatGroup);
      disposeObject(circleGroup);
    }
  });
});
