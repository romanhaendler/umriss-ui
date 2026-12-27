// @vitest-environment jsdom
/* Escape ends an untouched draft and nothing more; a double-click on the bar's
   button is one click. */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useDashboard } from "../src";

function Harness({ onDraftChange }: { onDraftChange?: (open: boolean) => void }) {
  const { Dashboard, WidgetType } = useDashboard({
    defaultView: { widgets: [{ id: "a", type: "one", size: "small", options: {} }, { id: "b", type: "one", size: "small", options: {} }] },
    onDraftChange,
  });
  return (
    <Dashboard aria-label="Start">
      <WidgetType name="one" label="One" sentence="One." sizes={{ small: { columns: 3, rows: 2 } }} start="small" defaultOptions={{}}>
        {() => <span>1</span>}
      </WidgetType>
    </Dashboard>
  );
}

const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => fireEvent.click(button(name));
const head = () => screen.getByRole("group", { name: /place 1 of 2/ });
const editing = () => screen.queryByRole("button", { name: "Done" }) !== null;

describe("Escape in the editing mode", () => {
  it("keeps a draft with changes, and keeps the key from what stands around", () => {
    render(<Harness />);
    press("Edit");
    fireEvent.keyDown(head(), { key: "End" });
    expect(fireEvent.keyDown(button("Undo"), { key: "Escape" })).toBe(false);
    expect(editing()).toBe(true);
    /* Undone to the start there is still a step to redo. */
    press("Undo");
    fireEvent.keyDown(button("Redo"), { key: "Escape" });
    expect(editing()).toBe(true);
  });

  it("ends an untouched draft, inside a dialog of the application's too", () => {
    render(
      <div role="dialog" aria-label="Board">
        <Harness />
      </div>,
    );
    press("Edit");
    expect(fireEvent.keyDown(button("Add widget"), { key: "Escape" })).toBe(false);
    expect(editing()).toBe(false);
  });
});

describe("a double-click", () => {
  it("on Edit enters the mode and stays; on Done leaves it and stays out", () => {
    const onDraftChange = vi.fn();
    render(<Harness onDraftChange={onDraftChange} />);
    fireEvent.click(button("Edit"), { detail: 1 });
    fireEvent.click(button("Done"), { detail: 2 });
    expect(editing()).toBe(true);
    fireEvent.click(button("Done"), { detail: 1 });
    fireEvent.click(button("Edit"), { detail: 2 });
    expect(editing()).toBe(false);
    expect(onDraftChange.mock.calls).toEqual([[true], [false]]);
  });
});
