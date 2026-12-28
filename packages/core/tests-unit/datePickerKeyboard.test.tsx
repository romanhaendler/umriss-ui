// @vitest-environment jsdom
/* The pickers' keyboard and voice: the focus follows a day into another month, a pasted
   time is taken, the time fields are spinbuttons, Tab leaves an open panel, the value is
   described and said, and an Invalid Date is shown as empty. The workspace runs at Europe/Berlin. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { DatePicker, DateRangePicker, DateTimePicker, DateTimeRangePicker } from "../src/components/DatePicker";
import { FormField } from "../src/components/FormField";
import { resetAnnouncer, ANNOUNCE_REST } from "../src/lib/announce";
import { resolveLocalTime } from "../src/components/DatePicker/time";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  resetAnnouncer();
});

const open = (name = "Select date") => fireEvent.click(screen.getByRole("button", { name }));
const day = (label: string) => screen.getByRole("button", { name: label });

describe("the focus follows the active day into another month", () => {
  it("keeps focus after PageUp from 31 October", () => {
    render(<DatePicker defaultValue={new Date(2026, 9, 31)} />);
    open("31/10/2026");
    fireEvent.keyDown(day("Saturday, 31 October 2026"), { key: "PageUp" });
    expect(document.activeElement).toBe(day("Wednesday, 30 September 2026"));
  });

  it("keeps focus after ArrowDown from 28 November into December", () => {
    render(<DatePicker defaultValue={new Date(2026, 10, 28)} />);
    open("28/11/2026");
    fireEvent.keyDown(day("Saturday, 28 November 2026"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(day("Saturday, 5 December 2026"));
    expect(document.activeElement).not.toBe(document.body);
  });
});

describe("the time fields", () => {
  const fields = () => ({
    hour: screen.getByRole("spinbutton", { name: "Hour" }) as HTMLInputElement,
    minute: screen.getByRole("spinbutton", { name: "Minute" }) as HTMLInputElement,
  });

  it("are spinbuttons with value, min and max", () => {
    render(<DateTimePicker defaultValue={new Date(2026, 5, 10, 9, 5)} />);
    open("10/06/2026, 09:05");
    const { hour, minute } = fields();
    expect([hour.getAttribute("aria-valuenow"), hour.getAttribute("aria-valuemin"), hour.getAttribute("aria-valuemax")]).toEqual(["9", "0", "23"]);
    expect(minute.getAttribute("aria-valuemax")).toBe("59");
  });

  it("take a pasted number or a whole pasted time, and refuse what is neither", () => {
    render(<DateTimePicker defaultValue={new Date(2026, 5, 10, 9, 5)} />);
    open("10/06/2026, 09:05");
    const { hour, minute } = fields();
    const paste = (el: HTMLElement, text: string) => fireEvent.paste(el, { clipboardData: { getData: () => text } });
    paste(minute, "30");
    expect(minute.value).toBe("30");
    paste(hour, "14");
    expect(hour.value).toBe("14");
    paste(hour, "17:45");
    expect(hour.value).toBe("17");
    paste(minute, "17:45");
    expect(minute.value).toBe("45");
    paste(minute, "99");
    expect(minute.value).toBe("45");
    expect(minute.getAttribute("aria-invalid")).toBe("true");
  });
});

describe("Tab out of an open panel", () => {
  it("closes it and puts the focus on the trigger, from which the browser moves on", () => {
    render(<DatePicker defaultValue={new Date(2026, 5, 10)} />);
    open("10/06/2026");
    const last = screen.getByRole("button", { name: "Today" });
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "10/06/2026" }));
    expect(screen.getByRole("button", { name: "10/06/2026" }).getAttribute("aria-expanded")).toBe("false");
  });

  it("leaves a Tab between two stops of the panel alone", () => {
    render(<DatePicker defaultValue={new Date(2026, 5, 10)} />);
    open("10/06/2026");
    const typed = screen.getByRole("textbox", { name: "Type a date" });
    typed.focus();
    fireEvent.keyDown(typed, { key: "Tab" });
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});

describe("what was picked is described and said", () => {
  it("describes the value of a labelled field and says a new one", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 1));
    render(
      <FormField label="Birthday">
        <DatePicker />
      </FormField>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Birthday/ }));
    fireEvent.click(day("Wednesday, 10 June 2026"));
    const trigger = screen.getByRole("button", { name: /Birthday/ });
    const described = trigger.getAttribute("aria-describedby")!.split(" ");
    expect(described.some((id) => document.getElementById(id)?.textContent === "10/06/2026")).toBe(true);
    act(() => void vi.advanceTimersByTime(ANNOUNCE_REST + 10));
    expect(document.querySelector("[data-umriss-announcer]")?.textContent).toBe("Selected 10/06/2026");
  });

  it("says nothing about a value the application brings", () => {
    vi.useFakeTimers();
    const { rerender } = render(<DatePicker value={null} />);
    rerender(<DatePicker value={new Date(2026, 5, 10)} />);
    act(() => void vi.advanceTimersByTime(ANNOUNCE_REST + 10));
    expect(document.querySelector("[data-umriss-announcer]")?.textContent ?? "").toBe("");
  });

  it("says nothing about a value that follows a panel closed without a pick", () => {
    vi.useFakeTimers();
    const { rerender } = render(<DatePicker value={null} />);
    const trigger = document.querySelector("button[aria-haspopup]")!;
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    rerender(<DatePicker value={new Date(2026, 5, 10)} />);
    act(() => void vi.advanceTimersByTime(ANNOUNCE_REST + 10));
    expect(document.querySelector("[data-umriss-announcer]")?.textContent ?? "").toBe("");
  });

  it("says nothing about a value the application brings while the panel is open", () => {
    vi.useFakeTimers();
    const { rerender } = render(<DatePicker value={null} />);
    fireEvent.click(document.querySelector("button[aria-haspopup]")!);
    rerender(<DatePicker value={new Date(2026, 5, 10)} />);
    act(() => void vi.advanceTimersByTime(ANNOUNCE_REST + 10));
    expect(document.querySelector("[data-umriss-announcer]")?.textContent ?? "").toBe("");
  });

  it("says what the application made of a pick", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 1));
    function Snapped() {
      const [value, setValue] = useState<Date | null>(null);
      return <DatePicker value={value} onValueChange={() => setValue(new Date(2026, 5, 8))} />;
    }
    render(<Snapped />);
    fireEvent.click(document.querySelector("button[aria-haspopup]")!);
    fireEvent.click(day("Wednesday, 10 June 2026"));
    act(() => void vi.advanceTimersByTime(ANNOUNCE_REST + 10));
    expect(document.querySelector("[data-umriss-announcer]")?.textContent).toBe("Selected 08/06/2026");
  });

  it("says a pick the application hands back once it is saved, and not the reset after it", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 1));
    const saved = vi.fn();
    const said = () => document.querySelector("[data-umriss-announcer]")?.textContent ?? "";
    const { rerender } = render(<DatePicker value={null} onValueChange={saved} />);
    fireEvent.click(document.querySelector("button[aria-haspopup]")!);
    fireEvent.click(day("Wednesday, 10 June 2026"));
    // The application is busy saving, and renders meanwhile.
    rerender(<DatePicker value={null} disabled onValueChange={saved} />);
    act(() => void vi.advanceTimersByTime(ANNOUNCE_REST + 10));
    expect(said()).toBe("");
    rerender(<DatePicker value={saved.mock.calls[0]![0]} onValueChange={saved} />);
    act(() => void vi.advanceTimersByTime(ANNOUNCE_REST + 10));
    expect(said()).toBe("Selected 10/06/2026");
    resetAnnouncer();
    rerender(<DatePicker value={new Date(2026, 2, 1)} onValueChange={saved} />);
    act(() => void vi.advanceTimersByTime(ANNOUNCE_REST + 10));
    expect(said()).toBe("");
  });

  it("says a range", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 1));
    render(<DateRangePicker />);
    fireEvent.click(document.querySelector("button[aria-haspopup]")!);
    fireEvent.click(day("Wednesday, 10 June 2026"));
    fireEvent.click(day("Friday, 12 June 2026"));
    act(() => void vi.advanceTimersByTime(ANNOUNCE_REST + 10));
    expect(document.querySelector("[data-umriss-announcer]")?.textContent).toBe("Selected 10/06/2026–12/06/2026");
  });
});

describe("an Invalid Date as the value", () => {
  it.each([
    ["DatePicker", <DatePicker key="a" value={new Date("nope")} />],
    ["DateTimePicker", <DateTimePicker key="b" value={new Date("nope")} />],
    ["DateRangePicker", <DateRangePicker key="c" value={{ from: new Date("nope"), to: new Date() }} />],
    ["DateTimeRangePicker", <DateTimeRangePicker key="d" value={{ from: new Date(), to: new Date("nope") }} />],
  ])("shows %s empty and warns instead of throwing", (_name, ui) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(() => render(ui)).not.toThrow();
    expect(screen.getByRole("button").textContent).toMatch(/^(Select|Pick)/i);
    expect(warn).toHaveBeenCalled();
  });
});

describe("a 30-minute daylight-saving change", () => {
  it("is ambiguous where the clocks fall back by half an hour", () => {
    expect(resolveLocalTime(2026, 3, 5, 1, 45, 0, "Australia/Lord_Howe").kind).toBe("ambiguous");
  });
});

describe("the grid's keys", () => {
  it("move the day and not the panel or page behind it", () => {
    render(<DatePicker defaultValue={new Date(2026, 9, 14)} />);
    open("14/10/2026");
    for (const key of ["ArrowDown", "PageDown", "Home", "End"]) {
      // fireEvent answers false for a default that was prevented.
      expect(fireEvent.keyDown(document.activeElement!, { key }), key).toBe(false);
    }
  });
});

describe("leaving the panel by choosing", () => {
  it("returns the focus to the trigger", () => {
    render(<DatePicker defaultValue={new Date(2026, 9, 14)} />);
    open("14/10/2026");
    fireEvent.click(day("Thursday, 15 October 2026"));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "15/10/2026" }));
  });

  it("keeps a digit and Enter typed into the panel from landing twice or in a form", () => {
    render(<DatePicker defaultValue={new Date(2026, 9, 14)} />);
    open("14/10/2026");
    expect(fireEvent.keyDown(document.activeElement!, { key: "1" })).toBe(false);
    expect(fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" })).toBe(false);
  });
});

describe("the range picker's two months", () => {
  it("take the focus along with the active day", () => {
    render(<DateRangePicker defaultValue={{ from: new Date(2026, 9, 14), to: new Date(2026, 9, 15) }} />);
    fireEvent.click(screen.getByRole("button", { name: /14\/10\/2026/ }));
    const before = document.activeElement;
    fireEvent.keyDown(before!, { key: "ArrowDown" });
    expect(document.activeElement).not.toBe(before);
    expect(document.activeElement!.getAttribute("aria-label")).toBe("Wednesday, 21 October 2026");
  });
});

describe("the range picker's foot line", () => {
  it("asks for the end once the start is chosen", () => {
    render(<DateRangePicker defaultValue={{ from: new Date(2026, 9, 14), to: new Date(2026, 9, 15) }} />);
    fireEvent.click(screen.getByRole("button", { name: /14\/10\/2026/ }));
    fireEvent.click(screen.getByRole("button", { name: "Tuesday, 20 October 2026" }));
    expect(screen.getByText("Select end date (it may lie before the start)")).toBeTruthy();
  });
});
