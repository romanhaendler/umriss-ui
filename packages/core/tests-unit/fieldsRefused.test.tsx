// @vitest-environment jsdom
/* A field reports only what its reader chose, and what it refuses or cannot do it leaves as it was. */

import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ColorPicker, Combobox, DatePicker, FileInput, FormField, MultiSelect, NumberInput, RangeSlider, Select, Slider } from "../src";

const input = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const type = (field: HTMLInputElement, value: string) => fireEvent.change(field, { target: { value } });

describe("DatePicker: a date typed in the panel", () => {
  const open = (onValueChange: (date: Date | null) => void) => {
    render(<DatePicker aria-label="d" clearable onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole("button", { name: "d" }));
    act(() => input("Type a date").focus());
    type(input("Type a date"), "01/02/2026");
  };

  it.each(["Today", "Sunday, 8 February 2026"])("is not reported on the way to %s", (name) => {
    const onValueChange = vi.fn();
    open(onValueChange);
    // Cancelled, the press leaves the focus and with it the typed text where they are: no blur, no report.
    const key = screen.getByRole("button", { name });
    expect(fireEvent.mouseDown(key)).toBe(false);
    fireEvent.click(key);
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });
});

describe("ColorPicker: the hex field", () => {
  const open = (start: string | null) => {
    const onValueChange = vi.fn();
    render(<ColorPicker aria-label="c" defaultValue={start} swatches={[{ name: "Red", value: "#ff0000" }]} onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole("button", { name: "c" }));
    act(() => input("Hex").focus());
    return onValueChange;
  };
  const refuse = () => {
    type(input("Hex"), "junk");
    fireEvent.blur(input("Hex"));
    expect(input("Hex").getAttribute("aria-invalid")).toBe("true");
  };

  it.each([
    ["a swatch", () => fireEvent.click(screen.getByRole("button", { name: "Red" }))],
    ["the strip", () => fireEvent.keyDown(screen.getByRole("slider", { name: "Hue" }), { key: "ArrowRight" })],
    ["a channel", () => type(input("Red"), "200")],
  ])("drops a refused text when %s gives a colour", (_, pick) => {
    open("#2563eb");
    refuse();
    pick();
    expect(input("Hex").getAttribute("aria-invalid")).toBeNull();
    expect(input("Hex").value).toMatch(/^#[0-9a-f]{6}$/);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("takes back the six digits of a refused colour in a field that was empty", () => {
    const onValueChange = open(null);
    for (const text of ["2563eb", "2563eb8", "2563eb80"]) type(input("Hex"), text);
    fireEvent.keyDown(input("Hex"), { key: "Enter" });
    expect(onValueChange.mock.calls).toEqual([["#2563eb"], [null]]);
    expect(input("Hex").value).toBe("2563eb80");
    expect(input("Hex").getAttribute("aria-invalid")).toBe("true");
  });
});

it("NumberInput puts its number back when composed text is none", () => {
  const onValueChange = vi.fn();
  render(<NumberInput aria-label="n" defaultValue={12} onValueChange={onValueChange} />);
  const field = input("n");
  act(() => field.focus());
  fireEvent.compositionStart(field);
  fireEvent.input(field, { target: { value: "12か" }, isComposing: true });
  fireEvent.compositionEnd(field, { data: "か" });
  expect(field.value).toBe("12");
  expect(onValueChange).not.toHaveBeenCalled();
});

it("MultiSelect says that it is required", () => {
  render(
    <FormField label="Sites" required>
      <MultiSelect options={[{ value: "a", label: "A" }]} />
    </FormField>,
  );
  const ids = screen.getByRole("button", { name: /Sites/ }).getAttribute("aria-describedby")!.split(" ");
  expect(ids.map((id) => document.getElementById(id)?.textContent)).toContain("Required");
});

it("MultiSelect measures its counter in the notation it writes it in", () => {
  const options = Array.from({ length: 1200 }, (_, i) => ({ value: String(i), label: `Site ${i}` }));
  const { container } = render(<MultiSelect options={options} defaultValue={options.map((each) => each.value)} />);
  expect(container.textContent).toContain("+1,200");
  expect(container.textContent).not.toContain("+1200");
});

it("Combobox keeps the chosen one of two options with the same label", () => {
  const onValueChange = vi.fn();
  render(
    <Combobox aria-label="c" options={[{ value: "a", label: "Same" }, { value: "b", label: "Same" }]} defaultValue="b" onValueChange={onValueChange} />,
  );
  const field = screen.getByRole("combobox") as HTMLInputElement;
  act(() => field.focus());
  type(field, "Samex");
  type(field, "Same");
  act(() => field.blur());
  expect(onValueChange).not.toHaveBeenCalled();
});

it("Select's reset returns to a default whose option arrived late", async () => {
  const field = (late: boolean) => (
    <form>
      <Select aria-label="s" defaultValue="b">
        <option value="a">a</option>
        {late && <option value="b">b</option>}
      </Select>
    </form>
  );
  const { rerender } = render(field(false));
  rerender(field(true));
  const select = screen.getByRole("combobox") as HTMLSelectElement;
  expect(select.value).toBe("b");
  await act(async () => {
    select.form!.reset();
    await new Promise((done) => setTimeout(done));
  });
  expect(select.value).toBe("b");
});

it("RangeSlider in a disabled fieldset ignores a press on its track", () => {
  const onValueChange = vi.fn();
  render(
    <fieldset disabled>
      <RangeSlider defaultValue={[40, 60]} onValueChange={onValueChange} />
    </fieldset>,
  );
  // jsdom has no PointerEvent, and a plain event has no `button`.
  fireEvent(screen.getAllByRole("slider")[0]!.parentElement!, new MouseEvent("pointerdown", { bubbles: true, button: 0 }));
  expect(onValueChange).not.toHaveBeenCalled();
});

it("Slider builds one observer for its marks, however often it renders", () => {
  let observers = 0;
  const real = window.ResizeObserver;
  window.ResizeObserver = class {
    constructor() {
      observers++;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  render(<Slider aria-label="s" marks={[{ value: 0, label: "a" }, { value: 100, label: "b" }]} />);
  for (let step = 1; step <= 5; step++) fireEvent.change(screen.getByRole("slider"), { target: { value: String(step) } });
  window.ResizeObserver = real;
  expect(observers).toBe(1);
});

it("FileInput takes a new file into a list that holds one file twice", () => {
  const file = (name: string) => new File(["x"], name, { lastModified: 1 });
  const a = file("a");
  const onValueChange = vi.fn();
  render(<FileInput multiple aria-label="f" value={[a, a]} onValueChange={onValueChange} />);
  fireEvent.drop(screen.getByLabelText("f").closest("div")!, { dataTransfer: { files: [file("b")], types: ["Files"] } });
  expect(onValueChange).toHaveBeenCalledTimes(1);
});
