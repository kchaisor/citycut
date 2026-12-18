import { describe, expect, it } from "vitest";
import { readRepoFile } from "./ratchet.testutil";

describe("index.html metadata", () => {
  const html = readRepoFile("index.html");
  it("keeps the no-referrer meta", () => {
    expect(html).toContain('<meta name="referrer" content="no-referrer" />');
  });
  it("has a canonical link and absolute share images", () => {
    expect(html).toContain('<link rel="canonical" href="https://citycut.kchaisor.com/" />');
    expect(html).toContain('<meta property="og:image" content="https://citycut.kchaisor.com/og.png" />');
    expect(html).toContain('<meta name="twitter:image" content="https://citycut.kchaisor.com/og.png" />');
  });
});
