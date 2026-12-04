// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { WindPlanSwitch } from "./WindPlanSwitch";

function Harness() {
  const [vectorsOn, setVectorsOn] = useState(true);
  return (
    <div data-vectors={vectorsOn ? "on" : "off"} data-testid="plan">
      <WindPlanSwitch plan={{ vectorsOn, setVectorsOn }} />
    </div>
  );
}

describe("plan wind switch", () => {
  afterEach(cleanup);

  it("shows arrows by default and hides them when toggled off", () => {
    render(<Harness />);
    const toggle = screen.getByRole("button", { name: "Arrows" });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("plan").getAttribute("data-vectors")).toBe("on");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByTestId("plan").getAttribute("data-vectors")).toBe("off");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
  });

  it("offers no Comfort map, only the Arrows toggle", () => {
    render(<Harness />);
    expect(screen.queryByRole("button", { name: "Comfort" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Wind speed" })).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });
});
