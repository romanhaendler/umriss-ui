// @vitest-environment jsdom
/* A field after a slip, an undo, a second finger or an answer of the application: the value stays what was meant. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Button, ColorPicker, Combobox, DatePicker, LanguageProvider, NumberInput, RangeSlider, Spinner } from "../src";
import { formatsFor } from "../src/lib/language";

afterEach(cleanup);

describe("NumberInput: the group signs only group", () => {
  const start = (locale: string, value?: number) => {
    const onValueChange = vi.fn();
    render(
      <LanguageProvider formats={formatsFor(locale)}>
        <NumberInput aria-label="v" defaultValue={value} onValueChange={onValueChange} />
      </LanguageProvider>,
    );
    const field = screen.getByRole("textbox") as HTMLInputElement;
    fireEvent.focus(field);
    const type = (text: string) => fireEvent.change(field, { target: { value: text } });
    const paste = (text: string, whole = text) => {
      fireEvent.paste(field, { clipboardData: { getData: () => text } });
      if (field.value !== whole) type(whole);
    };
    return { type, paste, last: () => onValueChange.mock.lastCall?.[0] };
  };

  it("after a sign typed and deleted again", () => {
    const { type, last } = start("en-GB", 1234);
    for (const text of ["1,234,", "1,234", "1,2345"]) type(text);
    expect(last()).toBe(12345);
    cleanup();
    const german = start("de-DE", 1234);
    for (const text of ["1.234.", "1.234", "1.2345"]) german.type(text);
    expect(german.last()).toBe(12345);
  });

  it("after a grouped number was pasted", () => {
    const { type, paste, last } = start("en-GB");
    paste("12,345");
    type("12,34");
    expect(last()).toBe(1234);
  });

  it("after a paste was undone, and after the field's own text was pasted over itself", async () => {
    const { type, paste, last } = start("en-GB", 1234);
    paste("1,5");
    expect(last()).toBe(1.5);
    type("1,234");
    type("1,2345");
    expect(last()).toBe(12345);
    cleanup();
    const same = start("en-GB", 1234);
    same.paste("1,234");
    await act(() => new Promise((done) => setTimeout(done, 0)));
    same.type("1,2345");
    expect(same.last()).toBe(12345);
  });
});

describe("Combobox: a label typed in full", () => {
  const leave = (labels: string[], chosen: string | null, text: string) => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="c" options={labels.map((label, i) => ({ value: `${i}`, label }))} defaultValue={chosen} onValueChange={onValueChange} />);
    const field = screen.getByRole("combobox");
    fireEvent.change(field, { target: { value: text } });
    fireEvent.blur(field);
    cleanup();
    return onValueChange.mock.calls.map(([value]) => value as string);
  };
  it("is the option of that very name, and none where only case tells several apart", () => {
    expect(leave(["Müller", "Muller"], "1", "Müller")).toEqual(["0"]);
    expect(leave(["mW", "MW"], null, "MW")).toEqual(["1"]);
    expect(leave(["mW", "MW"], null, "mw")).toEqual([]);
    expect(leave(["Oslo", "Bergen"], null, "oslo")).toEqual(["0"]);
    expect(leave(["Same", "Same"], "1", "Same")).toEqual([]);
  });
});

it("ColorPicker leaves alone a colour the application set while something else was typed", () => {
  const onValueChange = vi.fn();
  const picker = (value: string | null) => <ColorPicker aria-label="c" value={value} onValueChange={onValueChange} />;
  const { rerender } = render(picker(null));
  fireEvent.click(screen.getByRole("button", { name: /^c/ }));
  const hex = () => screen.getAllByRole("textbox")[0]!;
  fireEvent.change(hex(), { target: { value: "junk" } });
  rerender(picker("#00ff00"));
  fireEvent.blur(hex());
  expect(onValueChange).not.toHaveBeenCalled();
});

describe("RangeSlider, on its track", () => {
  const setup = (props: object) => {
    const onValueChange = vi.fn();
    render(<RangeSlider aria-label="r" defaultValue={[20, 70]} onValueChange={onValueChange} {...props} />);
    const low = screen.getAllByRole("slider")[0]!;
    const track = low.parentElement!;
    track.getBoundingClientRect = () => ({ left: 0, width: 114, top: 0, height: 24, right: 114, bottom: 24, x: 0, y: 0, toJSON: () => "" });
    const point = (type: string, pointerId: number, at: number) =>
      fireEvent(track, Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 7 + at, button: 0 }), { pointerId, pointerType: "touch" }));
    return { point, onValueChange };
  };

  it("two fingers move both thumbs", () => {
    const { point, onValueChange } = setup({});
    point("pointerdown", 1, 20);
    point("pointerdown", 2, 70);
    point("pointermove", 1, 10);
    point("pointermove", 2, 85);
    point("pointermove", 1, 5);
    expect(onValueChange.mock.calls.map(([v]) => v as unknown)).toEqual([[10, 70], [10, 85], [5, 85]]);
  });

  it("a caller reads the value off the event, and a slider disabled meanwhile stands still", () => {
    const seen: string[] = [];
    const read = (event: { currentTarget: HTMLInputElement }) => seen.push(event.currentTarget.value);
    const { point } = setup({ onPointerDown: read, onPointerUp: read });
    point("pointerdown", 1, 20);
    point("pointermove", 1, 35);
    point("pointerup", 1, 35);
    expect(seen).toEqual(["20", "35"]);
    cleanup();
    const saving = vi.fn();
    const slider = (disabled: boolean) => <RangeSlider aria-label="r" value={[20, 70]} onValueChange={saving} disabled={disabled} />;
    const { rerender } = render(slider(false));
    const track = screen.getAllByRole("slider")[0]!.parentElement!;
    const move = (type: string, x: number) => fireEvent(track, Object.assign(new MouseEvent(type, { bubbles: true, clientX: x }), { pointerId: 1, pointerType: "mouse" }));
    move("pointerdown", 40);
    const before = saving.mock.calls.length;
    rerender(slider(true));
    move("pointermove", 60);
    rerender(slider(false));
    move("pointermove", 80);
    expect(saving.mock.calls.length).toBe(before);
  });
});

it("DatePicker does not take the typed date on the way to the month's list", () => {
  const onValueChange = vi.fn();
  render(<DatePicker aria-label="d" onValueChange={onValueChange} />);
  fireEvent.click(screen.getByRole("button", { name: /^d/ }));
  const typed = screen.getByRole("textbox");
  act(() => typed.focus());
  fireEvent.change(typed, { target: { value: "01/02/2026" } });
  const month = screen.getAllByRole("combobox")[0]!;
  fireEvent.mouseDown(month);
  act(() => month.focus());
  expect(onValueChange).not.toHaveBeenCalled();
  act(() => typed.focus());
  act(() => typed.blur());
  expect(onValueChange).toHaveBeenCalledTimes(1);
});

it("a loading button's text stays the caller's, and a spinner by itself says its word", async () => {
  render(<Button loading>Save</Button>);
  render(<Spinner />);
  // The status stands empty first: what is put into it then is spoken.
  expect(screen.getAllByRole("status").map((one) => one.textContent)).toEqual(screen.getAllByRole("status").map(() => ""));
  await act(() => new Promise((done) => setTimeout(done, 200)));
  const button = screen.getByRole("button", { name: "Loading Save" });
  expect(button.textContent).toBe("Save");
  expect(screen.getAllByRole("status").map((one) => one.textContent)).toContain("Loading");
});
