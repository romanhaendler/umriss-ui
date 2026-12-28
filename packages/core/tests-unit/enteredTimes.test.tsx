// @vitest-environment jsdom
/* What a person types or pastes into a time, a date or a colour is taken as it was meant, or refused where it can be
   seen - never turned into something else without a word. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ColorPicker, DatePicker, FormField, TimeInput } from "../src";

afterEach(() => vi.useRealTimers());

const spin = (name: string) => screen.getByRole("spinbutton", { name }) as HTMLInputElement;
const times = () => screen.getAllByRole("spinbutton").map((field) => (field as HTMLInputElement).value);
/* One key at a time, into whatever holds the focus, as a keyboard does it. */
const type = (keys: string) => {
  for (const key of keys) {
    const field = document.activeElement as HTMLInputElement;
    act(() => void fireEvent.input(field, { target: { value: field.value + key }, data: key, inputType: "insertText" }));
  }
};
const from = (name = "Hour") => act(() => spin(name).focus());

describe("TimeInput, typed", () => {
  it.each([
    ["9:30", ["09", "30"]],
    ["930", ["09", "30"]],
    ["1:5", ["01", "5"]],
    ["14:30", ["14", "30"]],
    ["1145", ["11", "45"]],
    ["245", ["02", "45"]],
    ["9.30", ["09", "30"]],
    ["14305", ["14", "30"]],
    ["１４：３０", ["14", "30"]],
  ])("%s", (keys, shown) => {
    render(<TimeInput aria-label="Start" />);
    from();
    type(keys);
    expect(times()).toEqual(shown);
  });

  it.each([["24:00"], ["14:75"]])("%s is refused: marked, and not reported as another time", (keys) => {
    const onValueChange = vi.fn();
    render(<TimeInput aria-label="Start" onValueChange={onValueChange} />);
    from();
    type(keys);
    const refused = screen.getAllByRole("spinbutton").filter((field) => field.getAttribute("aria-invalid") === "true");
    expect(refused).toHaveLength(1);
    expect((refused[0] as HTMLInputElement).value).toBe(keys === "24:00" ? "24" : "75");
    for (const [time] of onValueChange.mock.calls) expect(["23:00", "14:59", "02:40"]).not.toContain(time);
    act(() => (document.activeElement as HTMLElement).blur());
    expect(refused[0]!.getAttribute("aria-invalid")).toBe("true");
  });

  it("leaves a field that was empty empty after a refused hour", () => {
    const onValueChange = vi.fn();
    render(<TimeInput aria-label="Start" name="start" onValueChange={onValueChange} />);
    from();
    type("24:00");
    act(() => (document.activeElement as HTMLElement).blur());
    expect(onValueChange.mock.calls.at(-1)?.[0] ?? null).toBeNull();
  });
});

describe("TimeInput, pasted", () => {
  const paste = (text: string, field = "Hour") => fireEvent.paste(spin(field), { clipboardData: { getData: () => text } });

  it.each([
    ["14:30", "14:30"],
    ["1430", "14:30"],
    ["2:30 PM", "14:30"],
    ["12:05 a.m.", "00:05"],
    ["2pm", "14:00"],
    ["14.30 Uhr", "14:30"],
    ["2026-03-01T14:30", "14:30"],
    ["01.03.2026, 14:30", "14:30"],
    ["14:30:15", "14:30"],
  ])("fills every part from %s", (text, value) => {
    const onValueChange = vi.fn();
    render(<TimeInput aria-label="Start" defaultValue="07:00" onValueChange={onValueChange} />);
    paste(text, "Minute");
    expect(onValueChange.mock.calls).toEqual([[value]]);
    expect(times()).toEqual(value.split(":"));
  });

  it.each(["24:00", "14:75", "13:00 PM", "2026-03-01T14:30Z", "99", "half past two"])("refuses %s whole", (text) => {
    const onValueChange = vi.fn();
    render(<TimeInput aria-label="Start" defaultValue="07:00" onValueChange={onValueChange} />);
    paste(text);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(times()).toEqual(["07", "00"]);
    expect(spin("Hour").getAttribute("aria-invalid")).toBe("true");
  });
});

describe("DatePicker, a typed date", () => {
  const open = () => {
    fireEvent.click(screen.getByRole("button", { name: /date|datum/i }));
    return screen.getByRole("textbox", { name: "Type a date" }) as HTMLInputElement;
  };
  const set = (field: HTMLInputElement, text: string) => act(() => void (field.focus(), fireEvent.change(field, { target: { value: text } })));

  it("is taken when the field is left", () => {
    const onValueChange = vi.fn();
    render(<DatePicker onValueChange={onValueChange} />);
    const field = open();
    set(field, "01/02/2026");
    act(() => field.blur());
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("is marked where the focus goes on from a text that is no date", () => {
    render(<DatePicker />);
    const field = open();
    set(field, "31/02/2026");
    expect(field.getAttribute("aria-invalid")).not.toBe("true");
    act(() => void fireEvent.keyDown(field, { key: "Tab" }));
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe("Not a valid date");
  });

  it("is said to be none when the panel closes over it", async () => {
    render(<><DatePicker /><button type="button">Elsewhere</button></>);
    set(open(), "31/02/2026");
    act(() => void fireEvent.mouseDown(screen.getByText("Elsewhere")));
    expect(screen.queryByRole("textbox", { name: "Type a date" })).toBeNull();
    await waitFor(() => expect(document.querySelector("[data-umriss-announcer]")?.textContent).toBe("Not a valid date"));
  });

  it("is dropped by Escape", () => {
    const onValueChange = vi.fn();
    render(<DatePicker onValueChange={onValueChange} />);
    const field = open();
    set(field, "01/02/2026");
    act(() => void fireEvent.keyDown(field, { key: "Escape" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("moves the calendar at a year of four digits only, and back when the text turns out wrong", () => {
    vi.useFakeTimers({ now: new Date(2026, 5, 15), toFake: ["Date"] });
    // Bounds keep the year list short: two hundred options are slow to draw and to search.
    render(<DatePicker min={new Date(2015, 0, 1)} max={new Date(2030, 11, 31)} />);
    const field = open();
    const shownYear = () => document.querySelector<HTMLSelectElement>('select[aria-label="Year"]')!.value;
    set(field, "29/02/20");
    expect(shownYear()).toBe("2026");
    set(field, "1/1/2029");
    expect(shownYear()).toBe("2029");
    set(field, "1/1/20299");
    expect(shownYear()).toBe("2026");
  });

  it("does not read the year 0026 as another one", () => {
    const onValueChange = vi.fn();
    render(<DatePicker onValueChange={onValueChange} />);
    const field = open();
    set(field, "01/02/0026");
    act(() => void fireEvent.keyDown(field, { key: "Enter" }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Not a valid date");
  });

  it("takes the day of the click for Today, though the panel was opened before midnight", () => {
    vi.useFakeTimers({ now: new Date(2026, 2, 28, 23, 59), toFake: ["Date"] });
    const onValueChange = vi.fn();
    render(<DatePicker onValueChange={onValueChange} />);
    open();
    vi.setSystemTime(new Date(2026, 2, 29, 0, 5));
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(onValueChange).toHaveBeenCalledWith(new Date(2026, 2, 29));
  });
});

describe("A required picker", () => {
  it("says so in its description", () => {
    render(
      <FormField label="Due" required>
        <DatePicker />
      </FormField>,
    );
    const trigger = screen.getByRole("button", { name: /Due/ });
    const said = trigger.getAttribute("aria-describedby")!.split(" ").map((id) => document.getElementById(id)?.textContent);
    expect(said).toContain("Required");
  });
});

describe("ColorPicker, the hex field", () => {
  const open = (onValueChange = vi.fn()) => {
    render(<ColorPicker aria-label="Colour" defaultValue="#112233" onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Colour" }));
    return screen.getByRole("textbox", { name: "Hex" }) as HTMLInputElement;
  };
  const enter = (field: HTMLInputElement, text: string) => {
    for (let i = 1; i <= text.length; i++) fireEvent.change(field, { target: { value: text.slice(0, i) } });
    fireEvent.keyDown(field, { key: "Enter" });
  };

  it.each(["rgb(1,2,3)", "rgb(1 2 3)", "#010203ff"])("reads %s", (text) => {
    const onValueChange = vi.fn();
    const field = open(onValueChange);
    enter(field, text);
    expect(onValueChange).toHaveBeenLastCalledWith("#010203");
    expect(field.value).toBe("#010203");
  });

  it.each(["2563eb80", "red", "12", "rgb(300,0,0)"])("keeps %s in the field, marked and said", (text) => {
    const onValueChange = vi.fn();
    const field = open(onValueChange);
    enter(field, text);
    fireEvent.blur(field);
    expect(field.value).toBe(text);
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe("Not a colour");
    expect(onValueChange.mock.calls.at(-1)?.[0] ?? "#112233").toBe("#112233");
  });
});
