import { describe, expect, it } from "vitest";
import { projectLocal } from "./crs";
import { colourRgb } from "./colours";
import { WIND_STREAKS_LAYER, cityModelTo3dm, loadRhino, rhinoLayerColourKeys, windStreakStillArrows } from "./rhinoExport";
import { STREAM_VERTS_PER_ARROW, layoutStreamFans, streamPlaneY, streamSite } from "./windDiagramStreams";
import { PREVAILING_STREAM_TOKENS, type PrevailingStream } from "./windPrevailingStreams";
import { SECTOR_LABELS } from "./windRose";
import { SURFACE } from "./surfaceLayers";
import { footprintBase } from "./terrain";
import { treesVisibleIn3d } from "./view3dDisplay";
import type { CityModel, Pt, TerrainField } from "../types";

const origin = { lon: 144.9631, lat: -37.8136 };

function square(center: Pt, size: number): Pt[] {
  const h = size / 2;
  return [
    [center[0] - h, center[1] - h],
    [center[0] + h, center[1] - h],
    [center[0] + h, center[1] + h],
    [center[0] - h, center[1] + h],
    [center[0] - h, center[1] - h],
  ];
}

const model: CityModel = {
  placeLabel: "Test",
  center: origin,
  sideM: 200,
  layers: { buildings: true, roads: true, waterGreen: true, trees: false },
  buildings: [{ id: 1, ring: square([0, 0], 40), holes: [], height: 12, use: "unclassified", source: "none" }],
  roads: [{ id: 2, line: [[-80, 10], [80, 10]], width: 6, kind: "road" }],
  areas: [{ id: 3, ring: square([-40, -40], 30), holes: [], kind: "green" }],
  trees: [],
  roadKm: 0.16,
  buildingCapHit: false,
  sourceNote: "test",
};

type ReadMesh = {
  objectType: number;
  vertices: () => { count: number; point3dAt: (index: number) => number[] };
  faces: () => { count: number };
};

type ReadCurve = {
  objectType: number;
  pointCount: number;
  point: (index: number) => number[];
  isClosed: boolean;
};

function latin1(bytes: Uint8Array): string {
  return new TextDecoder("latin1").decode(bytes);
}

describe("rhino export", () => {
  it("writes a Z-up .3dm in MGA zone 55 metres", async () => {
    const bytes = await cityModelTo3dm({
      ...model,
      buildings: [
        ...model.buildings,
        { id: 8, ring: square([60, 0], 16), holes: [], height: 10, use: "civic", source: "zone" },
      ],
    }, { buildingsAsMesh: true });
    const header = latin1(bytes);
    expect(header.startsWith("3D Geometry File Format")).toBe(true);
    expect(header).toContain("EPSG:7855");
    expect(header).toContain("datum shift");

    const rhino = await loadRhino();
    const doc = rhino.File3dm.fromByteArray(bytes);
    try {
      expect(doc.settings().modelUnitSystem).toBe(rhino.UnitSystem.Meters);
      const anchor = doc.settings().earthAnchorPoint;
      const [easting, northing] = projectLocal([0, 0], origin, 55);
      expect(anchor.earthBasepointLatitude).toBeCloseTo(origin.lat, 5);
      expect(anchor.earthBasepointLongitude).toBeCloseTo(origin.lon, 5);
      expect(anchor.modelBasePoint[0]).toBeCloseTo(easting, 2);
      expect(anchor.modelBasePoint[1]).toBeCloseTo(northing, 2);
      expect(anchor.modelBasePoint[2]).toBeCloseTo(0, 5);
      expect(anchor.modelEast[0]).toBeCloseTo(1);
      expect(anchor.modelNorth[1]).toBeCloseTo(1);
      expect(doc.objects().count).toBeGreaterThanOrEqual(4);

      const names: string[] = [];
      const points: number[][] = [];
      for (let i = 0; i < doc.objects().count; i++) {
        const object = doc.objects().get(i);
        names.push(object.attributes().name);
        const geometry = object.geometry() as unknown as ReadMesh;
        if (geometry.objectType !== rhino.ObjectType.Mesh) continue;
        expect(geometry.faces().count).toBeGreaterThan(0);
        for (let v = 0; v < geometry.vertices().count; v++) {
          points.push(geometry.vertices().point3dAt(v));
        }
      }
      expect(names).toEqual(expect.arrayContaining(["Buildings::Unclassified", "Roads", "Green", "Ground"]));
      const paths: string[] = [];
      for (let i = 0; i < doc.layers().count; i++) paths.push(doc.layers().get(i).fullPath);
      expect(paths).toContain("Buildings::Unclassified");
      let use = "";
      let typologySource = "";
      for (let i = 0; i < doc.objects().count; i++) {
        const attributes = doc.objects().get(i).attributes();
        if (attributes.name !== "Buildings::Unclassified") continue;
        use = attributes.getUserString("use");
        typologySource = attributes.getUserString("typology_source");
      }
      expect(use).toBe("unclassified");
      expect(typologySource).toBe("none");
      let civicSource = "";
      for (let i = 0; i < doc.objects().count; i++) {
        const attributes = doc.objects().get(i).attributes();
        if (attributes.name !== "Buildings::Civic") continue;
        civicSource = attributes.getUserString("typology_source");
      }
      expect(civicSource).toBe("zone");

      const top = projectLocal([20, 20], origin, 55);
      const south = projectLocal([20, -20], origin, 55);
      const hasTop = points.some(
        (point) => Math.hypot(point[0] - top[0], point[1] - top[1]) < 0.05 && Math.abs(point[2] - 12) < 0.05,
      );
      const hasSouth = points.some(
        (point) =>
          Math.hypot(point[0] - south[0], point[1] - south[1]) < 0.05 && Math.abs(point[2] - 12) < 0.05,
      );
      expect(hasTop).toBe(true);
      expect(hasSouth).toBe(true);
      expect(top[1]).toBeGreaterThan(south[1]);
    } finally {
      doc.destroy();
    }
  });

  it("includes a tree mesh with its tip at the tree height", async () => {
    const bytes = await cityModelTo3dm({
      ...model,
      layers: { ...model.layers, trees: true },
      trees: [{ id: 9, at: [20, 30], height_m: 14, crown_diameter_m: 8, trunk_diameter_m: 0.3, sizeSource: "osm" }],
    });
    const rhino = await loadRhino();
    const doc = rhino.File3dm.fromByteArray(bytes);
    try {
      const names: string[] = [];
      const points: number[][] = [];
      for (let i = 0; i < doc.objects().count; i++) {
        const object = doc.objects().get(i);
        names.push(object.attributes().name);
        const geometry = object.geometry() as unknown as ReadMesh;
        if (geometry.objectType !== rhino.ObjectType.Mesh) continue;
        for (let v = 0; v < geometry.vertices().count; v++) {
          points.push(geometry.vertices().point3dAt(v));
        }
      }
      expect(names).toContain("Trees");
      const tip = projectLocal([20, 30], origin, 55);
      const hasTip = points.some(
        (point) =>
          Math.hypot(point[0] - tip[0], point[1] - tip[1]) < 0.05 && Math.abs(point[2] - 14) < 0.05,
      );
      const hasCrown = points.some((point) => {
        const radial = Math.hypot(point[0] - tip[0], point[1] - tip[1]);
        return radial > 3.2 && radial < 4.3 && point[2] > 8 && point[2] < 12.5;
      });
      expect(hasTip).toBe(true);
      expect(hasCrown).toBe(true);
    } finally {
      doc.destroy();
    }
  });

  it("puts the terrain mesh on a Terrain layer in DEM metres", async () => {
    const heights = Float32Array.of(15, 18, 21, 24);
    const terrain: TerrainField = {
      cols: 2,
      rows: 2,
      heights,
      min: 15,
      max: 24,
      spacingM: 200,
      zoom: 14,
      metresPerPixel: 4,
      source: "Mapterhorn",
    };
    const sloped: CityModel = {
      ...model,
      terrain,
      contours: false,
    };
    const bytes = await cityModelTo3dm(sloped);
    const rhino = await loadRhino();
    const doc = rhino.File3dm.fromByteArray(bytes);
    try {
      const names: string[] = [];
      let terrainMin = Infinity;
      let terrainMax = -Infinity;
      let terrainVertices = 0;
      const base = footprintBase(terrain, model.buildings[0].ring, model.sideM);
      let buildingMin = Infinity;
      for (let i = 0; i < doc.objects().count; i++) {
        const object = doc.objects().get(i);
        const name = object.attributes().name;
        names.push(name);
        const geometry = object.geometry() as unknown as ReadMesh;
        if (name.startsWith("Buildings")) {
          const box = (geometry as unknown as { getBoundingBox(): { min: number[] } }).getBoundingBox();
          buildingMin = Math.min(buildingMin, box.min[2]);
        }
        if (geometry.objectType !== rhino.ObjectType.Mesh) continue;
        for (let v = 0; v < geometry.vertices().count; v++) {
          const point = geometry.vertices().point3dAt(v);
          if (name === "Ground::Remaining") {
            terrainVertices += 1;
            terrainMin = Math.min(terrainMin, point[2]);
            terrainMax = Math.max(terrainMax, point[2]);
          }
        }
      }
      expect(names).toContain("Ground::Remaining");
      expect(names).toContain("Ground::Roads");
      expect(names).not.toContain("Ground");
      expect(terrainVertices % 3).toBe(0);
      expect(terrainVertices).toBeGreaterThan(0);
      expect(terrainMax).toBeCloseTo(24, 2);
      expect(terrainMin).toBeCloseTo(15, 2);
      expect(buildingMin).toBeCloseTo(base + SURFACE.building.lift, 2);
      const layers: string[] = [];
      for (let i = 0; i < doc.layers().count; i++) layers.push(doc.layers().get(i).name);
      expect(layers).toContain("Remaining");
      expect(layers).toContain("Ground");
    } finally {
      doc.destroy();
    }
  });

  it("writes unioned figure-ground curves on a FigureGround layer", async () => {
    const bytes = await cityModelTo3dm({
      ...model,
      buildings: [
        { id: 1, ring: square([0, 0], 20), holes: [], height: 12, use: "unclassified", source: "none" },
        { id: 8, ring: square([10, 0], 20), holes: [], height: 9, use: "residential", source: "osm_tag" },
      ],
    });
    const rhino = await loadRhino();
    const doc = rhino.File3dm.fromByteArray(bytes);
    try {
      const layers: string[] = [];
      for (let i = 0; i < doc.layers().count; i++) layers.push(doc.layers().get(i).name);
      expect(layers).toContain("FigureGround");
      const curves: number[][][] = [];
      for (let i = 0; i < doc.objects().count; i++) {
        const object = doc.objects().get(i);
        if (object.attributes().name !== "FigureGround") continue;
        const curve = object.geometry() as unknown as ReadCurve;
        expect(curve.objectType).toBe(rhino.ObjectType.Curve);
        expect(curve.isClosed).toBe(true);
        const points: number[][] = [];
        for (let p = 0; p < curve.pointCount; p++) points.push(curve.point(p));
        expect(points.length).toBeGreaterThanOrEqual(4);
        for (const point of points) expect(point[2]).toBeCloseTo(0, 5);
        curves.push(points);
      }
      expect(curves).toHaveLength(1);
      const west = projectLocal([-10, -10], origin, 55);
      const east = projectLocal([20, 10], origin, 55);
      const hasWest = curves[0].some((point) => Math.hypot(point[0] - west[0], point[1] - west[1]) < 0.05);
      const hasEast = curves[0].some((point) => Math.hypot(point[0] - east[0], point[1] - east[1]) < 0.05);
      expect(hasWest).toBe(true);
      expect(hasEast).toBe(true);
    } finally {
      doc.destroy();
    }
  });

  it("keeps a courtyard ring and sits figure-ground on the terrain datum", async () => {
    const bytes = await cityModelTo3dm({
      ...model,
      terrain: {
        cols: 2,
        rows: 2,
        heights: Float32Array.of(15, 18, 21, 24),
        min: 15,
        max: 24,
        spacingM: 200,
        zoom: 14,
        metresPerPixel: 4,
        source: "Mapterhorn",
      },
      buildings: [
        {
          id: 1,
          ring: square([0, 0], 40),
          holes: [square([0, 0], 8)],
          height: 12,
          use: "unclassified",
          source: "none",
        },
      ],
    });
    const rhino = await loadRhino();
    const doc = rhino.File3dm.fromByteArray(bytes);
    try {
      const curves: number[][][] = [];
      for (let i = 0; i < doc.objects().count; i++) {
        const object = doc.objects().get(i);
        if (object.attributes().name !== "FigureGround") continue;
        const curve = object.geometry() as unknown as ReadCurve;
        const points: number[][] = [];
        for (let p = 0; p < curve.pointCount; p++) points.push(curve.point(p));
        for (const point of points) expect(point[2]).toBeCloseTo(15, 5);
        curves.push(points);
      }
      expect(curves).toHaveLength(2);
      const span = (points: number[][]) => {
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const point of points) {
          minX = Math.min(minX, point[0]);
          maxX = Math.max(maxX, point[0]);
          minY = Math.min(minY, point[1]);
          maxY = Math.max(maxY, point[1]);
        }
        return Math.max(maxX - minX, maxY - minY);
      };
      const spans = curves.map(span).sort((a, b) => a - b);
      expect(spans[0]).toBeGreaterThan(6);
      expect(spans[0]).toBeLessThan(12);
      expect(spans[1]).toBeGreaterThan(35);
    } finally {
      doc.destroy();
    }
  });

  it("writes Vicmap contours as polylines on a Contours layer at their elevation", async () => {
    const bytes = await cityModelTo3dm({
      ...model,
      contours: true,
      contourLayer: {
        source: "vicmap-metro",
        label: "Vicmap Elevation 1 m",
        interval: 1,
        lines: [{ points: [[-40, 0], [40, 0]], z: 28 }],
        attribution: null,
        datasetUrl: null,
        featureCount: 1,
        fetchMs: 0,
      },
    });
    const rhino = await loadRhino();
    const doc = rhino.File3dm.fromByteArray(bytes);
    try {
      const layers: string[] = [];
      for (let i = 0; i < doc.layers().count; i++) layers.push(doc.layers().get(i).name);
      expect(layers).toContain("Contours");
      const curves: number[][][] = [];
      for (let i = 0; i < doc.objects().count; i++) {
        const object = doc.objects().get(i);
        if (object.attributes().name !== "Contour") continue;
        expect(object.attributes().getUserString("altitude")).toBe("28");
        const curve = object.geometry() as unknown as ReadCurve;
        const points: number[][] = [];
        for (let p = 0; p < curve.pointCount; p++) points.push(curve.point(p));
        curves.push(points);
      }
      expect(curves).toHaveLength(1);
      for (const point of curves[0]) expect(point[2]).toBeCloseTo(28, 5);
      const west = projectLocal([-40, 0], origin, 55);
      const east = projectLocal([40, 0], origin, 55);
      expect(curves[0][0][0]).toBeCloseTo(west[0], 2);
      expect(curves[0][curves[0].length - 1][0]).toBeCloseTo(east[0], 2);
    } finally {
      doc.destroy();
    }
  });

  it("writes distinct layer and material colours with by-layer object sources", async () => {
    const bytes = await cityModelTo3dm({
      ...model,
      buildings: [
        { id: 1, ring: square([0, 0], 40), holes: [], height: 12, use: "unclassified", source: "none" },
        { id: 8, ring: square([60, 0], 16), holes: [], height: 10, use: "civic", source: "zone" },
        { id: 10, ring: square([-50, 40], 14), holes: [], height: 8, use: "retail", source: "osm_tag" },
      ],
      areas: [...model.areas, { id: 9, ring: square([30, 30], 20), holes: [], kind: "water" }],
      layers: { ...model.layers, trees: true },
      trees: [{ id: 9, at: [20, 30], height_m: 14, crown_diameter_m: 8, trunk_diameter_m: 0.3, sizeSource: "osm" }],
    });
    const rhino = await loadRhino();
    const doc = rhino.File3dm.fromByteArray(bytes);
    try {
      const keys = rhinoLayerColourKeys();
      const seen = new Set<string>();
      for (let i = 0; i < doc.layers().count; i++) {
        const layer = doc.layers().get(i);
        const path = layer.fullPath;
        seen.add(path);
        const key = keys[path];
        expect(key, `missing colour key for layer ${path}`).toBeTruthy();
        const expected = key === "contour" ? null : colourRgb(key!);
        if (expected) {
          const swatch = layer.color as { r: number; g: number; b: number; a: number };
          expect(swatch.r).toBe(expected.r);
          expect(swatch.g).toBe(expected.g);
          expect(swatch.b).toBe(expected.b);
          expect(swatch.a).toBe(255);
          expect(layer.renderMaterialIndex).toBeGreaterThanOrEqual(0);
        }
      }
      const optionalLayers = new Set([
        "Rail",
        "Proposed",
        "Trams",
        "Terrain",
        "Contours",
        "FigureGround",
        "Sun path",
        "Shadows",
        "Site",
        "Site::Boundary",
        "Buildings::Site",
        "Wind",
        WIND_STREAKS_LAYER,
        `${WIND_STREAKS_LAYER}::Stream 1`,
        `${WIND_STREAKS_LAYER}::Stream 2`,
        `${WIND_STREAKS_LAYER}::Stream 3`,
        "Blocks",
      ]);
      for (const path of Object.keys(keys)) {
        if (path.startsWith("Buildings::") && !seen.has(path)) continue;
        if (optionalLayers.has(path) && !seen.has(path)) continue;
        expect(seen.has(path), `expected layer ${path}`).toBe(true);
      }
      expect(seen.has("Buildings::Unclassified")).toBe(true);
      expect(seen.has("Buildings::Civic")).toBe(true);
      expect(seen.has("Buildings::Retail")).toBe(true);
      expect(seen.has("Roads")).toBe(true);
      expect(seen.has("Green")).toBe(true);
      expect(seen.has("Water")).toBe(true);
      expect(seen.has("Ground")).toBe(true);
      expect(seen.has("Trees")).toBe(true);
      for (let i = 0; i < doc.objects().count; i++) {
        const attributes = doc.objects().get(i).attributes();
        expect(attributes.colorSource).toBe(rhino.ObjectColorSource.ColorFromLayer);
        expect(attributes.materialSource).toBe(rhino.ObjectMaterialSource.MaterialFromLayer);
      }
    } finally {
      doc.destroy();
    }
  });

  it("writes Site::Boundary and Buildings::Site layers when site data is present", async () => {
    const bytes = await cityModelTo3dm({
      ...model,
      siteBuildingIds: [1],
      siteBoundaryLines: [
        [
          [-50, -50],
          [50, -50],
          [50, 50],
          [-50, 50],
          [-50, -50],
        ],
      ],
      siteParcelPfi: "PFI1",
    });
    const rhino = await loadRhino();
    const doc = rhino.File3dm.fromByteArray(bytes);
    try {
      const paths: string[] = [];
      for (let i = 0; i < doc.layers().count; i++) paths.push(doc.layers().get(i).fullPath);
      expect(paths).toContain("Buildings::Site");
      expect(paths).toContain("Site::Boundary");
      const red = colourRgb("--site-boundary");
      let boundarySwatch: { r: number; g: number; b: number } | null = null;
      for (let i = 0; i < doc.layers().count; i++) {
        const layer = doc.layers().get(i);
        if (layer.fullPath === "Site::Boundary") boundarySwatch = layer.color as { r: number; g: number; b: number };
      }
      expect(boundarySwatch).toBeTruthy();
      expect(boundarySwatch!.r).toBe(red.r);
      expect(boundarySwatch!.g).toBe(red.g);
      expect(boundarySwatch!.b).toBe(red.b);
      let siteMesh = false;
      let boundaryCurve = false;
      for (let i = 0; i < doc.objects().count; i++) {
        const attributes = doc.objects().get(i).attributes();
        if (attributes.name === "Buildings::Site") siteMesh = true;
        if (attributes.name === "Site boundary") boundaryCurve = true;
      }
      expect(siteMesh).toBe(true);
      expect(boundaryCurve).toBe(true);
    } finally {
      doc.destroy();
    }
  });

  it("labels a western block as MGA zone 54", async () => {
    const bytes = await cityModelTo3dm({
      ...model,
      center: { lon: 143.5, lat: -37.8136 },
    });
    expect(latin1(bytes)).toContain("EPSG:7854");
  });
});

describe("rhino export: Trees layer × Hide trees", () => {
  const forest: CityModel = {
    ...model,
    trees: [
      { id: 9, at: [20, 30], height_m: 14, crown_diameter_m: 8, trunk_diameter_m: 0.3, sizeSource: "osm" },
      { id: 10, at: [-30, 40], height_m: 9, crown_diameter_m: 6, trunk_diameter_m: 0.25, sizeSource: "osm" },
    ],
  };

  async function treeObjects(layerOn: boolean, hideTrees: boolean): Promise<number> {
    const bytes = await cityModelTo3dm({ ...forest, layers: { ...forest.layers, trees: layerOn } }, { hideTrees });
    const rhino = await loadRhino();
    const doc = rhino.File3dm.fromByteArray(bytes);
    try {
      let count = 0;
      for (let i = 0; i < doc.objects().count; i++) {
        const object = doc.objects().get(i);
        const layer = doc.layers().get(object.attributes().layerIndex);
        if (object.attributes().name === "Trees" || layer.fullPath === "Trees") count++;
      }
      return count;
    } finally {
      doc.destroy();
    }
  }

  it.each([
    [true, false, true],
    [true, true, false],
    [false, false, false],
    [false, true, false],
  ])("Trees layer %s, Hide trees %s: trees in the .3dm = %s", async (layerOn, hideTrees, expected) => {
    expect(treesVisibleIn3d({ trees: layerOn }, { hideTrees })).toBe(expected);
    const count = await treeObjects(layerOn, hideTrees);
    if (expected) expect(count).toBeGreaterThan(0);
    else expect(count).toBe(0);
  });
});

describe("rhino export wind streaks", () => {
  const streams: PrevailingStream[] = [0, 4, 8].map((sector, rank) => ({
    rank,
    sector,
    label: SECTOR_LABELS[sector]!,
    fromDeg: sector * 22.5,
    share: 0.3 - rank * 0.08,
    meanSpeedMs: 4 - rank,
    arrows: [5, 4, 3][rank]!,
    reach: [1, 0.84, 0.74][rank]!,
    token: PREVAILING_STREAM_TOKENS[rank]!,
    legend: "",
  }));

  it("lists the still-frame arrows, flat above the roofs and inside the cut", () => {
    const arrows = windStreakStillArrows(model, streams);
    const still = layoutStreamFans(streams, streamSite(model)).flatMap((fan) => fan.arrows);
    expect(arrows).toHaveLength(12);
    expect(arrows.map((arrow) => arrow.layer)).toEqual([
      ...Array.from({ length: 5 }, () => "Wind streaks::Stream 1"),
      ...Array.from({ length: 4 }, () => "Wind streaks::Stream 2"),
      ...Array.from({ length: 3 }, () => "Wind streaks::Stream 3"),
    ]);
    arrows.forEach((arrow, k) => {
      expect(arrow.vertices).toHaveLength(STREAM_VERTS_PER_ARROW);
      arrow.vertices.forEach(([east, north, z], i) => {
        expect(east).toBe(still[k]!.positions[i * 2]);
        expect(north).toBe(still[k]!.positions[i * 2 + 1]);
        expect(z).toBe(streamPlaneY(model));
        expect(Math.abs(east)).toBeLessThanOrEqual(model.sideM / 2);
        expect(Math.abs(north)).toBeLessThanOrEqual(model.sideM / 2);
      });
      expect(arrow.faces).toHaveLength(still[k]!.indices.length / 3);
    });
    expect(windStreakStillArrows(model, [])).toEqual([]);
  });

  it("writes the arrows as static meshes on their own layers only when Wind streaks is on", async () => {
    const rhino = await loadRhino();
    const streakMeshes = (bytes: Uint8Array) => {
      const doc = rhino.File3dm.fromByteArray(bytes);
      try {
        const layers = new Map<number, string>();
        for (let i = 0; i < doc.layers().count; i++) layers.set(i, doc.layers().get(i).fullPath);
        const found: { layer: string; vertices: number[][] }[] = [];
        for (let i = 0; i < doc.objects().count; i++) {
          const object = doc.objects().get(i);
          const layer = layers.get(object.attributes().layerIndex) ?? "";
          if (!layer.startsWith(WIND_STREAKS_LAYER)) continue;
          const mesh = object.geometry() as unknown as ReadMesh;
          expect(mesh.objectType).toBe(rhino.ObjectType.Mesh);
          expect(object.attributes().name).toBe("Wind streak");
          found.push({ layer, vertices: Array.from({ length: mesh.vertices().count }, (_, v) => mesh.vertices().point3dAt(v)) });
        }
        return found;
      } finally {
        doc.destroy();
      }
    };
    const on = streakMeshes(await cityModelTo3dm(model, { windStreaks: streams }));
    expect(on).toHaveLength(12);
    expect(new Set(on.map((mesh) => mesh.layer))).toEqual(
      new Set(["Wind streaks::Stream 1", "Wind streaks::Stream 2", "Wind streaks::Stream 3"]),
    );
    const [centreE, centreN] = projectLocal([0, 0], origin, 55);
    for (const mesh of on) {
      expect(mesh.vertices).toHaveLength(STREAM_VERTS_PER_ARROW);
      for (const [easting, northing, z] of mesh.vertices) {
        expect(Math.abs(easting! - centreE)).toBeLessThanOrEqual(model.sideM / 2 + 0.05);
        expect(Math.abs(northing! - centreN)).toBeLessThanOrEqual(model.sideM / 2 + 0.05);
        expect(z).toBeCloseTo(streamPlaneY(model), 4);
      }
    }
    expect(streakMeshes(await cityModelTo3dm(model, { windStreaks: null }))).toHaveLength(0);
    expect(streakMeshes(await cityModelTo3dm(model))).toHaveLength(0);
  });
});

