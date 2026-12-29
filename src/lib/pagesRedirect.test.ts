import { describe, expect, it } from "vitest";
import { pagesRedirectTarget } from "./pagesRedirect";

const at = (hostname: string, pathname: string, search = "", hash = "") => ({ hostname, pathname, search, hash });

describe("pagesRedirectTarget", () => {
  it("is off when disabled", () => {
    expect(pagesRedirectTarget(at("kchaisor.github.io", "/citycut/"), false)).toBeNull();
  });
  it("maps path, search and hash when on", () => {
    expect(pagesRedirectTarget(at("kchaisor.github.io", "/citycut/", "?lat=1", "#x"), true)).toBe(
      "https://citycut.kelvinchai.com/?lat=1#x",
    );
    expect(pagesRedirectTarget(at("kchaisor.github.io", "/citycut/a/b"), true)).toBe("https://citycut.kelvinchai.com/a/b");
    expect(pagesRedirectTarget(at("kchaisor.github.io", "/citycut"), true)).toBe("https://citycut.kelvinchai.com/");
  });
  it("ignores other hosts and paths", () => {
    expect(pagesRedirectTarget(at("citycut.kelvinchai.com", "/citycut/"), true)).toBeNull();
    expect(pagesRedirectTarget(at("evil-kchaisor.github.io", "/citycut/"), true)).toBeNull();
    expect(pagesRedirectTarget(at("kchaisor.github.io", "/other/"), true)).toBeNull();
    expect(pagesRedirectTarget(at("kchaisor.github.io", "/citycutter/"), true)).toBeNull();
  });
});
