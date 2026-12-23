// @vitest-environment jsdom
/* `absent` changes what an absent value looks like, and nothing else. */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DEFAULT_WORDING } from "@umriss-ui/core";
import { csv, useTable } from "../src";
import type { Table } from "../src";

interface Item {
  id: string;
  open: boolean;
  count: number | null;
}
const ITEMS: Item[] = [
  { id: "a", open: true, count: null },
  { id: "b", open: true, count: 2 },
  { id: "c", open: false, count: Number.NaN },
  { id: "d", open: true, count: 5 },
];

let current: Table<Item> | null = null;
const capture = (t: Table<Item>) => {
  current = t;
};

function List({ word = "missing" }: { word?: string }) {
  const t = useTable(ITEMS, { rowKey: (r) => r.id });
  capture(t);
  const { Table: Frame, Column } = t;
  return (
    <Frame aria-label="Items">
      <Column value="id" label="Item" rowHeader />
      {/* A new function and a new node on every render: neither may loop. */}
      <Column value="count" label="Count" aggregate="sum" absent={(r) => (r.open ? <em>{word}</em> : null)} />
      <Column id="note" label="Note" value={() => null} absent={<em>none</em>} />
    </Frame>
  );
}

const cells = (column: number) =>
  [...document.querySelectorAll("tbody tr")].map((tr) => tr.children[column]!.textContent);
const dash = `—${DEFAULT_WORDING.cellAbsentValue}`;

describe("absent content", () => {
  it("stands for an absent value, by row, and the dash stands where it gives nothing", () => {
    const { rerender } = render(<List />);
    expect(cells(1)).toEqual(["missing", "2", dash, "5"]);
    expect(cells(2)).toEqual(["none", "none", "none", "none"]);
    rerender(<List word="open" />);
    expect(cells(1)).toEqual(["open", "2", dash, "5"]);
  });

  it("leaves sort order, footer sum and export as they are", () => {
    render(<List />);
    expect(document.querySelector("tfoot")!.textContent).toContain("7");
    fireEvent.click(screen.getByRole("button", { name: /Count/ }));
    expect(cells(0)).toEqual(["b", "d", "a", "c"]);
    fireEvent.click(screen.getByRole("button", { name: /Count/ }));
    expect(cells(0)).toEqual(["d", "b", "a", "c"]);
    const file = current!.exportAs(csv);
    expect(file).not.toContain("missing");
    expect(file).not.toContain("none");
    expect(file).toContain("\r\na,\r\n");
  });
});
