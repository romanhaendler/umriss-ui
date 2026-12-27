// @vitest-environment jsdom
/* What a person enters stays what they meant: a refused drop, an erased time,
   a typed group separator, a second choice of files. */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { DateRangePicker, DateTimePicker, FileInput, NumberInput, Slider, TimeInput } from "../src";
import { isReadable } from "../src/components/NumberInput/number";

const file = (name: string, text = "x") => new File([text], name, { lastModified: 1 });
const drop = (files: File[]) => fireEvent.drop(document.querySelector("input[type=file]")!, { dataTransfer: { files, types: ["Files"] } });
const listed = () => within(screen.getByRole("list")).getAllByRole("listitem").map((item) => item.firstElementChild!.textContent);

describe("FileInput", () => {
  it("takes no drop in a disabled fieldset", () => {
    const onValueChange = vi.fn();
    render(<fieldset disabled><FileInput aria-label="f" onValueChange={onValueChange} /></fieldset>);
    drop([file("a")]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("adds a further choice to the files with `multiple`, each file once", () => {
    const onValueChange = vi.fn();
    render(<FileInput multiple onValueChange={onValueChange} />);
    drop([file("a"), file("b")]);
    drop([file("b"), file("c")]);
    expect(listed()).toEqual(["a", "b", "c"]);
    fireEvent.change(document.querySelector("input")!, { target: { files: [file("d")] } });
    expect(listed()).toEqual(["a", "b", "c", "d"]);
    fireEvent.click(screen.getByRole("button", { name: "Remove a" }));
    expect(listed()).toEqual(["b", "c", "d"]);
  });

  it("replaces the file without `multiple`", () => {
    render(<FileInput />);
    drop([file("a")]);
    drop([file("b")]);
    expect(listed()).toEqual(["b"]);
  });
});

describe("NumberInput - the group separator while typing", () => {
  it("can stand just typed", () => {
    expect(isReadable("1,")).toBe(true);
    expect(isReadable("1,,")).toBe(false);
    expect(isReadable("1,.5")).toBe(false);
  });

  it("is accepted, and a blur reports only a changed value", () => {
    const onValueChange = vi.fn();
    render(<NumberInput aria-label="n" onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox") as HTMLInputElement;
    fireEvent.focus(input);
    for (const text of ["1", "1,", "1,2", "1,23", "1,234"]) fireEvent.change(input, { target: { value: text } });
    expect(input.value).toBe("1,234");
    fireEvent.change(input, { target: { value: "1234.5" } });
    onValueChange.mockClear();
    fireEvent.blur(input);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

const spin = (name: string) => screen.getByRole("spinbutton", { name }) as HTMLInputElement;
const erase = (input: HTMLInputElement) => fireEvent.change(input, { target: { value: "" } });

describe("TimeInput - an erased part", () => {
  it("stays empty while the focus is inside and reports nothing; some parts empty bring the old time back", () => {
    const onValueChange = vi.fn();
    render(<TimeInput aria-label="t" defaultValue="14:30" onValueChange={onValueChange} />);
    erase(spin("Hour"));
    fireEvent.blur(spin("Hour"), { relatedTarget: spin("Minute") });
    expect(spin("Hour").value).toBe("");
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.blur(spin("Minute"), { relatedTarget: document.body });
    expect([spin("Hour").value, spin("Minute").value]).toEqual(["14", "30"]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("reports null on leaving with every part empty", () => {
    const onValueChange = vi.fn();
    render(<TimeInput aria-label="t" defaultValue="14:30" onValueChange={onValueChange} />);
    erase(spin("Hour"));
    fireEvent.blur(spin("Hour"), { relatedTarget: spin("Minute") });
    erase(spin("Minute"));
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.blur(spin("Minute"), { relatedTarget: document.body });
    expect(onValueChange.mock.calls).toEqual([[null]]);
    expect([spin("Hour").value, spin("Minute").value]).toEqual(["", ""]);
  });

  it("comes back in a picker when it is left", () => {
    const onValueChange = vi.fn();
    render(<DateTimePicker aria-label="d" defaultValue={new Date(2026, 2, 17, 14, 30)} onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole("button", { name: "d" }));
    erase(spin("Hour"));
    expect(spin("Hour").value).toBe("");
    fireEvent.blur(spin("Hour"));
    expect(spin("Hour").value).toBe("14");
  });
});

describe("Slider", () => {
  it("reads NaN as min", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(<Slider aria-label="s" min={10} max={20} value={NaN} />);
    expect(container.textContent).toBe("10");
    warn.mockRestore();
  });
});

describe("DateRangePicker by keyboard", () => {
  it("shows the band's days while the end is chosen", () => {
    render(<DateRangePicker aria-label="r" defaultValue={{ from: new Date(2026, 2, 10), to: new Date(2026, 2, 10) }} />);
    fireEvent.click(screen.getByRole("button", { name: "r" }));
    const day = () => document.querySelector<HTMLElement>('[data-active="true"]')!;
    fireEvent.keyDown(day(), { key: "Enter" });
    fireEvent.keyDown(day(), { key: "ArrowRight" });
    fireEvent.keyDown(day(), { key: "ArrowRight" });
    expect(document.querySelector('[aria-live="polite"]')!.textContent).toContain("3 days");
  });
});
