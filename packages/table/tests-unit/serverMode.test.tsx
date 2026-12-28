// @vitest-environment jsdom
/* Server mode at the table's interface: the request
   goes out once per change, a fake server with latency answers, and loading,
   list filters, selection, grouping, export and grid mode behave as M1-M5 say.
   Without `server` nothing changes - the rest of the suite is that proof. */

import { StrictMode, useState } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ColumnMenu, Export, Pagination, Search, Toolbar, useTable } from "../src";
import type { TableRequest, TableView, Table } from "../src";

interface Order {
  id: string;
  number: string;
  line: "L1" | "L2" | "L3";
  amount: number;
}

/* The server's rows: 95 orders, which the table never holds at once. */
const ALL: Order[] = Array.from({ length: 95 }, (_, i) => ({
  id: `o${i + 1}`,
  number: `A-${String(i + 1).padStart(3, "0")}`,
  line: (["L1", "L2", "L3"] as const)[i % 3]!,
  amount: (i * 7) % 50,
}));

const LATENCY = 300;

/** What a server does with a view: search, conditions, sort, then the page. */
function answer(view: TableRequest): { rows: Order[]; rowCount: number } {
  const lines = view.conditions.line as readonly string[] | undefined;
  let rows = ALL.filter((o) => o.number.toLowerCase().includes(view.search.toLowerCase()) && (!lines || lines.includes(o.line)));
  for (const level of [...view.sort].reverse()) {
    const key = level.column as keyof Order;
    rows = [...rows].sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * (level.direction === "asc" ? 1 : -1));
  }
  const start = (view.page - 1) * view.pageSize;
  return { rows: rows.slice(start, start + view.pageSize), rowCount: rows.length };
}

let current: Table<Order> | null = null;
const capture = (t: Table<Order>) => {
  current = t;
};
let reports: TableRequest[] = [];
let bulk: (readonly Order[])[] = [];
let exported: string[] = [];

/** A table over the fake server: every view is answered after LATENCY, the
    previous page stays in the meantime, and a late answer to an older view is
    dropped - the caller's business, done the way the demo does it. */
function Server({ grid = false, filterOptions = true, groupable, defaultGrouping, start }: { grid?: boolean; filterOptions?: boolean; groupable?: boolean; defaultGrouping?: string; start?: TableView }) {
  const [data, setData] = useState<{ rows: Order[]; rowCount: number }>({ rows: [], rowCount: 0 });
  const [loading, setLoading] = useState(true);
  const [asked, setAsked] = useState(0);
  const t = useTable(data.rows, {
    rowKey: (o) => o.id,
    pageSize: 10,
    server: true,
    defaultGrouping,
    initialView: start,
    rowCount: data.rowCount,
    onRequest: (view) => {
      reports.push(view);
      const ticket = asked + 1;
      setAsked(ticket);
      setLoading(true);
      setTimeout(() => {
        setAsked((latest) => {
          if (latest === ticket) {
            setData(answer(view));
            setLoading(false);
          }
          return latest;
        });
      }, LATENCY);
    },
    filterOptions: filterOptions ? (column) => (column === "line" ? ["L1", "L2", "L3"] : []) : undefined,
  });
  capture(t);
  const { Table: Frame, Column, RowActions, Action } = t;
  return (
    <Frame selectable loading={loading} grid={grid} groupable={groupable} aria-label="Orders">
      <Pagination />
      <Toolbar>
        <Search placeholder="Search orders" />
        <ColumnMenu />
        <Export onExport={(text) => exported.push(text)} />
      </Toolbar>
      <Column value="number" label="Order" rowHeader />
      <Column value="line" label="Line" filter="list" />
      <Column value="amount" label="Quantity" aggregate="sum" />
      <RowActions>
        <Action bulk onSelect={(rows) => bulk.push(Array.isArray(rows) ? rows : [])}>
          Release
        </Action>
      </RowActions>
    </Frame>
  );
}


const settle = () => act(() => void vi.advanceTimersByTime(LATENCY));
const bodyNumbers = () => Array.from(document.querySelectorAll("tbody th")).map((th) => th.textContent);

beforeEach(() => {
  vi.useFakeTimers();
  reports = [];
  bulk = [];
  exported = [];
});
afterEach(() => {
  vi.useRealTimers();
});

describe("Server mode - the request goes out", () => {
  it("reports the first view once, complete, even under Strict Mode", () => {
    render(
      <StrictMode>
        <Server />
      </StrictMode>,
    );
    expect(reports).toEqual([{ search: "", conditions: {}, sort: [], page: 1, pageSize: 10, grouping: [], folded: [] }]);
  });

  it("asks the server for a view that setView applies exactly where a reader's change would", () => {
    render(<Server />);
    settle();
    act(() => current!.setView({ search: "A-0", widths: { number: 200 } }));
    expect(reports).toEqual([
      { search: "", conditions: {}, sort: [], page: 1, pageSize: 10, grouping: [], folded: [] },
      { search: "A-0", conditions: {}, sort: [], page: 1, pageSize: 10, grouping: [], folded: [] },
    ]);
    // The same request again, with a width of its own: nothing to ask.
    act(() => current!.setView({ search: "A-0", widths: { number: 220 } }));
    expect(reports).toHaveLength(2);
  });

  it("asks once for a later page that setView names before the count of rows is known", () => {
    render(<Server />);
    act(() => current!.setView({ page: 8 }));
    expect(reports.map((r) => r.page)).toEqual([1, 8]);
    settle();
    expect(reports.map((r) => r.page)).toEqual([1, 8]);
    expect(bodyNumbers()[0]).toBe("A-071");
  });

  it("falls back to the last page once the answer says setView's page is past the end", () => {
    render(<Server />);
    act(() => current!.setView({ page: 30 }));
    settle();
    settle();
    expect(reports.map((r) => r.page)).toEqual([1, 30, 10]);
    expect(current!.page).toBe(10);
  });

  it("reports every change of what decides the rows once, and nothing else", () => {
    render(<Server />);
    settle();
    const t = () => current!;
    act(() => t().setSearch("A-0"));
    act(() => t().toggleSort("amount"));
    act(() => t().setFilter("line", ["L2"]));
    act(() => t().setPage(2));
    act(() => t().setPageSize(25));
    // A width, an order, a pin, a fold and a hidden column ask the server nothing.
    act(() => t().setWidth("number", 200));
    act(() => t().setOrder(["amount", "number", "line"]));
    act(() => t().setPin("amount", "end"));
    act(() => t().toggleFold("L1"));
    act(() => t().toggleColumn("line"));
    act(() => t().setPage(2));
    // The request is the five parts that decide the rows, and nothing else.
    expect(reports).toEqual([
      { search: "", conditions: {}, sort: [], page: 1, pageSize: 10, grouping: [], folded: [] },
      { search: "A-0", conditions: {}, sort: [], page: 1, pageSize: 10, grouping: [], folded: [] },
      { search: "A-0", conditions: {}, sort: [{ column: "amount", direction: "asc" }], page: 1, pageSize: 10, grouping: [], folded: [] },
      { search: "A-0", conditions: { line: ["L2"] }, sort: [{ column: "amount", direction: "asc" }], page: 1, pageSize: 10, grouping: [], folded: [] },
      { search: "A-0", conditions: { line: ["L2"] }, sort: [{ column: "amount", direction: "asc" }], page: 2, pageSize: 10, grouping: [], folded: [] },
      { search: "A-0", conditions: { line: ["L2"] }, sort: [{ column: "amount", direction: "asc" }], page: 1, pageSize: 25, grouping: [], folded: [] },
      { search: "A-0", conditions: { line: ["L2"] }, sort: [{ column: "amount", direction: "asc" }], page: 2, pageSize: 25, grouping: [], folded: [] },
    ]);
  });

  it("shows the rows as the server sent them: a sort by the header reports, it does not reorder", () => {
    render(<Server />);
    settle();
    expect(bodyNumbers()).toEqual(ALL.slice(0, 10).map((o) => o.number));
    fireEvent.click(screen.getByRole("button", { name: /Quantity/ }));
    // Until the answer, the table does not sort the page it holds.
    expect(reports.at(-1)!.sort).toEqual([{ column: "amount", direction: "asc" }]);
    settle();
    expect(bodyNumbers()).toEqual(answer(reports.at(-1)!).rows.map((o) => o.number));
  });

  it("pages by the server's count", () => {
    render(<Server />);
    settle();
    const bar = screen.getByRole("navigation", { name: "Pagination" });
    expect(bar.textContent).toContain("1–10 of 95");
    expect(bar.textContent).toContain("Page 1 of 10");
    fireEvent.click(within(bar).getByRole("button", { name: "Next page" }));
    expect(reports.at(-1)!.page).toBe(2);
    settle();
    expect(bodyNumbers()[0]).toBe("A-011");
    expect(bar.textContent).toContain("Page 2 of 10");
  });

  it("sends one request for the last page", () => {
    render(<Server />);
    settle();
    const before = reports.length;
    fireEvent.click(within(screen.getByRole("navigation", { name: "Pagination" })).getByRole("button", { name: "Last page" }));
    expect(reports).toHaveLength(before + 1);
    expect(reports.at(-1)!.page).toBe(10);
  });

  it("counts the matches in the toolbar by the server's count, and offers the way back when nothing matches", () => {
    render(<Server />);
    settle();
    act(() => current!.setSearch("Z"));
    settle();
    expect(screen.getByRole("status").textContent).toBe("0 entries");
    expect(screen.getByText("Nothing matches the search and filters")).toBeTruthy();
  });
});

describe("Server mode - loading (M2)", () => {
  it("shows a page of placeholders before the first answer, then keeps the page it has while the next is on its way", () => {
    const { container } = render(<Server />);
    // Before the first answer: a page's worth.
    expect(container.querySelectorAll("tbody tr[aria-hidden]")).toHaveLength(10);
    settle();
    act(() => current!.setSearch("A-09"));
    settle();
    expect(bodyNumbers()).toHaveLength(6);
    act(() => current!.toggleSort("amount"));
    const table = container.querySelector("table")!;
    expect(table.getAttribute("aria-busy")).toBe("true");
    expect(table.getAttribute("data-stale")).toBe("true");
    expect(bodyNumbers()).toHaveLength(6);
    // No placeholders - only the filler that holds the page's ten lines while a search restricts it.
    expect(container.querySelectorAll("tbody tr[aria-hidden]:not([data-filler])")).toHaveLength(0);
    settle();
    expect(table.getAttribute("aria-busy")).toBeNull();
    expect(table.getAttribute("data-stale")).toBeNull();
  });
});

describe("Server mode - list filters (M4)", () => {
  it("offers the values the application names, not the page's", () => {
    render(<Server />);
    settle();
    act(() => current!.setFilter("line", ["L3"]));
    settle();
    fireEvent.click(screen.getByRole("button", { name: "Filter Line, active" }));
    const panel = screen.getByRole("dialog", { name: "Filter Line" });
    expect(within(panel).getAllByRole("checkbox").map((c) => c.getAttribute("aria-label") ?? c.parentElement!.textContent)).toEqual([
      "L1",
      "L2",
      "L3",
    ]);
  });

  it("warns once where no values are named, and offers the page's", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    render(<Server filterOptions={false} />);
    settle();
    fireEvent.click(screen.getByRole("button", { name: "Filter Line" }));
    expect(warn.mock.calls.some(([m]) => String(m).includes("filterOptions"))).toBe(true);
    warn.mockRestore();
  });
});

describe("Server mode - selection (M5)", () => {
  it("keeps keys of other pages, selects the page with 'select all' and says so, and hands a bulk action every selected row", () => {
    render(<Server />);
    settle();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select A-001" }));
    act(() => current!.setPage(2));
    settle();
    const all = screen.getByRole("checkbox", { name: "Select all on this page" });
    fireEvent.click(all);
    expect(current!.selection.count).toBe(11);
    expect(current!.selection.isSelected("o1")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Release" }));
    expect(bulk[0]!.map((o) => o.number)).toEqual(["A-001", ...ALL.slice(10, 20).map((o) => o.number)]);
    // Deselecting the page leaves page one's key alone.
    fireEvent.click(all);
    expect([...current!.selection.selected]).toEqual(["o1"]);
  });
});

describe("Server mode - what the table does not do over one page", () => {
  it("asks for the grouping the application fixes, from the first request on", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    render(<Server groupable={false} defaultGrouping="line" start={{ grouping: ["number"] }} />);
    settle();
    expect(reports.map((r) => r.grouping)).toEqual([["line"]]);
    warn.mockRestore();
  });

  it("has no footer, and offers grouping - the server answers it, nothing is passed over (M3)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { container } = render(<Server groupable />);
    settle();
    expect(container.querySelector("tfoot")).toBeNull();
    expect(warn.mock.calls.some(([m]) => String(m).includes("`groupable` is passed over"))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Columns" }));
    expect(screen.queryByRole("region", { name: "Grouping" })).not.toBeNull();
    act(() => current!.setGrouping(["line"]));
    expect(current!.grouping).toEqual(["line"]);
    warn.mockRestore();
  });

  it("exports the page, and its button says so", () => {
    render(<Server />);
    settle();
    fireEvent.click(screen.getByRole("button", { name: "Export page" }));
    const lines = exported[0]!.replace("﻿", "").trim().split(/\r?\n/);
    expect(lines).toHaveLength(11);
    expect(lines[1]).toContain("A-001");
  });
});

describe("Server mode - grid mode", () => {
  it("walks the page, and the Active cell stands at the same place on the next one", () => {
    render(<Server grid />);
    settle();
    const cell = screen.getByText("A-003");
    act(() => cell.focus());
    fireEvent.focus(cell);
    act(() => current!.setPage(2));
    settle();
    const stop = document.querySelector<HTMLElement>("table [tabindex='0']")!;
    expect(stop.textContent).toBe("A-013");
  });
});

describe("Server mode - the search waits for a pause in typing", () => {
  const field = () => screen.getByPlaceholderText("Search orders") as HTMLInputElement;
  const type = (text: string) => fireEvent.change(field(), { target: { value: text } });
  const searches = () => reports.map((r) => r.search);
  const PAUSE = 300;
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  it("reports one request 300 ms after the last of four letters, the field showing each at once", () => {
    render(<Server />);
    for (const text of ["p", "pu", "pum", "pump"]) {
      type(text);
      expect(field().value).toBe(text);
      expect(current!.search).toBe(text);
      wait(100);
    }
    expect(searches()).toEqual([""]);
    wait(PAUSE - 100);
    expect(searches()).toEqual(["", "pump"]);
    wait(1000);
    expect(searches()).toEqual(["", "pump"]);
  });

  it("reports at once on Enter, and nothing follows", () => {
    render(<Server />);
    type("pump");
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(searches()).toEqual(["", "pump"]);
    wait(1000);
    expect(searches()).toEqual(["", "pump"]);
  });

  it("reports at once when the field is emptied", () => {
    render(<Server />);
    type("pump");
    wait(PAUSE);
    type("");
    expect(searches()).toEqual(["", "pump", ""]);
  });

  it("reports at once on setSearch, and nothing follows", () => {
    render(<Server />);
    type("pu");
    act(() => current!.setSearch("pump"));
    expect(searches()).toEqual(["", "pump"]);
    wait(1000);
    expect(searches()).toEqual(["", "pump"]);
  });

  it("reports the typed text at once with a page change during the pause, and nothing follows", () => {
    render(<Server />);
    type("A-");
    wait(PAUSE);
    wait(LATENCY);
    type("A-0");
    act(() => current!.setPage(2));
    expect(reports.at(-1)).toMatchObject({ search: "A-0", page: 2 });
    const count = reports.length;
    wait(1000);
    expect(reports.length).toBe(count);
  });

  it("reports nothing when unmounted during the pause", () => {
    const { unmount } = render(<Server />);
    type("pump");
    unmount();
    wait(1000);
    expect(searches()).toEqual([""]);
  });

  it("reports a typed search once under Strict Mode", () => {
    render(
      <StrictMode>
        <Server />
      </StrictMode>,
    );
    type("pump");
    wait(1000);
    expect(searches()).toEqual(["", "pump"]);
  });
});
