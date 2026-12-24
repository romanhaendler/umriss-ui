// @vitest-environment jsdom
/* A control that takes itself away - "Reset", the last tag, an action that
   removes its own row, a pager's step - hands its focus on: it never falls to
   the body, from where the next Tab begins at the top of the page. */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { ColumnGroup, ColumnMenu, Pagination, Search, Toolbar, groupPath, useTable } from "../src";
import type { TableRequest, TableView } from "../src";

interface Order {
  id: string;
  line: string;
  amount: number;
}
const ORDERS: Order[] = Array.from({ length: 6 }, (_, i) => ({ id: `A-${i}`, line: i % 2 ? "One" : "Two", amount: i }));

let setRows: (rows: Order[]) => void = () => undefined;
let answer: () => void = () => undefined;
const capture = { rows: (set: typeof setRows) => { setRows = set; }, answer: (give: () => void) => { answer = give; } };

function Orders({ toolbar = true, menu = true, grid = false, start, grouping }: { toolbar?: boolean; menu?: boolean; grid?: boolean; start?: TableView; grouping?: string[] }) {
  const [rows, set] = useState(ORDERS);
  capture.rows(set);
  const { Table: Frame, Column, RowActions, Action } = useTable(rows, { rowKey: (o) => o.id, pageSize: 2, initialView: start, defaultGrouping: grouping });
  return (
    <Frame aria-label="Orders" grid={grid} selectable>
      {toolbar && (
        <Toolbar>
          <Search />
          {menu && <ColumnMenu />}
        </Toolbar>
      )}
      <Column value="id" label="Order" rowHeader />
      <Column value="line" label="Line" filter="list" />
      <Column value="amount" label="Amount" />
      <RowActions>
        <Action bulk onSelect={(gone) => set((old) => old.filter((o) => !gone.includes(o)))}>
          Drop
        </Action>
      </RowActions>
      <Pagination />
    </Frame>
  );
}

const active = () => document.activeElement as HTMLElement;
const press = (name: string | RegExp) => {
  const button = screen.getByRole("button", { name });
  act(() => button.focus());
  fireEvent.click(button);
};
const area = () => document.querySelector("table")!.parentElement;

describe("a control of the toolbar that leaves", () => {
  it.each([
    ["Reset", { search: "A" }],
    ["Remove Line: One", { conditions: { line: ["One"] } }],
  ])("hands the focus of %s to the toolbar's first button", (name, start) => {
    render(<Orders start={start} />);
    press(name);
    expect(active()).toBe(screen.getByRole("button", { name: "Columns" }));
  });

  it("and of the grouping's tag, from its menu too", () => {
    const { unmount } = render(<Orders grouping={["line"]} />);
    press("Remove grouping");
    expect(active()).toBe(screen.getByRole("button", { name: "Columns" }));
    unmount();
    render(<Orders grouping={["line"]} />);
    press(/^Grouped by/);
    const item = screen.getByRole("menuitem", { name: "Stop grouping by Line" });
    act(() => item.focus());
    fireEvent.click(item);
    expect(active()).toBe(screen.getByRole("button", { name: "Columns" }));
  });

  it("goes to the table where the toolbar has no button left - not to the search, where a phone would open its keyboard", () => {
    const { unmount } = render(<Orders menu={false} start={{ search: "A" }} />);
    press("Reset");
    expect(active()).toBe(area());
    unmount();
    render(<Orders toolbar={false} start={{ conditions: { line: ["One"] } }} />);
    press("Reset");
    expect(active()).toBe(area());
  });

  it("takes no focus that had left it before", () => {
    render(<Orders start={{ search: "A" }} />);
    const reset = screen.getByRole("button", { name: "Reset" });
    act(() => reset.focus());
    act(() => reset.blur());
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    expect(active()).toBe(document.body);
  });
});

describe("a row that leaves with the focus in it", () => {
  it("hands it to the table", () => {
    render(<Orders />);
    press("Drop: A-0");
    expect(screen.queryByText("A-0")).toBeNull();
    expect(active()).toBe(area());
  });

  it("as a bulk action's button hands it to the toolbar", () => {
    render(<Orders />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Select A-0" }));
    press("Drop");
    expect(active()).toBe(screen.getByRole("button", { name: "Columns" }));
  });
});

describe("a grid whose rows leave", () => {
  it("keeps the focus on a cell when the rows come back that took an open row draft with them", () => {
    function Drafted({ rows }: { rows: Order[] }) {
      const { Table: Frame, Column } = useTable(rows, { rowKey: (o) => o.id });
      return (
        <Frame aria-label="Orders" grid editMode="row" onRowSave={() => undefined}>
          <Column value="id" label="Order" rowHeader />
          <Column value="line" label="Line" edit="text" />
        </Frame>
      );
    }
    const { rerender } = render(<Drafted rows={ORDERS} />);
    fireEvent.click(document.querySelector("tbody td")!);
    expect(active().tagName).toBe("INPUT");
    rerender(<Drafted rows={[]} />);
    expect(active().tagName).toBe("TD");
    rerender(<Drafted rows={ORDERS} />);
    expect(active()).not.toBe(document.body);
  });

  it("keeps the focus in the table when a column's filter goes with the last row", () => {
    function Filtered({ rows }: { rows: Order[] }) {
      const { Table: Frame, Column } = useTable(rows, { rowKey: (o) => o.id });
      return (
        <Frame aria-label="Orders" grid>
          <Column value="id" label="Order" rowHeader />
          <Column value="line" label="Line" filter="list" />
        </Frame>
      );
    }
    const { rerender } = render(<Filtered rows={ORDERS} />);
    press("Filter Line");
    act(() => screen.getByRole("checkbox", { name: "One" }).focus());
    rerender(<Filtered rows={[]} />);
    expect(active()).toBe(area());
  });
});

describe("the pager", () => {
  it("moves a focus from a step that fewer rows disable, on one page to the page size", () => {
    render(<Orders />);
    press("Next page");
    expect(active()).toBe(screen.getByRole("button", { name: "Next page" }));
    act(() => setRows(ORDERS.slice(0, 4)));
    expect(active()).toBe(screen.getByRole("button", { name: "Previous page" }));
    act(() => setRows(ORDERS.slice(0, 2)));
    expect(active()).toBe(screen.getByRole("combobox", { name: "Rows per page" }));
  });
});

describe("a server's group that folds", () => {
  it("gives the focus to its fold once the answer is in", () => {
    function Server() {
      const [asked, ask] = useState<TableRequest | undefined>();
      const [answers, setAnswers] = useState<TableRequest | undefined>();
      capture.answer(() => setAnswers(asked));
      const folded = (answers?.folded.length ?? 0) > 0;
      const t = useTable(answers ? (folded ? [] : ORDERS.slice(0, 1)) : [], {
        rowKey: (o) => o.id,
        server: true,
        rowCount: 1,
        onRequest: ask,
        answers,
        defaultGrouping: ["line", "amount"],
        groups: [
          { path: ["Two"], count: 1, at: 0 },
          { path: ["Two", 0], count: 1, at: 0 },
        ],
      });
      return (
        <t.Table aria-label="Orders">
          <t.Column value="id" label="Order" rowHeader />
          <t.Column value="line" label="Line" />
          <t.Column value="amount" label="Amount" />
        </t.Table>
      );
    }
    render(<Server />);
    act(() => answer());
    const fold = () => document.querySelector<HTMLElement>(`[data-fold-path='${groupPath(["Two", 0])}']`)!;
    act(() => fold().focus());
    fireEvent.click(fold());
    act(() => answer());
    expect(fold().getAttribute("aria-expanded")).toBe("false");
    expect(active()).toBe(fold());
  });
});

describe("the grid's one tab stop", () => {
  const stops = () => Array.from(area()!.querySelectorAll<HTMLElement>("table [tabindex='0'], table a[href]:not([tabindex='-1'])"));

  it("is no blank cell of the column groups' row while the table loads", () => {
    function Loading({ loading }: { loading: boolean }) {
      const { Table: Frame, Column } = useTable(loading ? [] : ORDERS, { rowKey: (o) => o.id });
      return (
        <Frame aria-label="Orders" grid loading={loading}>
          <Column value="id" label="Order" rowHeader />
          <ColumnGroup label="Measured">
            <Column value="amount" label="Amount" />
          </ColumnGroup>
        </Frame>
      );
    }
    const { rerender } = render(<Loading loading />);
    expect(stops().map((e) => e.textContent)).toEqual(["Order"]);
    rerender(<Loading loading={false} />);
    expect(stops().map((e) => e.textContent)).toEqual(["A-0"]);
  });

  it("is the cell alone once a click outside ended the edit of a linked cell", () => {
    function Linked() {
      const { Table: Frame, Column } = useTable(ORDERS, { rowKey: (o) => o.id });
      return (
        <Frame aria-label="Orders" grid rowHref={(o) => `#${o.id}`} onCellEdit={() => undefined}>
          <Column value="id" label="Order" rowHeader edit="text" />
        </Frame>
      );
    }
    render(<Linked />);
    fireEvent.click(screen.getByText("A-1").closest("th")!);
    expect(active().tagName).toBe("INPUT");
    fireEvent.mouseDown(document.body);
    expect(stops().map((e) => e.tagName)).toEqual(["TH"]);
  });
});

describe("an edit a day of the calendar ends", () => {
  it("gives the focus back to its cell, though the field takes it first", () => {
    function Dated() {
      const { Table: Frame, Column } = useTable([{ id: "a", due: new Date(2026, 2, 14) }], { rowKey: (o) => o.id });
      return (
        <Frame aria-label="Orders" grid onCellEdit={() => undefined}>
          <Column value="id" label="Order" rowHeader />
          <Column value="due" label="Due" format="date" edit="date" />
        </Frame>
      );
    }
    render(<Dated />);
    const cell = document.querySelector<HTMLElement>("tbody td")!;
    fireEvent.click(cell);
    const day = screen.getByRole("button", { name: /17 March/ });
    act(() => day.focus());
    fireEvent.click(day);
    expect(active()).toBe(cell);
  });
});
