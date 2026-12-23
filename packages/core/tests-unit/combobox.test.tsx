// @vitest-environment jsdom
/* A disabled option reacts to nothing: the pointer
   does not move the list's cursor onto it. The arrow keys still reach it, so
   the list reads through in order. */

import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Combobox } from "../src/components/Combobox";

const OPTIONS = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta", disabled: true },
  { value: "c", label: "Gamma" },
];

describe("Combobox - a disabled option", () => {
  it("does not take the cursor from the pointer, but from the keys", () => {
    render(<Combobox options={OPTIONS} value={null} onValueChange={vi.fn()} aria-label="Letter" />);
    const input = screen.getByRole("combobox");
    fireEvent.click(input);
    const [, beta, gamma] = screen.getAllByRole("option");
    const active = () => input.getAttribute("aria-activedescendant");

    fireEvent.mouseEnter(gamma!);
    expect(active()).toBe(gamma!.id);
    fireEvent.mouseEnter(beta!);
    expect(active()).toBe(gamma!.id);

    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(active()).toBe(beta!.id);
  });
});

/* The chevron is the pointer's handle on the panel: it shows the pointer,
   opens the panel and closes it again, and the focus stays in the field. */
describe("Combobox - the chevron", () => {
  it("opens and closes the panel, with the focus in the field", () => {
    render(<Combobox options={OPTIONS} value={null} onValueChange={vi.fn()} aria-label="Letter" />);
    const input = screen.getByRole("combobox");
    const chevron = input.parentElement!.lastElementChild as HTMLElement;

    fireEvent.click(chevron);
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(input);

    // As a pointer does: the press first, which the panel must not take for an outside click.
    fireEvent.mouseDown(chevron);
    fireEvent.click(chevron);
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });

  it("does nothing when the field is disabled", () => {
    render(<Combobox options={OPTIONS} value={null} onValueChange={vi.fn()} aria-label="Letter" disabled />);
    const input = screen.getByRole("combobox");
    fireEvent.click(input.parentElement!.lastElementChild!);
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("Combobox - keys that move the cursor, not the caret", () => {
  it("takes the arrows from the field", () => {
    render(<Combobox options={OPTIONS} value={null} onValueChange={vi.fn()} aria-label="Letter" />);
    const input = screen.getByRole("combobox");
    // fireEvent answers false for a default that was prevented.
    expect(fireEvent.keyDown(input, { key: "ArrowDown" })).toBe(false);
    expect(fireEvent.keyDown(input, { key: "ArrowDown" })).toBe(false);
  });

  it("goes to the ends of a list too long to walk with Home and End", () => {
    const many = Array.from({ length: 501 }, (_, i) => ({ value: `${i}`, label: `Item ${i}` }));
    render(<Combobox options={many} value={null} onValueChange={vi.fn()} aria-label="Item" />);
    const input = screen.getByRole("combobox");
    fireEvent.click(input);
    const active = () => document.getElementById(input.getAttribute("aria-activedescendant")!)?.textContent;
    expect(fireEvent.keyDown(input, { key: "End" })).toBe(false);
    expect(active()).toBe("Item 500");
    expect(fireEvent.keyDown(input, { key: "Home" })).toBe(false);
    expect(active()).toBe("Item 0");
  });

  it("keeps the cursor when the application renders the same choice again", () => {
    const { rerender } = render(<Combobox options={[...OPTIONS]} value={null} onValueChange={vi.fn()} aria-label="Letter" />);
    const input = screen.getByRole("combobox");
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    const active = input.getAttribute("aria-activedescendant");
    rerender(<Combobox options={[...OPTIONS]} value={null} onValueChange={vi.fn()} aria-label="Letter" />);
    expect(input.getAttribute("aria-activedescendant")).toBe(active);
  });
});

describe("Combobox - an open list with no row", () => {
  it("takes Enter from the form only while a row is there to choose", () => {
    render(<Combobox options={OPTIONS} value={null} onValueChange={vi.fn()} aria-label="Letter" />);
    const input = screen.getByRole("combobox");
    fireEvent.click(input);
    expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(false);
  });

  it("points at nothing and leaves Enter to the form, and Escape stays its own", () => {
    render(<Combobox options={OPTIONS} value={null} onValueChange={vi.fn()} aria-label="Letter" />);
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "zzz" } });
    expect(input.getAttribute("aria-activedescendant")).toBeNull();
    expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(true);
    // A dialog around the field does not close with the list.
    expect(fireEvent.keyDown(input, { key: "Escape" })).toBe(false);
  });
});
