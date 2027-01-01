import { afterEach, describe, expect, it, vi } from "vitest";
import type { SunStudyWorkerRequest } from "../lib/sunStudyShadows.worker";
import type { CityModel } from "../types";
import { sunStudyLayersFor } from "./useSunStudyShadows";

class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: { preventDefault: () => void }) => void) | null = null;
  request: SunStudyWorkerRequest | null = null;
  terminated = false;
  constructor() {
    FakeWorker.made.push(this);
  }
  postMessage(request: SunStudyWorkerRequest) {
    this.request = request;
  }
  terminate() {
    this.terminated = true;
  }
  finish() {
    for (const hour of this.request?.hours ?? []) {
      this.onmessage?.({ data: { type: "hour", id: this.request!.id, hour, rings: [] } } as unknown as MessageEvent);
    }
  }
}

function model(height: number): CityModel {
  return {
    sideM: 500,
    buildings: [{ id: 1, height, ring: [] }],
  } as unknown as CityModel;
}

const date = { lat: -33.86, lon: 151.17, year: 2026, month: 9, day: 22 };

afterEach(() => {
  vi.unstubAllGlobals();
  FakeWorker.made = [];
});

describe("sunStudyLayersFor", () => {
  it("waits for shadow hours already being worked out instead of starting them again", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const first = sunStudyLayersFor(model(11), date);
    const second = sunStudyLayersFor(model(11), date);
    expect(FakeWorker.made).toHaveLength(1);
    FakeWorker.made[0].finish();
    const [a, b] = await Promise.all([first, second]);
    expect(a.map((layer) => layer.hour)).toEqual([9, 10, 11, 12, 13, 14, 15]);
    expect(b).toEqual(a);
    expect(FakeWorker.made[0].terminated).toBe(true);
  });

  it("returns cached hours without a new worker", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const first = sunStudyLayersFor(model(12), date);
    FakeWorker.made[0].finish();
    await first;
    await sunStudyLayersFor(model(12), date);
    expect(FakeWorker.made).toHaveLength(1);
  });
});
