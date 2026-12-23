// @vitest-environment jsdom
/* The projection is computed in stages: a page turned, a group folded, a
   column hidden or moved does not sort the rows again, nor does a search or a
   filter over rows already sorted; a change of the sort or the rows does. */

import { act, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_FORMATS, LanguageProvider } from "@umriss-ui/core";
import { Pagination, useTable } from "../src";

interface Item {
  id: string;
  grp: string;
  n: number;
}
const rowsOf = (offset: number): Item[] =>
  Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, grp: i % 2 ? "odd" : "even", n: ((i * 7) % 12) + offset }));

let sortCalls = 0;
// Module-level: a stable function, so only the staging is under test.
const counted = (v: string | number) => (sortCalls++, v);

let table: ReturnType<typeof useTable<Item>>;

const capture = (t: typeof table) => {
  table = t;
};

function Subject({ rows, grouped }: { rows: Item[]; grouped: boolean }) {
  const t = useTable(rows, {
    rowKey: (r: Item) => r.id,
    pageSize: 3,
    defaultSort: { column: "n", direction: "asc" },
    defaultGrouping: grouped ? "grp" : undefined,
  });
  capture(t);
  const { Table, Column } = t;
  return (
    <Table empty="none">
      <Column id="id" label="Id" value="id" searchable />
      <Column id="grp" label="Group" value="grp" />
      <Column id="n" label="N" value="n" sortValue={counted} />
      <Pagination />
    </Table>
  );
}

const unchanged = (change: () => void) => {
  const before = sortCalls;
  act(change);
  expect(sortCalls).toBe(before);
};
const recomputed = (change: () => void) => {
  const before = sortCalls;
  act(change);
  expect(sortCalls).toBeGreaterThan(before);
};

describe.each([false, true])("staged pipeline, grouped %s", (grouped) => {
  const rows = rowsOf(0);
  it("a page, a hidden column and a moved one sort nothing again", () => {
    render(<Subject rows={rows} grouped={grouped} />);
    unchanged(() => table.setPage(2));
    unchanged(() => table.toggleColumn("grp"));
    unchanged(() => table.setOrder(["n", "id", "grp"]));
  });

  it("a fold sorts nothing again", () => {
    if (!grouped) return;
    render(<Subject rows={rows} grouped />);
    unchanged(() => table.toggleFold(JSON.stringify(["value:even"])));
    expect(table.folded).toHaveLength(1);
  });

  it("a sort and the rows do, a search only filters the sorted rows", () => {
    const { rerender } = render(<Subject rows={rows} grouped={grouped} />);
    recomputed(() => table.toggleSort("n"));
    unchanged(() => table.setSearch("r1"));
    expect(table.filtered.map((r) => r.id).sort()).toEqual(["r1", "r10", "r11"]);
    recomputed(() => rerender(<Subject rows={rowsOf(1)} grouped={grouped} />));
  });
});

describe("a sorted table's search", () => {
  const rows = rowsOf(0).map((r, i) => ({ ...r, id: `name ${(i * 5) % 12}` }));
  const compareText = vi.fn((a: string, b: string) => a.localeCompare(b));
  const formats = { ...DEFAULT_FORMATS, compareText };
  function Sorted() {
    const t = useTable(rows, { rowKey: (r: Item) => r.id, defaultSort: { column: "id", direction: "asc" } });
    capture(t);
    const { Table, Column } = t;
    return (
      <Table aria-label="Sorted">
        <Column value="id" label="Id" searchable />
      </Table>
    );
  }

  it("filters the sorted rows without comparing them again, in the sort's order", () => {
    render(
      <LanguageProvider formats={formats}>
        <Sorted />
      </LanguageProvider>,
    );
    compareText.mockClear();
    act(() => table.setSearch("name 1"));
    act(() => table.setSearch("name"));
    expect(compareText).not.toHaveBeenCalled();
    act(() => table.setSearch("name 1"));
    expect(table.filtered.map((r) => r.id)).toEqual(["name 1", "name 10", "name 11"]);
  });
});
