// @vitest-environment jsdom
/* A column's side is decided by its values; without any - a first load, a search
   without a match - by its options, or by what it last held. */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Search, useTable } from "../src";

interface Line {
  id: string;
  qty: number;
  price: number;
  size: number;
}
const LINES: Line[] = [{ id: "a", qty: 3, price: 2, size: 7 }];

function Lines({ rows, loading }: { rows: Line[]; loading?: boolean }) {
  const { Table, Column } = useTable(rows, { rowKey: (l) => l.id });
  return (
    <Table aria-label="Lines" loading={loading}>
      <Search />
      <Column value="id" label="Id" rowHeader />
      <Column value="qty" label="Quantity" aggregate="sum" />
      <Column value="price" label="Price" format={{ decimals: 2 }} />
      <Column value="size" label="Size" />
    </Table>
  );
}

const side = (el: Element) => (/numeric/.test(el.className) ? "end" : "start");
const heads = () => screen.getAllByRole("columnheader").map(side);
const feet = (container: HTMLElement) => Array.from(container.querySelectorAll("tfoot td")).map(side);

describe("Without a row to look at", () => {
  it("a number format or a sum says numeric on the first load", () => {
    const { container } = render(<Lines rows={[]} loading />);
    expect(heads()).toEqual(["start", "end", "end", "start"]);
    expect(Array.from(container.querySelectorAll("tbody tr:first-child > *")).map((c) => /end|numeric/i.test(c.outerHTML))).toEqual([false, true, true, false]);
  });

  it("a search without a match keeps head and footer where they were", () => {
    const { container } = render(<Lines rows={LINES} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "nothing" } });
    expect(heads()).toEqual(["start", "end", "end", "end"]);
    expect(feet(container)[1]).toBe("end");
  });

  it("an emptied table keeps the side each column had", () => {
    const { rerender } = render(<Lines rows={LINES} />);
    rerender(<Lines rows={[]} />);
    expect(heads()).toEqual(["start", "end", "end", "end"]);
  });
});
