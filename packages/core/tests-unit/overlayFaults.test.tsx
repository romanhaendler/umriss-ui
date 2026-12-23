// @vitest-environment jsdom
/* Faults of the panels, pickers and dialogs. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Combobox } from "../src/components/Combobox";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Combobox - typing over a chosen value", () => {
  it("marks the first find, not the old value's row", () => {
    const options = ["Apple", "Banana", "Cherry"].map((label) => ({ value: label, label }));
    const onValueChange = vi.fn();
    render(<Combobox options={options} value="Cherry" onValueChange={onValueChange} aria-label="Fruit" />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "an" } });
    expect(input.getAttribute("aria-activedescendant")).toBe(screen.getAllByRole("option")[0]!.id);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onValueChange).toHaveBeenCalledWith("Banana");
  });
});
