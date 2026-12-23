// @vitest-environment jsdom
/* A blocked time without an end - "until further notice" - is blocked time like
   any other: hit, walked, counted and listed, its end said as an open one. The
   plot is laid out as in blockedStop.test.tsx: an hour is 100 pixels. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, within } from "@testing-library/react";
import { useSchedule } from "../src";
import type { BlockedTime, Subtask } from "../src";

const at = (hour: number) => new Date(2026, 2, 17, hour).getTime();
const WORK: Subtask[] = [{ id: "c", task: "o", lane: "press", from: at(7), to: at(8), name: "Cutting" }];
const ENDLESS: BlockedTime = { id: "b", lane: "press", from: at(9), to: Infinity, label: "Until further notice" };

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width: 800, height: 200, right: 800, bottom: 200, toJSON: () => ({}),
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

function Plan({ blocked = [ENDLESS], work = WORK, calendar }: { blocked?: BlockedTime[]; work?: Subtask[]; calendar?: readonly { from: number; to: number }[] }) {
  const { Schedule, Lane, Subtasks, BlockedTimes, DataTable } = useSchedule({ initialView: { domain: [at(6), at(14)] } });
  return (
    <Schedule aria-label="Plan" {...(calendar && { calendar })}>
      {work !== WORK && <Lane id="paint" label="Paint" />}
      <Lane id="press" label="Press" />
      <Subtasks data={work} tasks={[{ id: "o", color: "red", name: "Order" }]} />
      <BlockedTimes data={blocked} />
      <DataTable />
    </Schedule>
  );
}

const plotOf = (host: HTMLElement) => host.querySelector<HTMLElement>("[role='application']")!;
const rest = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));
const key = async (host: HTMLElement, name: string) => {
  fireEvent.keyDown(plotOf(host), { key: name });
  await rest();
  return host.querySelector("[aria-live='polite']")?.textContent ?? "";
};
const summary = (host: HTMLElement) => document.getElementById(plotOf(host).getAttribute("aria-describedby")!)?.textContent ?? "";

describe.each([
  ["without a calendar", undefined],
  ["with a calendar", [{ from: at(6), to: at(22) }]],
])("a blocked time without an end, %s", (_, calendar) => {
  const props = calendar ? { calendar } : {};

  it("is hit, counted and listed, its end open and no duration", async () => {
    const { container } = render(<Plan {...props} />);
    expect(summary(container)).toContain(" 1 blocked time.");
    fireEvent.pointerMove(plotOf(container), { clientX: 650, clientY: 22, pointerId: 1 });
    await rest();
    expect(container.querySelector("[role='tooltip']")!.textContent).toBe("Blocked timeUntil further notice17/03 09:00–open end".replace("17/03", "17/03/2026"));
    fireEvent.click(within(container).getByRole("button", { name: "Show data" }));
    const row = [...container.querySelectorAll("tbody tr")].at(-1)!;
    expect([...row.children].map((cell) => cell.textContent)).toEqual(["Press", "", "Blocked time, Until further notice", "17/03 09:00", "open end", "", ""]);
    expect(container.textContent).not.toMatch(/Invalid|Infinity|NaN/);
  });

  it("is a stop of the walk, and stepping onto it keeps the view in place", async () => {
    const { container } = render(<Plan {...props} />);
    await key(container, "Home");
    expect(await key(container, "ArrowRight")).toBe("Press, Blocked time, Until further notice, 17/03 09:00–open end");
    await key(container, "0");
    expect(summary(container)).toMatch(/17\/03 0\d:\d\d/);
    expect(summary(container)).not.toMatch(/Invalid|Infinity|NaN/);
  });
});

describe("the keys beside a blocked time without an end or a start", () => {
  it("go up from it to the work nearest its finite end", async () => {
    const above: Subtask[] = [{ id: "early", task: "o", lane: "paint", from: at(6), to: at(7) }, { id: "near", task: "o", lane: "paint", from: at(9), to: at(10), name: "Near" }];
    const { container } = render(<Plan work={[...above, ...WORK]} />);
    await key(container, "Home");
    await key(container, "ArrowDown");
    await key(container, "ArrowRight");
    expect(await key(container, "ArrowUp")).toContain("Near");
  });

  it("do not throw the view off for one without a start", async () => {
    const { container } = render(<Plan blocked={[{ id: "b", lane: "press", from: -Infinity, to: at(7) }]} />);
    expect(await key(container, "Home")).toBe("Press, Blocked time, open end–17/03 07:00");
    expect(summary(container)).toContain("from 17/03 06:00 to 17/03 14:00");
  });
});

describe("a blocked time whose end is no number", () => {
  it("is warned of and left out", async () => {
    const { container } = render(<Plan blocked={[{ ...ENDLESS, to: NaN }]} />);
    await rest();
    expect(summary(container)).not.toContain("blocked");
    expect(vi.mocked(console.warn).mock.calls.flat().join("\n")).toContain('blocked time "b"');
  });
});
