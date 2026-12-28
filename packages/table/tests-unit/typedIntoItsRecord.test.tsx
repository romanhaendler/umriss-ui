// @vitest-environment jsdom
/* What a key or a choice does to a draft, and what a view or a sort makes of data from outside. */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useTable } from "../src";
import { useEffect } from "react";
import type { TableView } from "../src";

interface Order {
  id: string;
  name: string;
  qty: number;
}
const ORDERS: Order[] = [1, 2, 3].map((i) => ({ id: `r${i}`, name: `name ${i}`, qty: i * 10 }));

interface Props {
  rows?: Order[];
  loading?: boolean;
  rowMode?: boolean;
  drop?: boolean;
  validate?: boolean;
  onCell?: (e: unknown) => void;
  onSave?: (e: unknown) => void;
}

let api: { setView: (view: TableView) => void; toggleColumn: (id: never) => void };

function Grid({ rows = ORDERS, loading, rowMode, drop, validate, onCell, onSave }: Props) {
  const t = useTable(rows, { rowKey: (o) => o.id });
  useEffect(() => {
    api = t as never;
  });
  const { Table, Column, RowDetail } = t;
  return (
    <Table grid aria-label="Orders" loading={loading} editMode={rowMode ? "row" : "cell"} onCellEdit={onCell as never} onRowSave={onSave as never}>
      <Column value="id" label="Id" rowHeader />
      <Column value="name" label="Name" edit="text" validate={validate ? (v) => (String(v ?? "").length < 3 ? "Too short" : null) : undefined} />
      <Column value="qty" label="Qty" edit="number" />
      {!drop && <Column key="note" value={(o) => `note ${o.id}`} id="note" label="Note" edit="text" />}
      <RowDetail>{(o) => <input aria-label={`in ${o.id}`} />}</RowDetail>
    </Table>
  );
}

const active = () => document.activeElement as HTMLElement;
const press = (key: string, more: object = {}) => fireEvent.keyDown(active(), { key, ...more });
const cellOf = (text: string) => screen.getByText(text, { selector: "span, td, th, div" }).closest<HTMLElement>("td, th")!;
const stand = (text: string) => act(() => cellOf(text).focus());
const field = () => active() as HTMLInputElement;
const enter = (value: string) => fireEvent.change(field(), { target: { value } });

describe("typing while the data move", () => {
  it("keeps the keys working while `loading` keeps the rows", () => {
    const onCell = vi.fn();
    const { rerender } = render(<Grid onCell={onCell} />);
    stand("name 1");
    rerender(<Grid onCell={onCell} loading />);
    press("ArrowDown");
    expect(active().textContent).toBe("name 2");
    press("Enter");
    enter("changed");
    press("Enter");
    expect(onCell).toHaveBeenCalledWith(expect.objectContaining({ rowKey: "r2", value: "changed" }));
  });

  it("reports a value typed back to what the editor opened with, when the row has moved on", () => {
    const onCell = vi.fn();
    const { rerender } = render(<Grid onCell={onCell} />);
    stand("30");
    press("Enter");
    rerender(<Grid onCell={onCell} rows={ORDERS.map((o) => (o.id === "r3" ? { ...o, qty: 77 } : o))} />);
    enter("31");
    enter("30");
    press("Enter");
    expect(onCell).toHaveBeenCalledWith(expect.objectContaining({ rowKey: "r3", value: 30 }));
  });

  it.each([
    ["AltGr", "@", { ctrlKey: true, altKey: true, modifierAltGraph: true }],
    ["Option", "€", { altKey: true }],
  ])("types a sign that needs %s", (_, sign, modifiers) => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    render(<Grid />);
    stand("name 1");
    press(sign, modifiers);
    expect(field().value).toBe(sign);
    vi.restoreAllMocks();
  });

  it("reports the field a typed sign was deleted from as empty", async () => {
    const onCell = vi.fn();
    render(<Grid onCell={onCell} />);
    stand("30");
    press("-");
    await act(async () => {});
    enter("");
    press("Enter");
    expect(onCell).toHaveBeenCalledWith(expect.objectContaining({ rowKey: "r3", value: null }));
  });
});

describe("a Row draft and its columns", () => {
  const edit = (props: Props) => {
    const view = render(<Grid {...props} rowMode />);
    stand("name 2");
    press("Enter");
    enter("new");
    return view;
  };
  const save = () => fireEvent.click(screen.getByRole("button", { name: /^Save/ }));

  it("saves a hidden column's untouched field as unchanged, whoever wrote it meanwhile", () => {
    const onSave = vi.fn();
    const { rerender } = edit({ onSave });
    act(() => api.toggleColumn("note" as never));
    rerender(<Grid onSave={onSave} rowMode rows={ORDERS.map((o) => ({ ...o }))} />);
    save();
    expect(onSave.mock.calls[0]![0].changes).toEqual({ name: "new" });
  });

  it("leaves a column that no longer exists out of the report", () => {
    const onSave = vi.fn();
    const { rerender } = edit({ onSave });
    rerender(<Grid onSave={onSave} rowMode drop />);
    save();
    expect(onSave.mock.calls[0]![0].changes).toEqual({ name: "new" });
  });

  it("validates a hidden column, and says which field and why under the head", () => {
    const onSave = vi.fn();
    const view = render(<Grid onSave={onSave} rowMode validate />);
    stand("name 2");
    press("Enter");
    enter("a");
    act(() => api.toggleColumn("name" as never));
    save();
    expect(onSave).not.toHaveBeenCalled();
    expect(view.container.querySelector("tbody")!.textContent).toContain("Name: Too short");
  });

  it("lets the edited row's detail take the focus", () => {
    render(<Grid rowMode />);
    fireEvent.click(screen.getAllByRole("button", { expanded: false })[1]!);
    stand("name 2");
    press("Enter");
    act(() => screen.getByLabelText("in r2").focus());
    expect(active()).toBe(screen.getByLabelText("in r2"));
  });
});

describe("views and data from outside", () => {
  it.each([
    [{ page: "x" }],
    [{ page: Number.NaN, pageSize: "ten" }],
    [{ hidden: "name" }],
    [{ search: 5 }],
    [{ order: ["name", "name"] }],
    [{ sort: "qty", widths: 3, conditions: "x", grouping: "name", folded: 1, branches: {}, pinned: [] }],
    [null],
  ])("takes a view of the wrong shape: %j", (view) => {
    const { rerender } = render(<Grid />);
    act(() => api.setView(view as never));
    rerender(<Grid />);
    expect(screen.getAllByRole("columnheader", { name: /^Name/ })).toHaveLength(1);
  });
});
