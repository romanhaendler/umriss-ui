// @vitest-environment jsdom
/* What a caller sees of a blocked time: the keys' walk and the readout, the
   pointer's tooltip and hit, the summary's count and the data table's row.
   The plot is laid out as in milestones.test.tsx: 800 by 200 pixels, 06-14 h in
   view, an hour is 100 pixels, lanes 44 pixels high. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, within } from "@testing-library/react";
import { LanguageProvider } from "@umriss-ui/core";
import { GERMAN_FORMATS, GERMAN_WORDING } from "@umriss-ui/core/wording/de";
import { useSchedule } from "../src";
import type { BlockedTime, Milestone, ScheduleInteraction, Subtask } from "../src";

const at = (hour: number, day = 17, month = 2, year = 2026) => new Date(year, month, day, hour).getTime();
const WORK: Subtask[] = [
  { id: "c", task: "o1", lane: "press", from: at(9), to: at(10), name: "Cutting" },
  { id: "p", task: "o1", lane: "paint", from: at(11), to: at(12), name: "Painting" },
];
const BLOCKED: BlockedTime[] = [
  { id: "b-service", lane: "press", from: at(9), to: at(11), label: "Maintenance" },
  { id: "b-store", lane: "store", from: at(7), to: at(8) },
];
const MILESTONES: Milestone[] = [{ id: "m", lane: "press", at: at(9), label: "Cut-off" }];

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width: 800, height: 200, right: 800, bottom: 200, toJSON: () => ({}),
  });
});
afterEach(() => vi.restoreAllMocks());

interface Props {
  blocked?: BlockedTime[];
  onInteraction?: (interaction: ScheduleInteraction) => void;
  onIntent?: () => void;
  calendar?: readonly { from: number; to: number }[];
  view?: [number, number];
}

function Plan({ blocked = BLOCKED, onInteraction, onIntent, calendar, view = [at(6), at(14)] }: Props) {
  const { Schedule, Lane, Subtasks, Milestones, BlockedTimes, DataTable } = useSchedule({ initialView: { domain: view } });
  return (
    <Schedule aria-label="Plan" intents={["move"]} onIntent={onIntent} onInteraction={onInteraction} {...(calendar && { calendar })}>
      <Lane id="press" label="Press" />
      <Lane id="paint" label="Paint shop" />
      <Lane id="store" label="Store" />
      <Subtasks data={WORK} tasks={[{ id: "o1", color: "red", name: "Order 1" }]} />
      <BlockedTimes data={blocked} />
      <Milestones data={MILESTONES} />
      <DataTable />
    </Schedule>
  );
}

const german = (props: Props) => (
  <LanguageProvider wording={GERMAN_WORDING} formats={GERMAN_FORMATS}>
    <Plan {...props} />
  </LanguageProvider>
);
const plotOf = (host: HTMLElement) => host.querySelector<HTMLElement>("[role='application']")!;
const readout = (host: HTMLElement) => host.querySelector("[aria-live='polite']")?.textContent ?? "";
const summary = (host: HTMLElement) => document.getElementById(plotOf(host).getAttribute("aria-describedby")!)?.textContent ?? "";
const tooltip = (host: HTMLElement) => host.querySelector("[role='tooltip']")?.textContent ?? null;
const rest = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));
const key = async (host: HTMLElement, name: string) => {
  fireEvent.keyDown(plotOf(host), { key: name });
  await rest();
  return readout(host);
};
const hover = async (host: HTMLElement, x: number, y: number) => {
  fireEvent.pointerMove(plotOf(host), { clientX: x, clientY: y, pointerId: 1 });
  await rest();
  return tooltip(host);
};

describe("the keys", () => {
  it("meet milestone, blocked time and subtask of one instant in this order", async () => {
    const { container } = render(<Plan />);
    expect(await key(container, "Home")).toMatch(/^Press, Milestone: Cut-off/);
    expect(await key(container, "ArrowRight")).toBe("Press, Blocked time, Maintenance, 17/03 09:00–11:00");
    expect(await key(container, "ArrowRight")).toMatch(/^Press, Order 1, Cutting/);
  });

  it("reach the lane that holds nothing but a blocked time without a label, in German too", async () => {
    const { container } = render(german({}));
    await key(container, "Home");
    await key(container, "ArrowDown");
    expect(await key(container, "ArrowDown")).toBe("Store, Sperrzeit, 17.03. 07:00–08:00");
  });

  it("bring the view to a blocked time outside it", async () => {
    const { container } = render(<Plan blocked={[{ id: "b", lane: "press", from: at(20), to: at(21), label: "Night shift" }]} />);
    await key(container, "Home");
    await key(container, "End");
    expect(await key(container, "End")).toContain("Night shift");
    expect(container.querySelector("table")).toBeNull();
    fireEvent.click(within(container).getByRole("button", { name: "Show data" }));
    expect(container.querySelector("table")!.textContent).toContain("Night shift");
  });

  it("neither select nor propose anything on a blocked time", async () => {
    const onIntent = vi.fn();
    const { container } = render(<Plan onIntent={onIntent} />);
    await key(container, "Home");
    await key(container, "ArrowRight");
    fireEvent.keyDown(plotOf(container), { key: "Enter" });
    fireEvent.keyDown(plotOf(container), { key: "ArrowRight", altKey: true });
    expect(await key(container, "]")).toContain("Blocked time");
    expect(onIntent).not.toHaveBeenCalled();
  });

  it("read a blocked time that reaches into another year with the years", async () => {
    const { container } = render(<Plan blocked={[{ id: "b", lane: "store", from: at(7), to: at(8, 5, 0, 2027) }]} />);
    await key(container, "Home");
    await key(container, "ArrowDown");
    expect(await key(container, "ArrowDown")).toBe("Store, Blocked time, 17/03/2026 07:00–05/01/2027 08:00");
  });
});

describe("the pointer", () => {
  it("names a blocked time in the tooltip and reports it as the hit; a press on it moves nothing", async () => {
    const onInteraction = vi.fn();
    const onIntent = vi.fn();
    const { container } = render(<Plan onInteraction={onInteraction} onIntent={onIntent} />);
    expect(await hover(container, 450, 22)).toBe("Blocked timeMaintenance17/03/2026 09:00–11:00");
    expect(onInteraction.mock.lastCall![0].hit).toEqual({ kind: "blocked", blocked: BLOCKED[0] });
    const plot = plotOf(container);
    fireEvent.pointerDown(plot, { clientX: 450, clientY: 22, pointerId: 1, button: 0, buttons: 1 });
    fireEvent.pointerMove(plot, { clientX: 550, clientY: 22, pointerId: 1, buttons: 1 });
    fireEvent.pointerUp(plot, { clientX: 550, clientY: 22, pointerId: 1 });
    expect(onIntent).not.toHaveBeenCalled();
  });

  it("stays on the work that lies in blocked time", async () => {
    const { container } = render(<Plan />);
    expect(await hover(container, 350, 22)).toMatch(/^Order 1Cutting/);
  });
});

describe("the summary", () => {
  it("counts the blocked times only where there are any, in German too", () => {
    const without = render(<Plan blocked={[]} />);
    expect(summary(without.container)).not.toMatch(/blocked/i);
    without.unmount();
    const two = render(<Plan />);
    expect(summary(two.container)).toContain(" 1 milestone. 2 blocked times. Left and right");
    two.unmount();
    const one = render(german({ blocked: BLOCKED.slice(0, 1) }));
    expect(summary(one.container)).toContain(" 1 Meilenstein. 1 Sperrzeit. Pfeil links");
  });
});

describe("the data table", () => {
  const rows = (host: HTMLElement) => {
    fireEvent.click(within(host).getByRole("button", { name: "Show data" }));
    return [...host.querySelectorAll("tbody tr")].map((row) => [...row.children].map((cell) => cell.textContent));
  };

  it("has a row for each blocked time in view, between the milestone and the subtask of its instant", () => {
    const { container } = render(<Plan />);
    const found = rows(container);
    expect(found[1]).toEqual(["Press", "", "Blocked time, Maintenance", "17/03 09:00", "17/03 11:00", "2 hrs", ""]);
    expect(found[0]![2]).toBe("Milestone: Cut-off");
    expect(found[2]![2]).toBe("Cutting");
    expect(found.at(-1)).toEqual(["Store", "", "Blocked time", "17/03 07:00", "17/03 08:00", "1 hr", ""]);
  });
});

describe("a blocked time the calendar removes", () => {
  it("is neither walked nor listed nor counted", async () => {
    const { container } = render(<Plan calendar={[{ from: at(9), to: at(18) }]} view={[at(9), at(17)]} />);
    expect(summary(container)).toContain(" 1 blocked time.");
    await key(container, "Home");
    await key(container, "ArrowDown");
    expect(await key(container, "ArrowDown")).not.toContain("Store");
    fireEvent.click(within(container).getByRole("button", { name: "Show data" }));
    /* Its lane has its row all the same, and nothing on it. */
    expect(container.querySelector("table")!.textContent).toContain("StoreNothing in view");
  });
});

describe("the browser's own answer to the plot's pointer", () => {
  it("is taken for a context menu the caller hears of, and for a zoom", () => {
    const { container } = render(<Plan onInteraction={vi.fn()} />);
    // fireEvent answers false for a default that was prevented.
    expect(fireEvent.contextMenu(plotOf(container), { clientX: 100, clientY: 20 })).toBe(false);
    expect(fireEvent.wheel(plotOf(container), { deltaY: -40, ctrlKey: true, clientX: 100 })).toBe(false);
    expect(fireEvent.wheel(plotOf(container), { deltaX: 40, clientX: 100 })).toBe(false);
    // With no lane out of sight the wheel is the page's.
    expect(fireEvent.wheel(plotOf(container), { deltaY: 40, clientX: 100 })).toBe(true);
  });
});
