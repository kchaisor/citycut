import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { abortReason, sleep, throwIfAborted } from "./http";

describe("throwIfAborted", () => {
  it("does nothing without a signal or while the signal is live", () => {
    expect(() => throwIfAborted()).not.toThrow();
    expect(() => throwIfAborted(new AbortController().signal)).not.toThrow();
  });

  it("throws the signal's own reason", () => {
    const controller = new AbortController();
    const reason = new Error("stop");
    controller.abort(reason);
    expect(() => throwIfAborted(controller.signal)).toThrow(reason);
  });

  it("throws the default AbortError when the abort carried no reason", () => {
    const controller = new AbortController();
    controller.abort();
    expect(() => throwIfAborted(controller.signal)).toThrow(expect.objectContaining({ name: "AbortError" }));
  });
});

describe("abortReason", () => {
  it("falls back to an AbortError DOMException", () => {
    const reason = abortReason(undefined);
    expect(reason).toBeInstanceOf(DOMException);
    expect(reason).toMatchObject({ name: "AbortError", message: "Aborted" });
  });
});

describe("sleep", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("resolves after the delay", async () => {
    const done = vi.fn();
    const pending = sleep(100).then(done);
    await vi.advanceTimersByTimeAsync(99);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(done).toHaveBeenCalled();
  });

  it("rejects at once when the signal is already aborted", async () => {
    const controller = new AbortController();
    const reason = new Error("stop");
    controller.abort(reason);
    await expect(sleep(100, controller.signal)).rejects.toBe(reason);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("rejects with the reason and clears the timer when aborted mid-wait", async () => {
    const controller = new AbortController();
    const pending = sleep(100, controller.signal);
    const caught = expect(pending).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await caught;
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not hold the abort listener after it resolves", async () => {
    const controller = new AbortController();
    const remove = vi.spyOn(controller.signal, "removeEventListener");
    const pending = sleep(10, controller.signal);
    await vi.advanceTimersByTimeAsync(10);
    await pending;
    expect(remove).toHaveBeenCalledWith("abort", expect.any(Function));
  });
});
