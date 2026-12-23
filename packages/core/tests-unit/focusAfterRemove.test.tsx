// @vitest-environment jsdom
/* A control that takes itself away hands the focus on: never to the body. */

import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { DatePicker, Input, MultiSelect, Select, Tag, TagGroup } from "../src";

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
