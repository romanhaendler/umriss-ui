// @vitest-environment jsdom
/* Faults of the panels, pickers and dialogs. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Modal, ModalHeader } from "../src/components/Modal";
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
