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
    expect(container.textContent).toContain("b.pdf is not an accepted type");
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
