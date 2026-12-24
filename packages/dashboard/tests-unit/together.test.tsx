// @vitest-environment jsdom
/* What two features do to each other in the editing mode: a form with state of
   its own, a permission that goes, a type that comes, a reset of what is
   already reset. */

import { afterEach, expect, it, vi } from "vitest";
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { HeadingType, useDashboard } from "../src";
import type { DashboardParts, DashboardView, WidgetFormProps } from "../src";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const VIEW: DashboardView = {
  widgets: [
    { id: "chart-1", type: "chart", size: "small", options: undefined },
    { id: "note-1", type: "note", size: "small", options: { text: "Shift" } },
    { id: "heading-1", type: "heading", size: "full", options: { text: "Dock" } },
  ],
};
const SIZES = { small: { columns: 3, rows: 2 } };

function NoteForm({ options, change }: WidgetFormProps<{ text: string }>) {
  const [draft, setDraft] = useState(options.text);
  return <input aria-label="Text" value={draft} onChange={(event) => { setDraft(event.target.value); change({ text: event.target.value }); }} />;
}

let parts: DashboardParts;
const capture = (given: DashboardParts) => {
  parts = given;
};
function Screen({ allowEdit, charts = true, onViewChange }: { allowEdit?: boolean; charts?: boolean; onViewChange?: (view: DashboardView) => void }) {
  const given = useDashboard({ defaultView: VIEW, allowEdit, onViewChange });
  capture(given);
  const { Dashboard, WidgetType } = given;
  return (
    <Dashboard>
      {charts && <WidgetType name="chart" label="Chart" sentence="" sizes={SIZES} start="small" defaultOptions={undefined}>{() => null}</WidgetType>}
      <WidgetType name="note" label="Note" sentence="" sizes={SIZES} start="small" defaultOptions={{ text: "" }} form={NoteForm}>{({ options }) => <p>{options.text}</p>}</WidgetType>
      <HeadingType />
    </Dashboard>
  );
}
const press = (name: string | RegExp, role = "button") => fireEvent.click(screen.getByRole(role, { name }));

it("opens an options form that has hooks of its own, and the heading's, without a word from React", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  render(<Screen />);
  press("Edit");
  press("Actions for Dock");
  press("Options", "menuitem");
  expect(screen.getByRole("dialog", { name: "Options" }).querySelector("input")!.value).toBe("Dock");
  press("Actions for Note");
  press("Options", "menuitem");
  const field = screen.getByLabelText<HTMLInputElement>("Text");
  field.focus();
  fireEvent.change(field, { target: { value: "Night" } });
  expect(screen.getByLabelText("Text")).toBe(field);
  expect(document.activeElement).toBe(field);
  expect(screen.getByText("Night")).toBeTruthy();
  expect(error).not.toHaveBeenCalled();
});

it("keeps the bar of a draft whose permission goes, and takes it away with the mode", () => {
  const onViewChange = vi.fn();
  const { rerender } = render(<Screen onViewChange={onViewChange} />);
  press("Edit");
  fireEvent.keyDown(screen.getByRole("group", { name: /^Dock/ }), { key: "Home" });
  rerender(<Screen allowEdit={false} onViewChange={onViewChange} />);
  press("Done");
  expect(onViewChange).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("button", { name: /Edit|Done/ })).toBeNull();
});

it("keeps the focus in the dashboard when a draft without permission is left", () => {
  const { rerender } = render(<Screen />);
  press("Edit");
  rerender(<Screen allowEdit={false} />);
  screen.getByRole("button", { name: "Cancel" }).focus();
  press("Cancel");
  expect(document.activeElement).not.toBe(document.body);
});

it("reports nothing when a type arrives in a draft nobody changed", () => {
  const onViewChange = vi.fn();
  const { rerender } = render(<Screen charts={false} onViewChange={onViewChange} />);
  press("Edit");
  rerender(<Screen onViewChange={onViewChange} />);
  press("Done");
  expect(onViewChange).not.toHaveBeenCalled();
  expect(parts.view).toEqual(VIEW);
});

it("makes no step of a reset of the default arrangement", () => {
  render(<Screen />);
  press("Edit");
  act(() => parts.reset());
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Undo" }).disabled).toBe(true);
});
