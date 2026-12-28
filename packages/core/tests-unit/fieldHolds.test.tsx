// @vitest-environment jsdom
/* A field holds and reports the right value: what keys, presses, clicks, drops and resets may
   change, and what they must leave alone. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import {
  Checkbox,
  FileInput,
  FormField,
  Input,
  Meter,
  NumberInput,
  ProgressBar,
  RadioGroup,
  SegmentedControl,
  Sparkline,
  TimeInput,
} from "../src";

const OPTIONS = [
  { value: "standard", label: "Standard" },
  { value: "express", label: "Express" },
  { value: "freight", label: "Freight", disabled: true },
  { value: "collection", label: "Collection" },
];
const radio = (name: string) => screen.getByRole("radio", { name }) as HTMLInputElement;
const textbox = () => screen.getByRole("textbox") as HTMLInputElement;
const spin = (name: string) => screen.getByRole("spinbutton", { name }) as HTMLInputElement;
const stepper = (name: string) => screen.getByRole("button", { name });
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

afterEach(() => vi.useRealTimers());

describe.each([
  ["RadioGroup", RadioGroup],
  ["SegmentedControl", SegmentedControl],
])("%s, uncontrolled, by the arrow keys", (_, Group) => {
  it("moves the mark, goes on past the neighbour and posts what it reported", () => {
    const changed = vi.fn();
    const { container } = render(
      <form>
        <Group options={OPTIONS} name="f" defaultValue="standard" onValueChange={changed} />
      </form>,
    );
    fireEvent.keyDown(radio("Standard"), { key: "ArrowDown" });
    fireEvent.keyDown(radio("Express"), { key: "ArrowDown" });
    expect(changed.mock.calls).toEqual([["express"], ["collection"]]);
    expect(radio("Collection").checked).toBe(true);
    expect(new FormData(container.querySelector("form")!).get("f")).toBe("collection");
  });

  it("leaves a key with Alt, Ctrl or Meta to the browser", () => {
    const changed = vi.fn();
    render(<Group options={OPTIONS} defaultValue="standard" onValueChange={changed} />);
    for (const modifier of ["altKey", "ctrlKey", "metaKey"]) {
      expect(fireEvent.keyDown(radio("Standard"), { key: "ArrowLeft", [modifier]: true })).toBe(true);
    }
    expect(changed).not.toHaveBeenCalled();
  });
});

describe("NumberInput, passed through", () => {
  it.each([
    ["a value with more places than shown", { value: 3.14159, decimals: 2 }],
    ["a value outside the bounds", { value: 500, max: 100 }],
    ["no value", { value: null }],
  ])("reports nothing for %s", (_, props) => {
    const changed = vi.fn();
    render(<NumberInput aria-label="f" {...props} onValueChange={changed} />);
    const before = textbox().value;
    fireEvent.focus(textbox());
    fireEvent.blur(textbox());
    expect(changed).not.toHaveBeenCalled();
    expect(textbox().value).toBe(before);
  });

  it("still clamps what was typed", () => {
    const changed = vi.fn();
    render(<NumberInput aria-label="f" defaultValue={1} max={100} onValueChange={changed} />);
    fireEvent.focus(textbox());
    fireEvent.change(textbox(), { target: { value: "500" } });
    fireEvent.blur(textbox());
    expect(textbox().value).toBe("100");
    expect(changed).toHaveBeenLastCalledWith(100);
  });
});

describe("readOnly holds", () => {
  it("NumberInput: no arrow key and no stepper", () => {
    const changed = vi.fn();
    render(<NumberInput aria-label="f" readOnly defaultValue={5} onValueChange={changed} />);
    expect(fireEvent.keyDown(textbox(), { key: "ArrowUp" })).toBe(true);
    fireEvent.pointerDown(stepper("Increase value"), { button: 0 });
    fireEvent.click(stepper("Decrease value"));
    expect(changed).not.toHaveBeenCalled();
  });

  it("Input: no cross", () => {
    render(<Input aria-label="f" clearable readOnly defaultValue="x" />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("TimeInput: every field", () => {
    const changed = vi.fn();
    render(<TimeInput aria-label="f" readOnly withSeconds defaultValue="07:05:09" onValueChange={changed} />);
    for (const name of ["Hour", "Minute", "Second"]) {
      expect(spin(name).readOnly).toBe(true);
      fireEvent.keyDown(spin(name), { key: "ArrowUp" });
      fireEvent.paste(spin(name), { clipboardData: { getData: () => "14:30" } });
      fireEvent.pointerDown(stepper(`Increase ${name.toLowerCase()}`), { button: 0 });
      fireEvent.click(stepper(`Decrease ${name.toLowerCase()}`));
    }
    expect(changed).not.toHaveBeenCalled();
    expect(spin("Hour").value).toBe("07");
  });
});

describe("FormField", () => {
  it.each([false, ""])("keeps the hint where error is %j", (error) => {
    render(
      <FormField label="Name" hint="As on the badge" error={error}>
        <Input />
      </FormField>,
    );
    const described = textbox().getAttribute("aria-describedby")!;
    expect(document.getElementById(described)?.textContent).toBe("As on the badge");
  });
});

describe("Checkbox", () => {
  it("keeps its dash through a click while it stays indeterminate", () => {
    const onClick = vi.fn();
    render(<Checkbox label="All" indeterminate checked={false} onChange={() => {}} onClick={onClick} />);
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    fireEvent.click(box);
    expect(box.indeterminate).toBe(true);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("steppers", () => {
  it("NumberInput: a held stepper stops at the bound", () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    render(<NumberInput aria-label="f" defaultValue={1} max={2} onValueChange={changed} />);
    fireEvent.pointerDown(stepper("Increase value"), { button: 0 });
    for (let i = 0; i < 30; i++) tick(100);
    expect(changed.mock.calls).toEqual([[2]]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("NumberInput: a field disabled during a hold stops counting", () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const { rerender } = render(<NumberInput aria-label="f" defaultValue={1} onValueChange={changed} />);
    fireEvent.pointerDown(stepper("Increase value"), { button: 0 });
    rerender(<NumberInput aria-label="f" defaultValue={1} disabled onValueChange={changed} />);
    for (let i = 0; i < 30; i++) tick(100);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("a second press leaves no first repetition behind", () => {
    vi.useFakeTimers();
    render(<NumberInput aria-label="f" defaultValue={1} />);
    fireEvent.pointerDown(stepper("Increase value"), { button: 0 });
    fireEvent.pointerDown(stepper("Decrease value"), { button: 0 });
    fireEvent.pointerUp(stepper("Decrease value"));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("TimeInput: a second press and a disabled field end the repetition", () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const { rerender } = render(<TimeInput aria-label="f" defaultValue="07:05" onValueChange={changed} />);
    fireEvent.pointerDown(stepper("Increase hour"), { button: 0 });
    fireEvent.pointerDown(stepper("Increase hour"), { button: 0 });
    rerender(<TimeInput aria-label="f" defaultValue="07:05" disabled onValueChange={changed} />);
    for (let i = 0; i < 30; i++) tick(100);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it("TimeInput: a hold that met a disabled field stays ended", () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const field = (disabled: boolean) => <TimeInput aria-label="f" defaultValue="07:05" disabled={disabled} onValueChange={changed} />;
    const { rerender } = render(field(false));
    fireEvent.pointerDown(stepper("Increase hour"), { button: 0 });
    rerender(field(true));
    tick(500);
    rerender(field(false));
    for (let i = 0; i < 30; i++) tick(100);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("a field disabled only while a change saves ends the repetition", () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const fields = (disabled: boolean) => (
      <>
        <TimeInput aria-label="t" defaultValue="07:05" disabled={disabled} onValueChange={changed} />
        <NumberInput aria-label="f" defaultValue={1} disabled={disabled} onValueChange={changed} />
      </>
    );
    const { rerender } = render(fields(false));
    fireEvent.pointerDown(stepper("Increase hour"), { button: 0 });
    fireEvent.pointerDown(stepper("Increase value"), { button: 0 });
    rerender(fields(true));
    tick(200);
    rerender(fields(false));
    for (let i = 0; i < 30; i++) tick(100);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it("step once on a click without a pointer, and once on a press with its click", () => {
    render(
      <>
        <NumberInput aria-label="f" defaultValue={1} />
        <TimeInput aria-label="t" defaultValue="07:05" />
      </>,
    );
    fireEvent.click(stepper("Increase value"));
    fireEvent.click(stepper("Increase hour"));
    expect([textbox().value, spin("Hour").value]).toEqual(["2", "08"]);
    for (const name of ["Increase value", "Increase hour"]) {
      fireEvent.pointerDown(stepper(name), { button: 0 });
      fireEvent.pointerUp(stepper(name));
      fireEvent.click(stepper(name), { detail: 1 });
    }
    expect([textbox().value, spin("Hour").value]).toEqual(["3", "09"]);
  });
});

describe("TimeInput, to a screen reader", () => {
  it("says invalid, required and empty, and takes the focus by its label", () => {
    render(
      <FormField label="Start" error="Enter a time" required>
        <TimeInput value={null} />
      </FormField>,
    );
    for (const name of ["Hour", "Minute"]) {
      expect(spin(name).getAttribute("aria-invalid")).toBe("true");
      expect(spin(name).getAttribute("aria-required")).toBe("true");
      expect(spin(name).hasAttribute("aria-valuenow")).toBe(false);
    }
    expect(screen.getByText("Start").closest("label")!.control).toBe(spin("Hour"));
    expect(screen.getByRole("group", { name: /Start/ })).toBeTruthy();
  });

  it("says none of it without cause", () => {
    render(<TimeInput aria-label="Start" defaultValue="00:00" />);
    expect(spin("Hour").hasAttribute("aria-invalid")).toBe(false);
    expect(spin("Hour").hasAttribute("aria-required")).toBe(false);
    expect(spin("Hour").getAttribute("aria-valuenow")).toBe("0");
  });
});

describe("FileInput", () => {
  const file = (name: string) => new File(["x"], name);
  const drop = (container: HTMLElement, files: File[]) =>
    fireEvent.drop(container.firstElementChild!, { dataTransfer: { files, types: ["Files"] } });

  it("keeps the list where every offered file is refused", () => {
    const changed = vi.fn();
    const { container } = render(<FileInput accept=".csv" defaultValue={[file("a.csv")]} onValueChange={changed} />);
    drop(container, [file("b.pdf")]);
    expect(changed).not.toHaveBeenCalled();
    expect(screen.getByRole("listitem").textContent).toContain("a.csv");
    expect(container.textContent).toContain("b.pdf: this file type is not accepted");
  });

  it("hands the focus to the neighbour, and at last to the input", () => {
    render(<FileInput multiple defaultValue={[file("a"), file("b"), file("c")]} />);
    const remove = (name: string) => {
      const button = stepper(`Remove ${name}`);
      button.focus();
      fireEvent.click(button);
    };
    remove("b");
    expect(document.activeElement).toBe(stepper("Remove c"));
    remove("c");
    expect(document.activeElement).toBe(stepper("Remove a"));
    remove("a");
    expect(document.activeElement).toBe(screen.getByLabelText("Choose files"));
  });
});

describe("a measurement that is no number", () => {
  it("reads as an empty Meter and ProgressBar", () => {
    const { container } = render(
      <>
        <Meter value={0 / 0} />
        <ProgressBar value={0 / 0} showValue />
      </>,
    );
    expect(screen.getByRole("meter").getAttribute("aria-valuenow")).toBe("0");
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    expect(container.textContent).not.toContain("NaN");
  });

  it("leaves a gap in a Sparkline's line, each point keeping its place", () => {
    const { container } = render(<Sparkline data={[1, NaN, 2, Infinity]} width={106} />);
    expect(container.innerHTML).not.toContain("NaN");
    const points = container.querySelector("polyline")!.getAttribute("points")!.split(" ");
    expect(points.map((point) => Math.round(Number(point.split(",")[0])))).toEqual([3, 70]);
  });

  it("draws nothing for a series without two numbers", () => {
    const { container } = render(<Sparkline data={[NaN, NaN, 1]} />);
    expect(container.firstChild).toBeNull();
  });
});
