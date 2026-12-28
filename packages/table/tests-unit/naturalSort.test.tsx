// @vitest-environment jsdom
/* Text with numbers in it stands by their value wherever a table orders texts: rows, the list filter and groups. */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useTable } from "../src";

const ROWS = ["item 10", "item 9", "01", "1"].map((name) => ({ name }));
const ORDER = ["01", "1", "item 9", "item 10"];

function Items({ grouped }: { grouped?: boolean }) {
  const { Table, Column } = useTable(ROWS, {
    rowKey: (r) => r.name,
    defaultSort: { column: "name", direction: "asc" },
    defaultGrouping: grouped ? ["name"] : [],
  });
  return (
    <Table aria-label="Items">
      <Column value="name" label="Name" rowHeader filter="list" />
    </Table>
  );
}

describe("Natural order of text", () => {
  it("sorts the rows and the list filter's values, keeping 01 and 1 two values", () => {
    render(<Items />);
    expect(screen.getAllByRole("rowheader").map((c) => c.textContent)).toEqual(ORDER);
    fireEvent.click(screen.getByRole("button", { name: /filter/i }));
    const labels = screen.getAllByRole("checkbox").map((c) => (c as HTMLInputElement).labels?.[0]?.textContent);
    expect(labels.filter((l) => ORDER.includes(l!))).toEqual(ORDER);
  });

  it("orders the groups", () => {
    render(<Items grouped />);
    const groups = screen.getAllByRole("button", { expanded: true }).map((b) => b.closest("tr")!.textContent!);
    expect(groups.map((t) => ORDER.find((o) => t.startsWith(o)))).toEqual(ORDER);
  });
});
