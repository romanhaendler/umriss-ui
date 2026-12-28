// @vitest-environment jsdom
/* Combobox and MultiSelect where the list is not what was typed for: read-only,
   still loading, typed text that names nothing or all of an option, options
   that leave. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Combobox, MultiSelect } from "../src";

afterEach(cleanup);

const options = [{ value: "a", label: "Aachen" }, { value: "z", label: "Zürich" }, { value: "x", label: "Basel", disabled: true }];
const combo = () => screen.getByRole("combobox") as HTMLInputElement;
const type = (text: string) => fireEvent.change(combo(), { target: { value: text } });

describe("Combobox readOnly", () => {
  it("opens nothing, clears nothing", () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="c" readOnly clearable options={options} defaultValue="a" onValueChange={onValueChange} />);
    fireEvent.click(combo());
    fireEvent.keyDown(combo(), { key: "ArrowDown" });
    fireEvent.click(document.querySelector('[aria-hidden="true"]')!);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(combo().readOnly).toBe(true);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("Combobox while loading", () => {
  it("takes no row of the old list on Enter", () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="c" filter={false} loading options={options} onValueChange={onValueChange} />);
    type("zug");
    expect(combo().getAttribute("aria-activedescendant")).toBeNull();
    const prevented = !fireEvent.keyDown(combo(), { key: "Enter" });
    expect(prevented).toBe(true);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(combo().value).toBe("zug");
  });
});

describe("Combobox with text that names no row", () => {
  it("Enter closes the list and does not submit a required field", () => {
    render(<form><Combobox aria-label="c" {...{ required: true }} options={options} /></form>);
    type("zzz");
    expect(fireEvent.keyDown(combo(), { key: "Enter" })).toBe(false);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(combo().value).toBe("");
  });
});

describe("Combobox left with a label typed in full", () => {
  it("takes it, case and accents aside", () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="c" options={options} onValueChange={onValueChange} />);
    type("zurich ");
    fireEvent.blur(combo());
    expect(onValueChange.mock.calls).toEqual([["z"]]);
    expect(combo().value).toBe("Zürich");
  });

  it("takes neither a part, nor a disabled option, nor what Escape dropped", () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="c" options={options} onValueChange={onValueChange} />);
    for (const text of ["Aach", "Basel"]) {
      type(text);
      fireEvent.blur(combo());
    }
    type("Aachen");
    fireEvent.keyDown(combo(), { key: "Escape" });
    fireEvent.blur(combo());
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("MultiSelect whose focused option leaves", () => {
  const rows = [{ value: "a", label: "A" }, { value: "b", label: "B" }, { value: "c", label: "C" }];

  it("keeps the focus in the panel", async () => {
    const { rerender } = render(<MultiSelect aria-label="m" options={rows} />);
    fireEvent.click(screen.getByRole("button", { name: "m" }));
    act(() => screen.getByRole("option", { name: "C" }).focus());
    await act(async () => rerender(<MultiSelect aria-label="m" options={rows.slice(0, 1)} />));
    expect(document.activeElement).toBe(screen.getByRole("option", { name: "A" }));
    await act(async () => rerender(<MultiSelect aria-label="m" options={[]} />));
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
  });
});
