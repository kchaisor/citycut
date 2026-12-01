type PageLike = {
  locator(selector: string): { click(options: { timeout: number }): Promise<void> };
  on(event: "request" | "requestfinished" | "requestfailed", listener: (request: RequestLike) => void): unknown;
  on(event: "pageerror", listener: (error: Error) => void): unknown;
  on(event: "console", listener: (message: ConsoleLike) => void): unknown;
  on(event: "response", listener: (response: ResponseLike) => void): unknown;
  waitForSelector(selector: string, options: { timeout: number }): Promise<unknown>;
  evaluate<T>(fn: () => T): Promise<T>;
};

type RequestLike = { url(): string };
type ConsoleLike = { type(): string; text(): string };
type ResponseLike = { url(): string; status(): number };

const MODEL_TIMEOUT_MS = 360_000;
const URL_CHARS = 140;
const ERROR_LIMIT = 25;

function trackErrors(page: PageLike): () => string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => void errors.push(`pageerror: ${error.message}`));
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`HTTP ${response.status()}: ${response.url().slice(0, URL_CHARS)}`);
  });
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) errors.push(`console: ${message.text()}`);
  });
  return () => errors.slice(-ERROR_LIMIT);
}

function trackOpenRequests(page: PageLike): () => string[] {
  const open = new Map<RequestLike, number>();
  page.on("request", (request) => void open.set(request, Date.now()));
  page.on("requestfinished", (request) => void open.delete(request));
  page.on("requestfailed", (request) => void open.delete(request));
  return () => {
    const now = Date.now();
    return [...open.entries()].map(([request, started]) => `${Math.round((now - started) / 1000)}s ${request.url().slice(0, URL_CHARS)}`);
  };
}

export async function createModel(page: PageLike): Promise<void> {
  const openRequests = trackOpenRequests(page);
  const errors = trackErrors(page);
  await page.locator("button.create-fab").click({ timeout: 30_000 });
  try {
    await page.waitForSelector(".model", { timeout: MODEL_TIMEOUT_MS });
  } catch (error) {
    const screen = await page.evaluate(() => {
      const footer = document.querySelector(".sidebar-foot-error")?.textContent ?? "none";
      return `footer error: ${footer} | ${document.body.innerText.replace(/\s+/g, " ").slice(0, 400)}`;
    });
    console.error(`Model did not open. Open requests: ${JSON.stringify(openRequests())}. Errors: ${JSON.stringify(errors())}. Screen: ${screen}`);
    throw error;
  }
}
