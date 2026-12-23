// @vitest-environment jsdom
/* Faults of the panels, pickers and dialogs. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Modal, ModalHeader } from "../src/components/Modal";
import { Combobox } from "../src/components/Combobox";
import { DateRangePicker, DateTimeRangePicker, DatePicker } from "../src/components/DatePicker";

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

/* A browser does not let a second Escape without user activation be prevented:
   it closes the dialog itself. */
describe("Modal - closed by the browser while open stays true", () => {
  it("is shown again", async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose}>
        <ModalHeader title="Unsaved" />
      </Modal>,
    );
    const dialog = document.querySelector("dialog")!;
    await act(async () => dialog.close());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(true);
    expect(screen.getByRole("heading", { name: "Unsaved" })).toBeTruthy();
  });
});

describe.each([
  ["DateRangePicker", DateRangePicker, "31/10/2026 – 02/11/2026"],
  ["DateTimeRangePicker", DateTimeRangePicker, /31\/10\/2026/],
] as const)("%s - a year forward or back", (_name, Picker, name) => {
  const value = { from: new Date(2026, 9, 31), to: new Date(2026, 10, 2) };
  const focused = () => document.activeElement as HTMLElement;

  it.each([["PageDown"], ["PageUp"]])("keeps the focus on a day after Shift+%s from either month", (key) => {
    render(<Picker defaultValue={value} />);
    fireEvent.click(screen.getByRole("button", { name }));
    // Into the right-hand month, and back again from there.
    for (const press of [key, key === "PageDown" ? "PageUp" : "PageDown", key]) {
      fireEvent.keyDown(focused(), { key: press, shiftKey: true });
      expect(focused().getAttribute("data-active")).toBe("true");
    }
  });
});
