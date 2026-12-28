// @vitest-environment jsdom
/* What the focus, a blank choice and a lone sign do in the less usual setups. */

import { expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { DEFAULT_WORDING as W } from "@umriss-ui/core";
import { useTable } from "../src";

type Row = { id: string; team: string; qty: number };
const ROWS: Row[] = [
  { id: "a", team: "North", qty: 30 },
  { id: "b", team: "South", qty: 4 },
];

it("focusCell in a virtual table puts the focus on a row that already stands", () => {
  let focusCell!: (key: string, column: string) => boolean;
  function Virtual() {
    const t = useTable(ROWS, { rowKey: (r) => r.id, virtual: true });
    focusCell = t.focusCell;
    return (
      <t.Table aria-label="Rows" grid maxHeight="300px">
        <t.Column value="team" label="Team" />
      </t.Table>
    );
  }
  render(<Virtual />);
  act(() => void focusCell("b", "team"));
  expect(document.activeElement?.textContent).toBe("South");
});

it("one Blank choice asks the server for every blank value", () => {
  const onRequest = vi.fn();
  function Served() {
    const t = useTable(ROWS, { rowKey: (r) => r.id, server: true, rowCount: 2, onRequest, filterOptions: () => ["", "  ", "North"] });
    return (
      <t.Table aria-label="Rows">
        <t.Column value="team" label="Team" filter="list" />
      </t.Table>
    );
  }
  render(<Served />);
  fireEvent.click(screen.getByRole("button", { name: /Filter Team/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: W.blankValue }));
  expect((onRequest.mock.lastCall![0] as { conditions: unknown }).conditions).toEqual({ team: ["", "  "] });
  expect(screen.getAllByText(W.blankValue)).toHaveLength(2);
});

it("a sign left alone in a Row draft's number is saved as the emptied field it becomes", () => {
  const onRowSave = vi.fn();
  function Draft() {
    const t = useTable(ROWS, { rowKey: (r) => r.id });
    return (
      <t.Table aria-label="Rows" grid editMode="row" onRowSave={onRowSave}>
        <t.Column value="team" label="Team" rowHeader edit="text" />
        <t.Column value="qty" label="Qty" edit="number" />
      </t.Table>
    );
  }
  const { container } = render(<Draft />);
  const cells = container.querySelectorAll<HTMLElement>('tr[data-motion="a"] > *');
  act(() => cells[0]!.focus());
  fireEvent.keyDown(cells[0]!, { key: "Enter" });
  const [team, qty] = Array.from(cells, (cell) => cell.querySelector("input")!);
  act(() => qty!.focus());
  fireEvent.change(qty!, { target: { value: "-" } });
  act(() => team!.focus());
  expect(qty!.value).toBe("");
  fireEvent.keyDown(team!, { key: "Enter" });
  expect((onRowSave.mock.lastCall![0] as { changes: unknown }).changes).toEqual({ qty: null });
});
