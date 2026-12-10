import { afterEach, expect } from "vitest";
import { installOfflineGuard, isAllowListedTest, takeBlockedRequests } from "./offlineGuard";

installOfflineGuard();

afterEach(() => {
  const blocked = takeBlockedRequests();
  if (blocked.length && !isAllowListedTest(expect.getState().testPath ?? "")) {
    throw new AggregateError(blocked, blocked[0].message);
  }
});
