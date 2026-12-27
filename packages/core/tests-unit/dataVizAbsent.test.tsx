// @vitest-environment jsdom
/* What has no measurement says so. */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Meter, Sparkline } from "../src/components/DataViz";
import { DEFAULT_WORDING } from "../src/lib/language";

describe("A Meter without a finite value", () => {
  for (const value of [Number.NaN, undefined as unknown as number, Number.POSITIVE_INFINITY]) {
    it(`${value}: an empty track, the absent mark and "No value"`, () => {
      const { container } = render(<Meter value={value} />);
      const meter = screen.getByRole("meter");
      expect(meter.getAttribute("aria-valuetext")).toBe(DEFAULT_WORDING.verdictUnknown);
      expect(meter.getAttribute("aria-valuenow")).toBe("0");
      expect(meter.textContent).toBe(DEFAULT_WORDING.statAbsentValue);
      expect(container.innerHTML).not.toContain("NaN");
      expect(container.querySelector<HTMLElement>("[style*='width']")!.style.width).toBe("0%");
    });
  }

  it("says nothing of the kind with a value", () => {
    render(<Meter value={0} />);
    expect(screen.getByRole("meter").hasAttribute("aria-valuetext")).toBe(false);
  });
});

it("a Sparkline of the largest numbers writes no NaN", () => {
  for (const width of [96, "fill"] as const) {
    const { container } = render(<Sparkline data={[-1.7e308, 0, 1.7e308]} width={width} />);
    expect(container.innerHTML).not.toContain("NaN");
  }
});
