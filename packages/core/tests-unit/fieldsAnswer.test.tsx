// @vitest-environment jsdom
/* What a field shows when its value is no option, when a chosen value is locked, and when its list
   has nothing in it. */

import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Select } from "../src/components/Select";
import { MultiSelect } from "../src/components/MultiSelect";
import { Combobox } from "../src/components/Combobox";

const select = () => screen.getByRole("combobox") as HTMLSelectElement;
const shown = () => select().selectedOptions[0]?.textContent ?? "";

const AB = (
  <>
    <option value="a">Alpha</option>
    <option value="b">Beta</option>
  </>
);

/** The first option, chosen in the field's own list. */
const chooseInList = async (label: string) => {
  fireEvent.pointerDown(select(), { pointerType: "mouse", button: 0 });
  fireEvent.mouseDown(select(), { button: 0 });
  await act(async () => {
    fireEvent.click([...document.querySelectorAll('[role="listbox"] [role="option"]')].find((o) => o.textContent === label)!);
  });
};

describe("Select - a value that is no option", () => {
  it.each([null, "gone"])("leaves the field empty for %s, and every choice reports", async (value) => {
    const onChange = vi.fn();
    render(
      <form>
        <Select aria-label="L" name="l" required value={value} onValueChange={onChange}>
          {AB}
        </Select>
      </form>,
    );
    expect(select().selectedIndex).toBe(-1);
    expect(select().validity.valueMissing).toBe(true);
    await chooseInList("Alpha");
    expect(onChange).toHaveBeenCalledWith("a");
    // Not taken over: the field is empty again, not showing some other option.
    expect(select().selectedIndex).toBe(-1);
  });

  it("shows the value once its option arrives, and empties when it leaves", () => {
    const view = (options: string[]) => (
      <Select aria-label="L" value="b" onValueChange={vi.fn()}>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </Select>
    );
    const { rerender } = render(view([]));
    rerender(view(["a"]));
    expect(shown()).toBe("");
    rerender(view(["a", "b"]));
    expect(shown()).toBe("b");
    rerender(view(["a"]));
    expect(shown()).toBe("");
  });

  it("uncontrolled: a defaultValue waits for its option", () => {
    const view = (options: string[]) => (
      <Select aria-label="L" defaultValue="b">
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </Select>
    );
    const { rerender } = render(view(["a"]));
    expect(shown()).toBe("");
    rerender(view(["a", "b"]));
    expect(shown()).toBe("b");
  });

  it("uncontrolled: a choice made meanwhile is not overwritten", () => {
    const view = (options: string[]) => (
      <Select aria-label="L" defaultValue="b">
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </Select>
    );
    const { rerender } = render(view(["a"]));
    fireEvent.change(select(), { target: { value: "a" } });
    rerender(view(["a", "b"]));
    expect(shown()).toBe("a");
  });
});

describe("MultiSelect - a chosen value whose option is disabled", () => {
  const options = [
    { value: "a", label: "Alpha" },
    { value: "c", label: "Locked", disabled: true },
  ];

  it("keeps it against a click, a key and Backspace; Backspace takes the last removable one", () => {
    const onChange = vi.fn();
    render(<MultiSelect options={options} value={["a", "c"]} onValueChange={onChange} aria-label="Letters" />);
    const chip = screen.getByRole("button", { name: "Locked" });
    expect(chip.getAttribute("aria-disabled")).toBe("true");
    expect(chip.querySelector("svg")).toBeNull();
    fireEvent.click(chip);
    fireEvent.keyDown(chip, { key: "Delete" });
    fireEvent.keyDown(chip, { key: "Backspace" });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole("button", { name: "Letters" }), { key: "Backspace" });
    expect(onChange).toHaveBeenCalledWith(["c"]);
  });
});

describe("A list with nothing in it", () => {
  const listText = () => document.querySelector('[role="listbox"], [role="group"][aria-label="Options"]')!.textContent;

  it("Combobox says so, and 'No matches' only after a search", () => {
    render(<Combobox options={[]} aria-label="L" />);
    fireEvent.click(screen.getByRole("combobox"));
    expect(listText()).toBe("No options");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "x" } });
    expect(listText()).toBe("No matches");
  });

  it("MultiSelect", () => {
    render(<MultiSelect options={[]} aria-label="L" />);
    fireEvent.click(screen.getByRole("button", { name: "L" }));
    expect(listText()).toBe("No options");
    fireEvent.change(screen.getByRole("textbox", { name: "Search options" }), { target: { value: "x" } });
    expect(listText()).toBe("No matches");
  });

  it("Select", () => {
    render(<Select aria-label="L" />);
    fireEvent.keyDown(select(), { key: "ArrowDown" });
    expect(listText()).toBe("No options");
  });
});
