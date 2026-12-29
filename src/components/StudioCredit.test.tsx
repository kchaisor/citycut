// @vitest-environment happy-dom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudioCredit } from "./StudioCredit";

describe("StudioCredit", () => {
  it("links to feedback email and the studio site", () => {
    render(<StudioCredit />);
    expect(screen.getByRole("link", { name: "Feedback" }).getAttribute("href")).toBe(
      "mailto:feedback@kchaisor.com?subject=CityCut%20feedback",
    );
    expect(screen.getByRole("link", { name: "Feedback" }).getAttribute("target")).toBe("_blank");
    const studio = screen.getByRole("link", { name: "by kchaisor" });
    expect(studio.getAttribute("href")).toBe("https://kelvinchai.com");
    expect(studio.getAttribute("target")).toBe("_blank");
    expect(studio.getAttribute("rel")).toBe("noopener noreferrer");
  });
});
