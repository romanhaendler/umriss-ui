// @vitest-environment jsdom
/* How the tip of a cut value comes and goes: it stays while the pointer rests
   on it (WCAG 1.4.13), Escape is its alone while it shows, and a cut column
   name shows whole by pointer and by key. Where it stands is the browser
   suite's (cut-tip.spec.ts). */

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider, Tooltip } from "@umriss-ui/core";
import { useTable } from "../src";

const NOTE = "A note much longer than its cell";
const OTHER = "A note of the row below, cut as well";
const LABEL = "Gross weight in kilograms";
const ROWS = [
  { id: "FP-1", note: NOTE, depot: "North", weight: 12.4, due: new Date("2026-03-17T10:30:00Z") },
  { id: "FP-2", note: OTHER, depot: "River", weight: 3.1, due: new Date("2026-03-18T10:30:00Z") },
];

function Shipments({ grid, sortable, resizable }: { grid?: boolean; sortable?: boolean; resizable?: boolean }) {
  const { Table, Column } = useTable(ROWS, { rowKey: (s) => s.id });
  return (
    <Table aria-label="Shipments" grid={grid}>
      <Column value="id" label="Shipment" rowHeader />
      <Column value="note" label="Note" width={120} />
      <Column value="depot" label="Depot" />
      <Column value="weight" label={LABEL} width={75} sortable={sortable} resizable={resizable} />
      <Column value="due" label="Due at the depot" width={75} format="dateTime" />
    </Table>
  );
}

/* jsdom lays nothing out: these boxes are cut, wherever they stand. */
const CUT = [NOTE, OTHER, LABEL, "Due at the depot"];
let resized: (() => void)[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (this: HTMLElement) {
    return CUT.some((text) => this.textContent?.startsWith(text)) ? 180 : 0;
  });
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(40);
  resized = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(report: () => void) {
        resized.push(report);
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const tip = () => screen.queryByRole("tooltip");
const table = () => screen.getByRole("table");
const cell = (text: string) => within(table()).getByText(text);
const point = (text: string) => fireEvent.pointerOver(cell(text));
const head = (name: string) => screen.getByRole("columnheader", { name });

function shown(ui: ReactElement = <Shipments />) {
  render(ui);
  point(NOTE);
  pass(400);
  return tip()!;
}

describe("the pointer and the tip of a cut value", () => {
  it("keeps the tip while the pointer crosses over to it and rests there", () => {
    const element = shown();
    /* On its way over the row below, whose value is cut too. */
    point(OTHER);
    pass(100);
    fireEvent.pointerLeave(table());
    fireEvent.pointerEnter(element);
    pass(2000);
    expect(tip()).toBe(element);
    expect(element.textContent).toBe(NOTE);
    fireEvent.pointerLeave(element);
    pass(200);
    expect(tip()).toBeNull();
  });

  it("keeps the tip when the pointer comes back from it to its cell", () => {
    const element = shown();
    fireEvent.pointerLeave(table());
    fireEvent.pointerEnter(element);
    fireEvent.pointerLeave(element);
    point(NOTE);
    pass(2000);
    expect(tip()).toBe(element);
  });

  it("lets the tip go though the pointer keeps moving over other cells", () => {
    shown();
    for (let i = 0; i < 4; i++) {
      point(i % 2 ? "North" : OTHER);
      pass(50);
    }
    expect(tip()).toBeNull();
  });

  it("shows the next cut value once the pointer rests on it", () => {
    shown();
    point(OTHER);
    pass(400);
    expect(tip()!.textContent).toBe(OTHER);
    pass(1000);
    expect(tip()!.textContent).toBe(OTHER);
  });

  it("gives the wheel back to the table under it", () => {
    const element = shown();
    fireEvent.pointerEnter(element);
    fireEvent.wheel(element);
    expect(tip()).toBeNull();
  });

  it("keeps every press on it from what surrounds the table", () => {
    const heard = vi.fn();
    const element = shown(
      <div onPointerDown={heard} onMouseDown={heard} onClick={heard} onDoubleClick={heard} onContextMenu={heard}>
        <Shipments />
      </div>,
    );
    fireEvent.pointerDown(element);
    /* Nor does it take the focus from the cell. */
    expect(fireEvent.mouseDown(element)).toBe(false);
    fireEvent.doubleClick(element);
    fireEvent.contextMenu(element);
    /* The click hides it, so it comes last. */
    fireEvent.click(element);
    expect(heard).not.toHaveBeenCalled();
    expect(tip()).toBeNull();
  });

  it("outlives the pointer as long as core's tooltip does", () => {
    render(
      <Tooltip content="Core's tip">
        <button type="button">Trigger</button>
      </Tooltip>,
    );
    fireEvent.pointerEnter(screen.getByText("Trigger"));
    render(<Shipments />);
    point(NOTE);
    pass(400);
    expect(screen.getAllByRole("tooltip")).toHaveLength(2);
    fireEvent.pointerLeave(screen.getByText("Trigger"));
    fireEvent.pointerLeave(table());
    pass(149);
    expect(screen.getAllByRole("tooltip")).toHaveLength(2);
    pass(1);
    expect(tip()).toBeNull();
  });
});

describe("a cut row name", () => {
  const NAMED = [{ id: "1", name: NOTE }];
  function Named(props: { onCurrentRowChange?: () => void; rowHref?: () => string }) {
    const { Table, Column } = useTable(NAMED, { rowKey: (r) => r.id });
    return (
      <Table aria-label="Drivers" {...props}>
        <Column value="name" label="Name" rowHeader width={120} />
      </Table>
    );
  }

  it.each([
    ["button", { onCurrentRowChange: () => {} }],
    ["link", { rowHref: () => "#1" }],
  ] as const)("shows whole by pointer and by key where it is a %s", (role, props) => {
    render(<Named {...props} />);
    point(NOTE);
    pass(400);
    expect(tip()!.textContent).toBe(NOTE);
    fireEvent.pointerLeave(table());
    pass(200);
    expect(tip()).toBeNull();
    act(() => screen.getByRole(role, { name: NOTE }).focus());
    pass(100);
    expect(tip()!.textContent).toBe(NOTE);
  });
});

describe("a cut value that is being edited", () => {
  function Edited() {
    const { Table, Column } = useTable(ROWS, { rowKey: (s) => s.id });
    return (
      <Table aria-label="Shipments" grid onCellEdit={() => {}}>
        <Column value="id" label="Shipment" rowHeader />
        <Column value="note" label="Note" width={120} edit="select" />
      </Table>
    );
  }

  it("has no tip, and the first Escape ends the edit", () => {
    render(<Edited />);
    const at = screen.getByText(NOTE).closest("td")!;
    act(() => at.focus());
    pass(100);
    expect(tip()!.textContent).toBe(NOTE);
    fireEvent.keyDown(at, { key: "F2" });
    expect(screen.getByRole("combobox")).toBe(document.activeElement);
    expect(tip()).toBeNull();
    fireEvent.pointerOver(screen.getByRole("combobox"));
    pass(400);
    expect(tip()).toBeNull();
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    expect(screen.queryByRole("combobox")).toBeNull();
  });
});

describe("a scroll and the tip of a cut value", () => {
  it("hides the tip that shows", () => {
    shown();
    fireEvent.scroll(window);
    expect(tip()).toBeNull();
  });

  it("puts off the tip of a focus until the scroll the focus causes has ended", () => {
    render(<Shipments sortable={false} resizable />);
    act(() => head(LABEL).focus());
    for (let i = 0; i < 10; i++) {
      pass(16);
      fireEvent.scroll(window);
    }
    expect(tip()).toBeNull();
    pass(100);
    expect(tip()!.textContent).toBe(LABEL);
  });

  it("brings the tip of a focus back once where the focus's scroll came late, and leaves the reader's scroll alone", () => {
    render(<Shipments sortable={false} resizable />);
    act(() => head(LABEL).focus());
    pass(150);
    expect(tip()!.textContent).toBe(LABEL);
    fireEvent.scroll(window);
    expect(tip()).toBeNull();
    pass(100);
    expect(tip()!.textContent).toBe(LABEL);
    fireEvent.scroll(window);
    pass(500);
    expect(tip()).toBeNull();
  });

  it("keeps the tip of a focus by key though the scroll puts another cell under a resting pointer", () => {
    render(<Shipments sortable={false} resizable />);
    act(() => head(LABEL).focus());
    pass(16);
    fireEvent.scroll(window);
    point("North");
    pass(300);
    expect(tip()!.textContent).toBe(LABEL);
    /* From then on the pointer has its say again. */
    point(NOTE);
    pass(400);
    expect(tip()!.textContent).toBe(NOTE);
  });
});

describe("a table in a row's detail", () => {
  it("shows its cut value in one tip, not in the outer table's as well", () => {
    function Tours() {
      const { Table, Column, RowDetail } = useTable([{ id: "T-1" }], { rowKey: (t) => t.id });
      return (
        <Table aria-label="Tours">
          <Column value="id" label="Tour" rowHeader />
          <RowDetail>{() => <Shipments />}</RowDetail>
        </Table>
      );
    }
    render(<Tours />);
    fireEvent.click(screen.getByRole("button", { expanded: false }));
    fireEvent.pointerOver(within(screen.getByRole("table", { name: "Shipments" })).getByText(NOTE));
    pass(400);
    expect(screen.getAllByRole("tooltip")).toHaveLength(1);
  });
});

describe("Escape and the tip of a cut value", () => {
  it("hides the tip and goes no further; the next one is the page's again", () => {
    const heard = vi.fn();
    /* A foreign dialog listens on the document in the capture phase. */
    document.addEventListener("keydown", heard, true);
    shown();
    /* The key that hides the tip is no close request of a dialog either. */
    expect(fireEvent.keyDown(cell(NOTE), { key: "Escape" })).toBe(false);
    expect(tip()).toBeNull();
    expect(heard).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(cell(NOTE), { key: "Escape" })).toBe(true);
    expect(heard).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", heard, true);
  });

  it("leaves every other key alone", () => {
    shown();
    expect(fireEvent.keyDown(cell(NOTE), { key: "Enter" })).toBe(true);
    expect(tip()).not.toBeNull();
  });
});

describe("a cut column name by key", () => {
  it("shows whole when the focus stands on the head cell itself, as a resizable column's does", () => {
    render(<Shipments sortable={false} resizable />);
    act(() => head(LABEL).focus());
    pass(100);
    expect(tip()!.textContent).toBe(LABEL);
  });

  it("shows whole on the Active cell of grid mode", () => {
    render(<Shipments grid />);
    act(() => head(LABEL).focus());
    pass(100);
    expect(tip()!.textContent).toBe(LABEL);
  });

  it("shows whole with the name of the time zone after it", () => {
    render(
      <LanguageProvider formats={{ timeZone: "Pacific/Kiritimati" }}>
        <Shipments />
      </LanguageProvider>,
    );
    act(() => screen.getByRole("button", { name: /^Due at the depot/ }).focus());
    pass(100);
    expect(tip()!.textContent).toMatch(/^Due at the depot .+/);
  });

  it("is a tab stop while it is cut, where the column can neither be sorted nor resized", () => {
    render(<Shipments sortable={false} />);
    act(() => resized.forEach((report) => report()));
    expect(head(LABEL).tabIndex).toBe(0);
    act(() => head(LABEL).focus());
    pass(100);
    expect(tip()!.textContent).toBe(LABEL);
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(0);
    act(() => resized.forEach((report) => report()));
    expect(head(LABEL).hasAttribute("tabindex")).toBe(false);
  });

  it("adds no tab stop of its own to a sortable head or to the grid", () => {
    const { unmount } = render(<Shipments />);
    act(() => resized.forEach((report) => report()));
    expect(head(LABEL).hasAttribute("tabindex")).toBe(false);
    unmount();
    render(<Shipments grid sortable={false} />);
    act(() => resized.forEach((report) => report()));
    expect(document.querySelectorAll('table [tabindex="0"]')).toHaveLength(1);
  });
});
