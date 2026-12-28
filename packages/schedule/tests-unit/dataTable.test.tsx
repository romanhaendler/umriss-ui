// @vitest-environment jsdom
/* The plan as a table, on demand: what a screen reader user meets through
   `useSchedule`. The plot is laid out as in readout.test.tsx (800 by 200
   pixels, 06-14 h of 17 March in view). */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, within } from "@testing-library/react";
import { LanguageProvider } from "@umriss-ui/core";
import { GERMAN_FORMATS, GERMAN_WORDING } from "@umriss-ui/core/wording/de";
import { useSchedule } from "../src";
import type { Milestone, Subtask } from "../src";

const at = (hour: number, day = 17) => new Date(2026, 2, day, hour).getTime();
const WORK: Subtask[] = [
  { id: "late", task: "o1", lane: "paint", from: at(11), to: at(12), name: "Painting" },
  { id: "c1", task: "o1", lane: "press", from: at(8), to: at(10), name: "Cutting", leadIn: 30 * 60_000 },
  { id: "c2", task: "o2", lane: "press", from: at(9), to: at(11) },
  { id: "far", task: "o1", lane: "press", from: at(20), to: at(22), name: "Evening" },
  { id: "night", task: "o2", lane: "paint", from: at(13), to: at(2, 18), name: "Curing" },
  { id: "hall", task: "o2", lane: "store", from: at(7), to: at(8), name: "Stacking" },
];

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width: 800, height: 200, right: 800, bottom: 200, toJSON: () => ({}),
  });
});
afterEach(() => vi.restoreAllMocks());

function Plan({ withTable = true }: { withTable?: boolean }) {
  const { Schedule, Lane, LaneGroup, Subtasks, DataTable } = useSchedule({ initialView: { domain: [at(6), at(14)], folded: ["depot"] } });
  return (
    <Schedule aria-label="Plan">
      <Lane id="press" label="Press" />
      <Lane id="paint" label="Paint shop" />
      <LaneGroup id="depot" label="Depot">
        <Lane id="store" label="Store" />
      </LaneGroup>
      <Subtasks data={WORK} tasks={[{ id: "o1", color: "red", name: "Order 1" }, { id: "o2", color: "blue", name: "Order 2" }]} />
      {withTable && <DataTable />}
    </Schedule>
  );
}

const key = (host: HTMLElement) => within(host).queryByRole("button", { name: /show data|hide data/i });
const cells = (row: HTMLElement) => within(row).getAllByRole("cell").map((cell) => cell.textContent);

describe("the plan as a table", () => {
  it("renders no key without the part", () => {
    const { container } = render(<Plan withTable={false} />);
    expect(key(container)).toBeNull();
  });

  it("holds a closed key that follows the plot in the tab order", () => {
    const { container } = render(<Plan />);
    const button = key(container)!;
    expect(button.textContent).toBe("Show data");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector("table")).toBeNull();
    const plot = container.querySelector("[role='application']")!;
    expect(plot.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("opens a table of the subtasks in view, in lane order, with dates, duration and findings in words", () => {
    const { container } = render(<Plan />);
    fireEvent.click(key(container)!);
    const button = key(container)!;
    expect(button.textContent).toBe("Hide data");
    const panel = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(panel.tabIndex).toBe(0);
    const table = within(panel).getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Group", "Lane", "Task", "Subtask", "From", "To", "Duration", "Findings"]);
    expect(table.querySelector("caption")!.textContent).toContain("17/03 06:00");
    const rows = within(table).getAllByRole("row").slice(1);
    // Lane order: Press, Paint shop, then the folded group's Store; by start within a lane.
    expect(rows.map((row) => within(row).getByRole("rowheader").textContent)).toEqual(["Cutting", "c2", "Painting", "Curing", "Stacking"]);
    expect(cells(rows[0]!)).toEqual(["", "Press", "Order 1", "17/03 08:00", "17/03 10:00", "2 hrs, Lead-in 30 min", "Overlap with c2"]);
    expect(cells(rows[1]!).slice(0, 6)).toEqual(["", "Press", "Order 2", "17/03 09:00", "17/03 11:00", "2 hrs"]);
    expect(cells(rows[4]!).slice(0, 2)).toEqual(["Depot", "Store"]);
  });

  it("shows both dates of a subtask across midnight and leaves out one outside the span", () => {
    const { container } = render(<Plan />);
    fireEvent.click(key(container)!);
    const rows = within(container).getAllByRole("row");
    const curing = rows.find((row) => within(row).queryByRole("rowheader")?.textContent === "Curing")!;
    expect(cells(curing).slice(3, 6)).toEqual(["17/03 13:00", "18/03 02:00", "13 hrs"]);
    expect(rows.some((row) => row.textContent?.includes("Evening"))).toBe(false);
  });

  it("hides the plot and the lane headers from the tab order and the accessibility tree while open, and shows them again on close", () => {
    const { container } = render(<Plan />);
    const plot = container.querySelector("[role='application']")!;
    const headers = container.querySelector("[data-schedule-headers]")!;
    expect(plot.closest("[inert]")).toBeNull();
    fireEvent.click(key(container)!);
    expect(plot.closest("[inert]")).not.toBeNull();
    expect(headers.closest("[inert]")).not.toBeNull();
    fireEvent.click(key(container)!);
    expect(plot.closest("[inert]")).toBeNull();
    expect(container.querySelector("table")).toBeNull();
  });
});

const MARKS: Milestone[] = [
  { id: "tie", lane: "press", at: at(9), label: "Cut-off" },
  { id: "out", lane: "press", at: at(20), label: "Too late" },
  { id: "bare", lane: "dates", at: at(12) },
  { id: "folded", lane: "store", at: at(9), label: "Audit" },
];

function Marked() {
  const { Schedule, Lane, LaneGroup, Subtasks, Milestones, DataTable } = useSchedule({ initialView: { domain: [at(6), at(14)], folded: ["depot"] } });
  return (
    <Schedule aria-label="Plan">
      <Lane id="press" label="Press" />
      <Lane id="dates" label="Handover dates" />
      <LaneGroup id="depot" label="Depot">
        <Lane id="store" label="Store" />
      </LaneGroup>
      <Subtasks data={WORK} tasks={[{ id: "o1", color: "red", name: "Order 1" }]} />
      <Milestones data={MARKS} />
      <DataTable />
    </Schedule>
  );
}

describe("milestones in the table", () => {
  it("stand among the rows by lane and time, before work that starts at their instant", () => {
    const { container } = render(<Marked />);
    fireEvent.click(key(container)!);
    const rows = within(container).getAllByRole("row").slice(1);
    expect(rows.map((row) => within(row).getByRole("rowheader").textContent)).toEqual([
      "Cutting", "Milestone: Cut-off", "c2", "Milestone: bare", "Stacking", "Milestone: Audit",
    ]);
    expect(cells(rows[1]!)).toEqual(["", "Press", "", "17/03 09:00", "", "", ""]);
    expect(cells(rows[3]!)).toEqual(["", "Handover dates", "", "17/03 12:00", "", "", ""]);
    expect(container.querySelector("caption")!.textContent).toBe("Subtasks and milestones from 17/03 06:00 to 17/03 14:00.");
  });

  it("are named in German under the German wording", () => {
    const { container } = render(
      <LanguageProvider wording={GERMAN_WORDING} formats={GERMAN_FORMATS}>
        <Marked />
      </LanguageProvider>,
    );
    fireEvent.click(within(container).getByRole("button", { name: "Daten anzeigen" }));
    expect(container.querySelector("caption")!.textContent).toBe("Teilaufgaben und Meilensteine von 17.03. 06:00 bis 17.03. 14:00.");
  });

  it("leave the table of a plan without them as it was", () => {
    const { container } = render(<Plan />);
    fireEvent.click(key(container)!);
    expect(container.querySelector("caption")!.textContent).toBe("Subtasks from 17/03 06:00 to 17/03 14:00.");
    expect(within(container).getAllByRole("row")).toHaveLength(6);
  });
});

describe("what the calendar removes", () => {
  /* Fridays and Mondays, 08 to 17: the weekend of 21 March is cut out. */
  const calendar = [
    { from: at(8, 20), to: at(17, 20) },
    { from: at(8, 23), to: at(17, 23) },
  ];
  function Weekend({ domain, days = calendar }: { domain: [number, number]; days?: typeof calendar }) {
    const { Schedule, Lane, Subtasks, Milestones, DataTable } = useSchedule({ initialView: { domain } });
    return (
      <Schedule aria-label="Plan" calendar={days}>
        <Lane id="press" label="Press" />
        <Subtasks data={[{ id: "late", task: "o1", lane: "press", from: at(18, 20), to: at(19, 20), name: "Overtime" }]} tasks={[{ id: "o1", color: "red" }]} />
        <Milestones data={[{ id: "m", lane: "press", at: at(18, 20), label: "Sign-off" }]} />
        <DataTable />
      </Schedule>
    );
  }
  const listed = (domain: [number, number], days?: typeof calendar) => {
    const { container } = render(<Weekend domain={domain} days={days} />);
    fireEvent.click(key(container)!);
    return within(container).getAllByRole("row").slice(1).map((row) => within(row).getByRole("rowheader").textContent);
  };

  it("is listed where the plot draws it at the calendar's end, at the view's end", () => {
    expect(listed([at(8, 20), at(17, 20)], calendar.slice(0, 1))).toEqual(["Milestone: Sign-off", "Overtime"]);
  });

  it("is listed where it is drawn at the view's start", () => {
    expect(listed([at(8, 23), at(17, 23)])).toEqual(["Milestone: Sign-off", "Overtime"]);
  });

  it("is not listed where the view ends before the seam", () => {
    const { container } = render(<Weekend domain={[at(8, 20), at(16, 20)]} />);
    fireEvent.click(key(container)!);
    expect(within(container).getAllByRole("row").slice(1).map((row) => row.textContent)).toEqual(["PressNothing in view"]);
  });
});

const RICH: Subtask[] = [
  { id: "cut", task: "o1", lane: "press", from: at(8), to: at(9), name: "Cutting", appearance: ["provisional", "fixed"], progress: 0.4 },
  { id: "bend", task: "o1", lane: "press", from: at(10), to: at(11), name: "Bending", appearance: ["open", "muted", "provisional"] },
  { id: "paint", task: "o2", lane: "booth", from: at(12), to: at(13), name: "Painting" },
  { id: "early", task: "o2", lane: "booth", from: at(2), to: at(3), name: "Priming" },
];

function Full({ selectedTask, now }: { selectedTask?: string; now?: number }) {
  const { Schedule, Lane, LaneGroup, Subtasks, Dependencies, DataTable } = useSchedule({ initialView: { domain: [at(6), at(14)] } });
  return (
    <Schedule aria-label="Plan" selectedTask={selectedTask} now={now}>
      <LaneGroup id="north" label="North hall">
        <LaneGroup id="metal" label="Metal">
          <Lane id="press" label="Press" />
        </LaneGroup>
        <Lane id="booth" label="Booth" />
      </LaneGroup>
      <Lane id="yard" label="Yard" />
      <Subtasks data={RICH} tasks={[{ id: "o1", color: "red", name: "Order 1" }, { id: "o2", color: "blue", name: "Order 2" }]} />
      <Dependencies
        data={[
          { id: "a", predecessor: "cut", successor: "bend", lag: 30 * 60_000 },
          { id: "b", predecessor: "bend", successor: "paint", lag: 0 },
          { id: "c", predecessor: "early", successor: "paint", lag: 2 * 3_600_000 },
        ]}
      />
      <DataTable />
    </Schedule>
  );
}

const open = (ui: React.ReactElement, german = false) => {
  const { container } = render(german ? <LanguageProvider wording={GERMAN_WORDING} formats={GERMAN_FORMATS}>{ui}</LanguageProvider> : ui);
  fireEvent.click(within(container).getByRole("button", { name: german ? "Daten anzeigen" : "Show data" }));
  return container;
};
const heads = (host: HTMLElement) => within(host).getAllByRole("columnheader").map((h) => h.textContent);
const bodyRows = (host: HTMLElement) => within(host).getAllByRole("row").slice(1);
/* Every cell of a row, its row header among them, as it stands. */
const all = (row: Element) => [...row.children].map((cell) => cell.textContent);

describe("the table says the whole plan", () => {
  it("has the group, the predecessors and the state, in the spec's order", () => {
    const host = open(<Full />);
    expect(heads(host)).toEqual(["Group", "Lane", "Task", "Subtask", "From", "To", "Duration", "Follows", "State", "Findings"]);
    const rows = bodyRows(host).map(all);
    expect(rows[0]).toEqual(["North hall / Metal", "Press", "Order 1", "Cutting", "17/03 08:00", "17/03 09:00", "1 hr", "", "fixed, 40% done", ""]);
    expect(rows[1]!.slice(7, 9)).toEqual(["Cutting (30 min)", "provisional, for information only, open end"]);
    /* A predecessor of another task is named with its task, also one out of view. */
    expect(rows[2]!.slice(0, 2)).toEqual(["North hall", "Booth"]);
    expect(rows[2]![7]).toBe("Order 1, Bending; Priming (2 hrs)");
  });

  it("says that a lane has nothing in view", () => {
    const host = open(<Full />);
    const last = bodyRows(host).at(-1)!;
    expect(all(last)).toEqual(["", "Yard", "Nothing in view"]);
    expect(last.lastElementChild!.getAttribute("colspan")).toBe("8");
  });

  it("names the present in its caption where a now line is asked for, also outside the view", () => {
    expect(open(<Full now={at(20)} />).querySelector("caption")!.textContent).toBe("Subtasks from 17/03 06:00 to 17/03 14:00. Now: 17/03 20:00.");
  });

  it("marks the rows of the selected task as current", () => {
    const host = open(<Full selectedTask="o1" />);
    expect(bodyRows(host).map((row) => row.getAttribute("aria-current"))).toEqual(["true", "true", null, null]);
  });

  it("says it in German", () => {
    const host = open(<Full now={at(9)} />, true);
    expect(heads(host)).toEqual(["Gruppe", "Bahn", "Aufgabe", "Teilaufgabe", "Von", "Bis", "Dauer", "Folgt auf", "Zustand", "Befunde"]);
    expect(bodyRows(host).map(all)[0]![8]).toBe("fest, 40 % erledigt");
    expect(bodyRows(host).map(all)[1]![8]).toBe("vorläufig, nur zur Information, offenes Ende");
    expect(all(bodyRows(host).at(-1)!)[2]).toBe("Nichts in der Ansicht");
    expect(host.querySelector("caption")!.textContent).toContain("Jetzt: 17.03. 09:00.");
  });

  it("reads appearance and progress in the readout in the same words", async () => {
    const { container } = render(<Full />);
    fireEvent.keyDown(container.querySelector("[role='application']")!, { key: "ArrowRight" });
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));
    expect(container.querySelector("[aria-live='polite']")!.textContent).toBe("Press, Order 1, Cutting, 17/03 08:00–09:00, fixed, 40% done");
  });

  it("names blocked times in its caption", () => {
    function Stopped() {
      const { Schedule, Lane, BlockedTimes, Milestones, DataTable } = useSchedule({ initialView: { domain: [at(6), at(14)] } });
      return (
        <Schedule aria-label="Plan">
          <Lane id="press" label="Press" />
          <BlockedTimes data={[{ id: "b", lane: "press", from: at(8), to: at(9), label: "Service" }]} />
          <Milestones data={[{ id: "m", lane: "press", at: at(10) }]} />
          <DataTable />
        </Schedule>
      );
    }
    expect(open(<Stopped />).querySelector("caption")!.textContent).toBe("Subtasks, milestones and blocked times from 17/03 06:00 to 17/03 14:00.");
  });

  it("leaves a plain plan's table as it was", () => {
    function Plain() {
      const { Schedule, Lane, Subtasks, DataTable } = useSchedule({ initialView: { domain: [at(6), at(14)] } });
      return (
        <Schedule aria-label="Plan">
          <Lane id="press" label="Press" />
          <Subtasks data={[{ id: "c", task: "o1", lane: "press", from: at(8), to: at(10), name: "Cutting" }]} tasks={[{ id: "o1", color: "red", name: "Order 1" }]} />
          <DataTable />
        </Schedule>
      );
    }
    const host = open(<Plain />);
    expect(heads(host)).toEqual(["Lane", "Task", "Subtask", "From", "To", "Duration", "Findings"]);
    expect(bodyRows(host).map(all)).toEqual([["Press", "Order 1", "Cutting", "17/03 08:00", "17/03 10:00", "2 hrs", ""]]);
    expect(bodyRows(host)[0]!.hasAttribute("aria-current")).toBe(false);
    expect(host.querySelector("caption")!.textContent).toBe("Subtasks from 17/03 06:00 to 17/03 14:00.");
  });
});

describe("the wheel over the open table", () => {
  it("is the table's: the lanes behind it stay where they are", () => {
    function Tall() {
      const { Schedule, Lane, Subtasks, DataTable } = useSchedule({ initialView: { domain: [at(6), at(14)] } });
      return (
        <Schedule aria-label="Plan">
          {Array.from({ length: 12 }, (_, i) => (
            <Lane key={i} id={i === 0 ? "press" : `lane${i}`} label={`Lane ${i}`} />
          ))}
          <Subtasks data={WORK} tasks={[{ id: "o1", color: "red" }, { id: "o2", color: "blue" }]} />
          <DataTable />
        </Schedule>
      );
    }
    const { container } = render(<Tall />);
    fireEvent.click(key(container)!);
    const panel = document.getElementById(key(container)!.getAttribute("aria-controls")!)!;
    const wheel = new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true });
    act(() => void panel.dispatchEvent(wheel));
    expect(wheel.defaultPrevented).toBe(false);
  });
});
