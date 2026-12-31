import { describe, expect, it } from "vitest";
import { readRepoFile } from "./ratchet.testutil";

const OLD_HOST = "citycut.kchaisor.com";
const NEW_ORIGIN = "https://citycut.kelvinchai.com";

describe("index.html metadata", () => {
  const html = readRepoFile("index.html");
  it("keeps the no-referrer meta", () => {
    expect(html).toContain('<meta name="referrer" content="no-referrer" />');
  });
  it("has a canonical link and absolute share images", () => {
    expect(html).toContain(`<link rel="canonical" href="${NEW_ORIGIN}/" />`);
    expect(html).toContain(`<meta property="og:url" content="${NEW_ORIGIN}/" />`);
    expect(html).toContain(`<meta property="og:image" content="${NEW_ORIGIN}/og.png" />`);
    expect(html).toContain(`<meta name="twitter:image" content="${NEW_ORIGIN}/og.png" />`);
  });
  it("never points at the old domain", () => {
    expect(html).not.toContain(OLD_HOST);
  });
});

describe("redirect targets", () => {
  it("send the Pages and vercel.app redirects to the new domain", () => {
    const pages = readRepoFile("src/lib/pagesRedirect.ts");
    const vercel = readRepoFile("vercel.json");
    expect(pages).toContain(`"${NEW_ORIGIN}"`);
    expect(vercel).toContain(`${NEW_ORIGIN}/$1`);
    expect(pages).not.toContain(OLD_HOST);
    expect(vercel).not.toContain(OLD_HOST);
  });
});
