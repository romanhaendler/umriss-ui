// @vitest-environment jsdom
/* One column of numbers and texts, letters written two ways, and a deleted row in a selection. */

import { act, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useTable } from "../src";
import { tableModel } from "../src/model/tableModel";

const ids = (rows: readonly { v: unknown }[]) => rows.map((r) => String(r.v));

describe("sorting and searching mixed data", () => {
  const column = { id: "v", value: (r: { v: string | number }) => r.v };
  const sorted = (values: (string | number)[]) =>
    ids(tableModel(values.map((v) => ({ v })), [column], { sort: { column: "v", direction: "asc" }, page: 1, pageSize: 0 }).filtered);

  it("puts every number before every text, whatever order the rows came in", () => {
    const expected = ["2", "9", "10", "9a", "10", "abc"];
    const values = [2, "9a", 10, "abc", 9, "10"];
    for (let i = 0; i < values.length; i++) expect(sorted([...values.slice(i), ...values.slice(0, i)])).toEqual(expected);
  });

  it("finds a composed é and an e with a combining accent by either", () => {
    const rows = [{ v: "\u00e9clair" }, { v: "e\u0301clair" }];
    for (const search of ["\u00e9", "e\u0301"]) expect(tableModel(rows, [column], { search, page: 1, pageSize: 0 }).filtered).toHaveLength(2);
  });
});

describe("a deleted selected row", () => {
  it("is reported once", () => {
    const report = vi.fn();
    let pick: (key: string) => void;
    function Table({ rows }: { rows: { id: string }[] }) {
      const t = useTable(rows, { rowKey: (r) => r.id, onSelectionChange: report });
      pick = (key) => t.selection.set([key], true);
      return (
        <t.Table aria-label="T" selectable>
          <t.Column value="id" label="Id" />
        </t.Table>
      );
    }
    const rows = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const view = render(<Table rows={rows} />);
    act(() => pick("a"));
    act(() => pick("b"));
    report.mockClear();
    view.rerender(<Table rows={rows.slice(1)} />);
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(["b"], ["b"]);
  });
});
