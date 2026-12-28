// @vitest-environment jsdom
/* A slider at and beyond its ends: both thumbs on one value, a value past `max`, a mark outside. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { RangeSlider, Slider } from "../src";

afterEach(cleanup);

const thumbs = () => screen.getAllByRole("slider") as HTMLInputElement[];
const drag = (input: HTMLInputElement, ...values: number[]) => {
  fireEvent.pointerDown(input);
  for (const value of values) fireEvent.change(input, { target: { value: String(value) } });
  fireEvent.pointerUp(input);
};

describe("RangeSlider with both ends on one value", () => {
  it.each([0, 1])("thumb %i dragged down takes the lower end along, and keeps it", (end) => {
    const onValueChange = vi.fn();
    render(<RangeSlider aria-label="r" defaultValue={[50, 50]} onValueChange={onValueChange} />);
    drag(thumbs()[end]!, 40, 30);
    expect(onValueChange).toHaveBeenLastCalledWith([30, 50]);
    expect(document.activeElement).toBe(thumbs()[0]);
  });

  it.each([0, 1])("thumb %i dragged up takes the upper end", (end) => {
    const onValueChange = vi.fn();
    render(<RangeSlider aria-label="r" defaultValue={[50, 50]} onValueChange={onValueChange} />);
    drag(thumbs()[end]!, 60, 70);
    expect(onValueChange).toHaveBeenLastCalledWith([50, 70]);
  });
});

describe("Slider", () => {
  it("reads a controlled value beyond the maximum as the maximum", () => {
    render(<Slider aria-label="s" value={500} />);
    expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe("100");
  });

  it("leaves marks outside the ends out and says so", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(<Slider aria-label="s" marks={[-20, 0, 50, 120]} />);
    expect(container.querySelectorAll("[data-mark]")).toHaveLength(2);
    expect(warn.mock.calls.join(" ")).toContain("marks outside");
    warn.mockRestore();
  });
});
