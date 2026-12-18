// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MASSING_CONTEXT_STORAGE_PREFIX } from "../lib/massingContext";
import { massingCutKey } from "../lib/massingStore";
import type { CityModel, Pt } from "../types";
import { ModelPage } from "./model/ModelPage";

type SceneProps = { model: CityModel; importedMassing?: unknown };

vi.mock("./Scene3D", () => ({
  Scene3D: ({ model, importedMassing }: SceneProps) => (
    <div
      data-testid="scene-3d"
      data-buildings={model.buildings.length}
      data-trees={model.trees.length}
      data-roads={model.roads.length}
      data-groundless={model.groundless ? "yes" : "no"}
      data-imported={importedMassing ? "yes" : "no"}
    />
  ),
}));
vi.mock("./DrawingPlan", () => ({
  DrawingPlan: () => <div data-testid="drawing-plan" />,
}));
vi.mock("./DrawingExplodedAxo", () => ({
  DrawingExplodedAxo: () => <div data-testid="drawing-exploded-axo" />,
}));
vi.mock("./SatellitePane", () => ({
  SatellitePane: () => <div data-testid="satellite-pane" />,
}));

const square = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
  [x0, y0],
];

function sampleModel(): CityModel {
  return {
    placeLabel: "Southbank",
    center: { lon: 144.9645, lat: -37.8216 },
    sideM: 1000,
    layers: { buildings: true, roads: true, waterGreen: true, trees: true },
    buildings: [
      { id: 1, ring: square(-10, -10, 10, 10), holes: [], height: 12, use: "residential", source: "osm_tag" },
      { id: 2, ring: square(300, 300, 320, 320), holes: [], height: 30, use: "commercial", source: "osm_tag" },
    ],
    roads: [{ id: 9, kind: "road", grade: "local", width: 8, line: [[-400, 0], [400, 0]] }],
    areas: [],
    trees: [{ id: 5, at: [100, 100], crown_diameter_m: 6, height_m: 8, trunk_diameter_m: 0.3, sizeSource: "default" }],
    roadKm: 0.8,
    buildingCapHit: false,
    sourceNote: "",
  };
}

function scene() {
  return screen.getByTestId("scene-3d");
}

describe("Use my model as context", () => {
  const originalUrl = window.location.href;

  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ total_count: 0, results: [] }), { status: 200 })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", originalUrl);
  });

  it("keeps map buildings and trees while the switch is off", async () => {
    window.history.replaceState(null, "", "/citycut/?qa=1&qaMassing=scheme");
    render(<ModelPage model={sampleModel()} onHome={vi.fn()} onNewCut={vi.fn()} />);
    await waitFor(() => expect(scene().dataset.imported).toBe("yes"));
    expect(scene().dataset.buildings).toBe("2");
    expect(scene().dataset.trees).toBe("1");
    expect(scene().dataset.roads).toBe("1");
    expect(scene().dataset.groundless).toBe("no");
  });

  it("removes every map building, tree and road, draws no ground, and remembers the choice", async () => {
    window.history.replaceState(null, "", "/citycut/?qa=1&qaMassing=scheme");
    render(<ModelPage model={sampleModel()} onHome={vi.fn()} onNewCut={vi.fn()} />);
    await waitFor(() => expect(scene().dataset.imported).toBe("yes"));
    const toggle = await waitFor(() => {
      const input = document.querySelector<HTMLInputElement>(".massing-context-toggle input");
      expect(input).not.toBeNull();
      expect(input!.disabled).toBe(false);
      return input!;
    });
    fireEvent.click(toggle);
    await waitFor(() => expect(scene().dataset.buildings).toBe("0"));
    expect(scene().dataset.trees).toBe("0");
    expect(scene().dataset.roads).toBe("0");
    expect(scene().dataset.groundless).toBe("yes");
    const key = MASSING_CONTEXT_STORAGE_PREFIX + massingCutKey(sampleModel().center);
    expect(window.localStorage.getItem(key)).toBe("1");
  });

  it("does nothing without an imported file, even when remembered as on", async () => {
    window.localStorage.setItem(MASSING_CONTEXT_STORAGE_PREFIX + massingCutKey(sampleModel().center), "1");
    window.history.replaceState(null, "", "/citycut/?qa=1");
    render(<ModelPage model={sampleModel()} onHome={vi.fn()} onNewCut={vi.fn()} />);
    await waitFor(() => expect(scene().dataset.buildings).toBe("2"));
    expect(scene().dataset.trees).toBe("1");
    const toggle = document.querySelector<HTMLInputElement>(".massing-context-toggle input");
    if (toggle) {
      expect(toggle.disabled).toBe(true);
      expect(toggle.checked).toBe(false);
    }
  });
});
