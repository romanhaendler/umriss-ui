// @vitest-environment jsdom
/* A tile's figure can be read whole, and an absent one carries no mark. */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Stat } from "../src/components/Stat";
import { DEFAULT_WORDING } from "../src/lib/language";

describe("Stat", () => {
  it("carries the whole figure in its title", () => {
    render(<Stat label="Orders" value={1204567} />);
    expect(screen.getByText("1,204,567").title).toBe("1,204,567");
  });

  it("puts no quality mark under an absent value", () => {
    render(<Stat label="Orders" value={null} quality="bad" />);
    expect(screen.getByText(DEFAULT_WORDING.statAbsentValue).hasAttribute("data-quality")).toBe(false);
    expect(screen.getByText(DEFAULT_WORDING.qualityBad)).toBeTruthy();
  });

  it("says on target with a capital", () => {
    expect(DEFAULT_WORDING.deviationOnTarget).toBe("On target");
  });
});
