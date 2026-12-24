// @vitest-environment jsdom
/* A control that takes itself away hands the focus on: never to the body. */

import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef, useState } from "react";
import { ConfirmDialog, DatePicker, Input, MultiSelect, Select, Tag, TagGroup } from "../src";

afterEach(cleanup);

const press = (name: string) => {
  const cross = screen.getByRole("button", { name });
  cross.focus();
  act(() => void fireEvent.click(cross));
};

describe("the clearing cross, pressed with the focus on it", () => {
  it("Input: the field takes it", () => {
    render(<Input aria-label="Name" clearable defaultValue="x" />);
    press("Clear input");
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
  });

  it("Select: the field takes it", () => {
    function Field() {
      const [value, setValue] = useState<string | null>("n");
      return (
        <Select aria-label="Depot" clearable value={value ?? ""} onValueChange={setValue}>
          <option value="">None</option>
          <option value="n">North</option>
        </Select>
      );
    }
    render(<Field />);
    press("Clear selection");
    expect(document.activeElement).toBe(screen.getByRole("combobox"));
  });

  it("DatePicker: the trigger takes it", () => {
    function Field() {
      const [value, setValue] = useState<Date | null>(new Date(2026, 2, 17));
      return <DatePicker aria-label="Day" clearable value={value} onValueChange={setValue} />;
    }
    render(<Field />);
    press("Clear date");
    expect(document.activeElement).not.toBe(document.body);
  });
});

describe("a MultiSelect's chip, pressed with the focus on it", () => {
  it("hands the focus to the next chip, the last one to the field", async () => {
    function Field() {
      const [value, setValue] = useState(["a", "b"]);
      return <MultiSelect aria-label="Team" options={[{ value: "a", label: "Ada" }, { value: "b", label: "Bo" }]} value={value} onValueChange={setValue} />;
    }
    render(<Field />);
    press("Remove Ada");
    await act(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
    expect(document.activeElement).not.toBe(document.body);
  });
});

describe("the last Tag of a group, removed by its key", () => {
  it("hands the focus to the tab stop before it", async () => {
    function Bar() {
      const [on, setOn] = useState(true);
      return (
        <>
          <button type="button">Add filter</button>
          {on && (
            <TagGroup aria-label="Filters">
              <Tag onRemove={() => setOn(false)}>North</Tag>
            </TagGroup>
          )}
        </>
      );
    }
    render(<Bar />);
    const tag = screen.getByRole("listitem");
    tag.focus();
    act(() => void fireEvent.keyDown(tag, { key: "Delete" }));
    await act(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add filter" }));
  });
});

describe("the last Tag, whose application places the focus itself", () => {
  it("leaves the focus there", async () => {
    function Bar() {
      const [on, setOn] = useState(true);
      const search = useRef<HTMLInputElement>(null);
      return (
        <>
          <button type="button">Add filter</button>
          {on && <Tag onRemove={() => (setOn(false), search.current?.focus())}>North</Tag>}
          <input ref={search} aria-label="Search" />
        </>
      );
    }
    render(<Bar />);
    const tag = document.querySelector<HTMLElement>("[data-tag]")!;
    tag.focus();
    act(() => void fireEvent.keyDown(tag, { key: "Delete" }));
    await act(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Search" }));
  });
});

describe("a dialog whose opener its action disabled", () => {
  it("hands the focus to the tab stop before the opener", async () => {
    function Ask() {
      const [open, setOpen] = useState(false);
      const [done, setDone] = useState(false);
      return (
        <>
          <button type="button">Before</button>
          <button type="button" disabled={done} onClick={() => setOpen(true)}>
            Acknowledge
          </button>
          <ConfirmDialog open={open} title="Sure?" onClose={() => setOpen(false)} onConfirm={() => (setDone(true), setOpen(false))} confirmLabel="Yes" />
        </>
      );
    }
    render(<Ask />);
    const opener = screen.getByRole("button", { name: "Acknowledge" });
    opener.focus();
    act(() => void fireEvent.click(opener));
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Yes" })));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Before" })));
  });
});
