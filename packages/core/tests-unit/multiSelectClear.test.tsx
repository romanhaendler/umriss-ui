// @vitest-environment jsdom
/* `clearable` on the multiselect, as on Select and Combobox: one cross that
   empties the whole selection - and only the selection, the panel stays shut. */

import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MultiSelect } from "../src/components/MultiSelect";

const OPTIONS = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
];

describe("MultiSelect - clearable", () => {
  it("empties the whole selection without opening the panel", () => {
    const onChange = vi.fn();
    render(<MultiSelect options={OPTIONS} value={["a", "b"]} onValueChange={onChange} aria-label="Letters" clearable />);
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(onChange).toHaveBeenCalledWith([]);
    expect(screen.getByRole("button", { expanded: false })).toBe(document.activeElement);
  });

  it("stands only with a selection, and only when asked for", () => {
    const { rerender } = render(
      <MultiSelect options={OPTIONS} value={[]} onValueChange={vi.fn()} aria-label="Letters" clearable />,
    );
    expect(screen.queryByRole("button", { name: "Clear selection" })).toBeNull();
    rerender(<MultiSelect options={OPTIONS} value={["a"]} onValueChange={vi.fn()} aria-label="Letters" />);
    expect(screen.queryByRole("button", { name: "Clear selection" })).toBeNull();
  });

  /* A disabled option means "do not change": the cross keeps its chosen
     value, as "Select none" does, and does not stand for it alone. */
  it("keeps a chosen value whose option is disabled", () => {
    const options = [...OPTIONS, { value: "c", label: "Gamma", disabled: true }];
    const onChange = vi.fn();
    const { rerender } = render(
      <MultiSelect options={options} value={["a", "c"]} onValueChange={onChange} aria-label="Letters" clearable />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(onChange).toHaveBeenCalledWith(["c"]);
    rerender(<MultiSelect options={options} value={["c"]} onValueChange={onChange} aria-label="Letters" clearable />);
    expect(screen.queryByRole("button", { name: "Clear selection" })).toBeNull();
  });

  it("is not there on a disabled field", () => {
    render(<MultiSelect options={OPTIONS} value={["a"]} onValueChange={vi.fn()} aria-label="Letters" clearable disabled />);
    expect(screen.queryByRole("button", { name: "Clear selection" })).toBeNull();
  });
});

describe("MultiSelect - keys between the field, its chips and the search", () => {
  it("reaches the chips with ArrowLeft and takes the key from the page", () => {
    render(<MultiSelect options={OPTIONS} value={["a"]} onValueChange={vi.fn()} aria-label="Letters" />);
    const main = screen.getByRole("button", { expanded: false });
    main.focus();
    expect(fireEvent.keyDown(main, { key: "ArrowLeft" })).toBe(false);
    expect(document.activeElement).not.toBe(main);
    expect(fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" })).toBe(false);
    expect(document.activeElement).toBe(main);
  });

  it("keeps Enter and ArrowDown in the search from the form and the page", () => {
    render(<MultiSelect options={OPTIONS} value={[]} onValueChange={vi.fn()} aria-label="Letters" searchPlaceholder="Find" />);
    fireEvent.click(screen.getByRole("button", { name: "Letters" }));
    const search = screen.getByPlaceholderText("Find");
    expect(fireEvent.keyDown(search, { key: "Enter" })).toBe(false);
    expect(fireEvent.keyDown(search, { key: "ArrowDown" })).toBe(false);
    // And Space on an option does not scroll the page.
    expect(fireEvent.keyDown(document.activeElement!, { key: " " })).toBe(false);
  });
});

describe("MultiSelect - the counter behind the chips", () => {
  it("does not stand while every chosen value has its chip", () => {
    render(<MultiSelect options={OPTIONS} value={["a"]} onValueChange={vi.fn()} aria-label="Letters" />);
    expect(screen.queryByRole("button", { name: /more selected/i })).toBeNull();
    expect(screen.queryByText("+0")).toBeNull();
  });

  it("opens the chosen ones only", () => {
    const options = Array.from({ length: 201 }, (_, i) => ({ value: `${i}`, label: `Item ${i}` }));
    const value = options.slice(1).map((option) => option.value);
    render(<MultiSelect options={options} value={value} onValueChange={vi.fn()} aria-label="Letters" />);
    fireEvent.click(screen.getByText(/^\+\d+$/, { selector: "button" }));
    expect(screen.getAllByRole("option")).toHaveLength(200);
  });
});
