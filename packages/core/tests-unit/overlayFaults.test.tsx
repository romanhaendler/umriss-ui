// @vitest-environment jsdom
/* Faults of the panels, pickers and dialogs. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Modal, ModalHeader } from "../src/components/Modal";
import { Combobox } from "../src/components/Combobox";
import { MultiSelect } from "../src/components/MultiSelect";
import { DateRangePicker, DateTimeRangePicker, DatePicker, DateTimePicker } from "../src/components/DatePicker";
import { ColorPicker } from "../src/components/ColorPicker";
import { useCommandPaletteShortcut } from "../src/components/CommandPalette";
import { ContextMenu } from "../src/components/ContextMenu";
import { MenuItem } from "../src/components/Menu";
import { Popover } from "../src/components/Popover";
import { Tooltip } from "../src/components/Tooltip";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { ANNOUNCE_REST, resetAnnouncer } from "../src/lib/announce";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  resetAnnouncer();
});

describe("Combobox - typing over a chosen value", () => {
  it("marks the first find, not the old value's row", () => {
    const options = ["Apple", "Banana", "Cherry"].map((label) => ({ value: label, label }));
    const onValueChange = vi.fn();
    render(<Combobox options={options} value="Cherry" onValueChange={onValueChange} aria-label="Fruit" />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "an" } });
    expect(input.getAttribute("aria-activedescendant")).toBe(screen.getAllByRole("option")[0]!.id);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onValueChange).toHaveBeenCalledWith("Banana");
  });
});

/* A browser does not let a second Escape without user activation be prevented:
   it closes the dialog itself. */
describe("Modal - closed by the browser while open stays true", () => {
  it("is shown again", async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose}>
        <ModalHeader title="Unsaved" />
      </Modal>,
    );
    const dialog = document.querySelector("dialog")!;
    await act(async () => dialog.close());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(true);
    expect(screen.getByRole("heading", { name: "Unsaved" })).toBeTruthy();
  });
});

describe.each([
  ["DateRangePicker", DateRangePicker, "31/10/2026 – 02/11/2026"],
  ["DateTimeRangePicker", DateTimeRangePicker, /31\/10\/2026/],
] as const)("%s - a year forward or back", (_name, Picker, name) => {
  const value = { from: new Date(2026, 9, 31), to: new Date(2026, 10, 2) };
  const focused = () => document.activeElement as HTMLElement;

  it.each([["PageDown"], ["PageUp"]])("keeps the focus on a day after Shift+%s from either month", (key) => {
    render(<Picker defaultValue={value} />);
    fireEvent.click(screen.getByRole("button", { name }));
    // Into the right-hand month, and back again from there.
    for (const press of [key, key === "PageDown" ? "PageUp" : "PageDown", key]) {
      fireEvent.keyDown(focused(), { key: press, shiftKey: true });
      expect(focused().getAttribute("data-active")).toBe("true");
    }
  });
});

describe("MultiSelect", () => {
  const options = [
    { value: "a", label: "Alpha" },
    { value: "b", label: "Beta" },
  ];

  it("closes on a Tab past the panel's last control and puts the focus on the field", () => {
    render(<MultiSelect options={options} defaultValue={["a"]} aria-label="Letters" />);
    const field = screen.getByRole("button", { name: "Letters" });
    fireEvent.click(field);
    const dialog = screen.getByRole("dialog");
    const stops = dialog.querySelectorAll<HTMLElement>('input, button:not([disabled]), [tabindex="0"]');
    const last = stops[stops.length - 1]!;
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(field);
    expect(field.getAttribute("aria-expanded")).toBe("false");
  });

  it.each([
    [["x"], 0],
    [["x", "y", "z"], 0],
    [["a", "b", "x"], 2],
  ])("counts every chosen value without a chip: %j", (value, loaded) => {
    render(<MultiSelect options={options.slice(0, loaded)} value={value} onValueChange={() => {}} aria-label="Letters" />);
    const chips = screen.queryAllByRole("button", { name: /^Remove / }).length;
    const counter = screen.getByRole("button", { name: `Manage all ${value.length} selected` });
    expect(counter.textContent).toBe(`+${value.length - chips}`);
  });
});

describe("a field disabled while its panel is open", () => {
  const options = [{ value: "a", label: "Alpha" }];
  const click = () => fireEvent.click(document.querySelector("button[aria-haspopup], input[role=combobox]")!);
  it.each([
    ["Combobox", (disabled: boolean) => <Combobox options={options} aria-label="F" disabled={disabled} />],
    ["MultiSelect", (disabled: boolean) => <MultiSelect options={options} aria-label="F" disabled={disabled} />],
    ["DatePicker", (disabled: boolean) => <DatePicker aria-label="F" disabled={disabled} />],
    ["DateTimePicker", (disabled: boolean) => <DateTimePicker aria-label="F" disabled={disabled} />],
    ["DateRangePicker", (disabled: boolean) => <DateRangePicker aria-label="F" disabled={disabled} />],
    ["DateTimeRangePicker", (disabled: boolean) => <DateTimeRangePicker aria-label="F" disabled={disabled} />],
    ["ColorPicker", (disabled: boolean) => <ColorPicker aria-label="F" disabled={disabled} />],
  ])("%s closes its panel and keeps it closed", (_name, field) => {
    const { rerender } = render(field(false));
    click();
    const trigger = document.querySelector("[aria-expanded]")!;
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    rerender(field(true));
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    rerender(field(false));
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("the pickers' voice", () => {
  const said = () => [...document.querySelectorAll("[aria-live]")].map((region) => region.textContent).join("");

  it("says nothing when a hydrated page writes its value", async () => {
    vi.useFakeTimers();
    const picker = <DatePicker aria-label="Due" value={new Date(2026, 2, 17)} onValueChange={() => {}} />;
    const container = document.createElement("div");
    container.innerHTML = renderToString(picker);
    document.body.append(container);
    await act(async () => void hydrateRoot(container, picker));
    await act(async () => vi.advanceTimersByTime(ANNOUNCE_REST * 2));
    expect(container.textContent).toContain("17/03/2026");
    expect(said()).not.toContain("17/03/2026 picked");
    expect(said()).toBe("");
    container.remove();
  });
});

describe("Escape while an input method composes", () => {
  it("drops the candidate and leaves the panel open", () => {
    render(<Combobox options={[{ value: "a", label: "Alpha" }]} aria-label="F" />);
    const input = screen.getByRole("combobox");
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: "Escape", isComposing: true });
    expect(input.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("the palette's shortcut", () => {
  function Bound({ onOpen }: { onOpen: () => void }) {
    useCommandPaletteShortcut(onOpen);
    return null;
  }
  const press = (init: KeyboardEventInit) => {
    const onOpen = vi.fn();
    render(<Bound onOpen={onOpen} />);
    const free = fireEvent.keyDown(document.body, init);
    cleanup();
    return { opened: onOpen.mock.calls.length === 1, prevented: !free };
  };

  it("leaves another Latin letter on the K key alone", () => {
    // Bépo types "s" there, Colemak "e".
    expect(press({ key: "s", code: "KeyK", ctrlKey: true })).toEqual({ opened: false, prevented: false });
  });
  it("leaves Ctrl+Alt+K alone", () => {
    expect(press({ key: "k", code: "KeyK", ctrlKey: true, altKey: true })).toEqual({ opened: false, prevented: false });
  });
  it("opens from the K key on a layout without a Latin k", () => {
    expect(press({ key: "л", code: "KeyK", ctrlKey: true })).toEqual({ opened: true, prevented: true });
  });
});

describe("ContextMenu - another position while open", () => {
  it("moves there", () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const { left, top } = (this as HTMLElement).style;
      return new DOMRect(parseFloat(left) || 0, parseFloat(top) || 0, 0, 0);
    });
    const menu = (x: number, y: number) => (
      <ContextMenu open position={{ x, y }} onOpenChange={() => {}} aria-label="Row">
        <MenuItem>Remove</MenuItem>
      </ContextMenu>
    );
    const { rerender } = render(menu(20, 30));
    const panel = () => screen.getByRole("menu");
    expect([panel().style.left, panel().style.top]).toEqual(["20px", "30px"]);
    rerender(menu(200, 300));
    expect([panel().style.left, panel().style.top]).toEqual(["200px", "300px"]);
    expect(document.activeElement).toBe(screen.getByRole("menuitem"));
  });
});

describe("Modal - gestures during the exit", () => {
  it("report nothing more", () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const modal = (open: boolean) => (
      <Modal open={open} onClose={onClose} style={{ "--u-duration-exit": "200ms" } as React.CSSProperties}>
        <ModalHeader title="T" />
      </Modal>
    );
    const { rerender } = render(modal(true));
    const dialog = document.querySelector("dialog")!;
    const cross = screen.getByRole("button", { name: "Close" });
    rerender(modal(false));
    expect(dialog.open).toBe(true);
    fireEvent.click(cross);
    fireEvent.mouseDown(dialog);
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("the calendar's month arrows at a bound", () => {
  it.each([
    ["Next month", new Date(2026, 6, 31)],
    ["Previous month", new Date(2026, 5, 1)],
  ])("%s keeps the focus and does nothing further", (name, bound) => {
    render(
      <DatePicker
        aria-label="F"
        defaultValue={new Date(2026, name === "Next month" ? 5 : 6, 15)}
        {...(name === "Next month" ? { max: bound } : { min: bound })}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "F" }));
    const arrow = screen.getByRole("button", { name }) as HTMLButtonElement;
    arrow.focus();
    fireEvent.click(arrow);
    const day = () => document.querySelector('[data-active="true"]')!.getAttribute("aria-label");
    const before = day();
    expect([arrow.disabled, arrow.getAttribute("aria-disabled"), document.activeElement === arrow]).toEqual([false, "true", true]);
    fireEvent.click(arrow);
    expect(day()).toBe(before);
  });
});

describe("a tip over a popover's trigger", () => {
  it("does not close the popover when pressed", () => {
    vi.useFakeTimers();
    const onOpenChange = vi.fn();
    const anchor = { current: null as HTMLButtonElement | null };
    function Panel() {
      return (
        <Popover open onOpenChange={onOpenChange} anchorRef={anchor} aria-label="Panel">
          <Tooltip content="Hint">
            <button>Inside</button>
          </Tooltip>
        </Popover>
      );
    }
    render(<Panel />);
    fireEvent.pointerEnter(screen.getByText("Inside"));
    act(() => vi.advanceTimersByTime(400));
    fireEvent.mouseDown(screen.getByRole("tooltip"));
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
