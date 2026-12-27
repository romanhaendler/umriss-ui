// @vitest-environment jsdom
/* The edited row is removed, or leaves the page, while someone types: what is
   typed reaches no other row, a removed row's draft is not reported, a cell's
   edit is reported once and a Row draft waits for its Save (ADR-0036). */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import { Pagination, useTable } from "../src";

interface Order {
  id: string;
  name: string;
  qty: number;
  done: boolean;
}

const ORDERS: Order[] = [1, 2, 3, 4, 5, 6].map((i) => ({ id: `r${i}`, name: `R${i}`, qty: i * 10, done: false }));
const REMOVED = ORDERS.filter((o) => o.id !== "r3");
const MOVED = ORDERS.map((o) => (o.id === "r3" ? { ...o, qty: 100 } : o));
const FILTERED = ORDERS.map((o) => (o.id === "r3" ? { ...o, name: "gone" } : o));

interface Spies {
  cell: ReturnType<typeof vi.fn>;
  row: ReturnType<typeof vi.fn>;
}
type Kind = "paged" | "filtered" | "grouped" | "virtual";

function Grid({ rows, spies, mode, kind = "paged" }: { rows: Order[]; spies: Spies; mode: "cell" | "row"; kind?: Kind }) {
  const t = useTable(rows, {
    rowKey: (o) => o.id,
    defaultSort: { column: "qty", direction: "asc" },
    ...(kind === "paged" && { pageSize: 4 }),
    ...(kind === "virtual" && { virtual: true }),
    ...(kind === "grouped" && { defaultGrouping: ["done"] }),
    ...(kind === "filtered" && { initialView: { search: "R" } }),
  });
  const { Table, Column } = t;
  return (
    <>
      {kind === "paged" && <Pagination of={t} />}
      <Table grid aria-label="Orders" maxHeight={kind === "virtual" ? "200px" : undefined} editMode={mode === "row" ? "row" : undefined} onCellEdit={spies.cell as never} onRowSave={spies.row as never}>
        <Column value="name" label="Name" edit="text" />
        <Column value="qty" label="Qty" />
        <Column value="done" label="Done" groupLabel={(v) => (v ? "Closed" : "Open")} />
      </Table>
    </>
  );
}

/* What a user's keyboard does: keys go to whatever has the focus, and a
   printable key that is not refused changes a focused field. */
function type(text: string) {
  for (const key of text) {
    const target = document.activeElement as HTMLElement;
    if (fireEvent.keyDown(target, { key }) && target instanceof HTMLInputElement) fireEvent.change(target, { target: { value: target.value + key } });
  }
}
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const open = () => {
  act(() => screen.getByText("R3").closest<HTMLElement>("td")!.focus());
  press("Enter");
  const input = document.activeElement as HTMLInputElement;
  fireEvent.change(input, { target: { value: "half" } });
  return input;
};
const spies = (): Spies => ({ cell: vi.fn(), row: vi.fn() });

const setUp = (mode: "cell" | "row", kind: Kind = "paged", strict = false) => {
  const on = spies();
  const wrap = (rows: Order[]) => {
    const grid = <Grid rows={rows} spies={on} mode={mode} kind={kind} />;
    return strict ? <StrictMode>{grid}</StrictMode> : grid;
  };
  const { rerender } = render(wrap(ORDERS));
  open();
  return { on, update: (rows: Order[]) => rerender(wrap(rows)) };
};
const inTable = () => screen.getByRole(screen.queryByRole("grid") ? "grid" : "treegrid").contains(document.activeElement);

describe.each([false, true])("StrictMode %s", (strict) => {
  describe.each(["cell", "row"] as const)("editMode %s", (mode) => {
    it.each(["paged", "filtered", "grouped", "virtual"] as const)("a removed row takes its draft with it (%s)", (kind) => {
      const { on, update } = setUp(mode, kind, strict);
      update(REMOVED);
      expect(inTable()).toBe(true);
      type(" done x");
      press("Enter");
      press("F2");
      update(REMOVED.map((o) => ({ ...o })));
      type("y");
      press("Enter");
      expect(on.cell).not.toHaveBeenCalled();
      expect(on.row).not.toHaveBeenCalled();
      expect(screen.queryByRole("textbox")).toBeNull();
    });
  });

  describe.each([
    ["sorted to another page", "paged", MOVED],
    ["filtered out", "filtered", FILTERED],
  ] as const)("a row %s", (_, kind, after) => {
    it("ends a cell's edit with one report, and nothing further is typed anywhere", () => {
      const { on, update } = setUp("cell", kind, strict);
      update([...after]);
      expect(inTable()).toBe(true);
      type(" done");
      press("Enter");
      expect(on.cell.mock.calls.map(([e]) => [e.rowKey, e.value])).toEqual([["r3", "half"]]);
      expect(screen.queryByRole("textbox")).toBeNull();
    });

    it("keeps a Row draft with its row, saved only by Save", () => {
      const { on, update } = setUp("row", kind, strict);
      update([...after]);
      expect(inTable()).toBe(true);
      type(" done");
      press("Enter");
      /* After an arrow the keys walk again; another row does not open. */
      press("ArrowDown");
      press("ArrowUp");
      press("Enter");
      type("x");
      expect(screen.queryByRole("textbox")).toBeNull();
      expect(on.row).not.toHaveBeenCalled();
      update([...ORDERS]);
      expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("half");
      fireEvent.click(screen.getByRole("button", { name: /^Save/ }));
      expect(on.row.mock.calls.map(([e]) => [e.rowKey, e.changes])).toEqual([["r3", { name: "half" }]]);
      expect(on.cell).not.toHaveBeenCalled();
    });
  });
});

describe("After the edited row is gone", () => {
  it("an arrow lets the keys edit again", () => {
    const { update } = setUp("cell");
    update(REMOVED);
    press("ArrowDown");
    press("ArrowUp");
    type("z");
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("z");
  });

  it("a click lets the keys edit again", () => {
    const { update } = setUp("cell");
    update(REMOVED);
    const cell = screen.getByText("R5").closest<HTMLElement>("td")!;
    act(() => cell.focus());
    fireEvent.click(cell);
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("R5");
  });

  it("a focused checkbox's Space does not tick the row that took its place", () => {
    const picked = vi.fn();
    function Boxes({ rows }: { rows: Order[] }) {
      const { Table, Column } = useTable(rows, { rowKey: (o) => o.id, onSelectionChange: picked });
      return (
        <Table grid selectable aria-label="Orders">
          <Column value="name" label="Name" />
        </Table>
      );
    }
    const { rerender } = render(<Boxes rows={ORDERS} />);
    act(() => screen.getAllByRole("checkbox")[3]!.focus());
    rerender(<Boxes rows={REMOVED} />);
    press(" ");
    expect(picked).not.toHaveBeenCalled();
  });
});
