// @vitest-environment jsdom
/* A computed number's sum is written as its cells are, the totals line stays
   while rows load, and Enter in the search submits no form. */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Search, useTable } from "../src";

interface Row {
  id: string;
  amount: number;
}

function Sums({ rows, loading, aggregate = "sum" }: { rows: Row[]; loading?: boolean; aggregate?: "sum" | "avg" }) {
  const { Table, Column } = useTable(rows, { rowKey: (r) => r.id });
  return (
    <Table aria-label="Sums" loading={loading}>
      <Search />
      <Column value="id" label="Id" rowHeader />
      <Column value="amount" label="Amount" aggregate={aggregate} />
    </Table>
  );
}

const rows = (...amounts: number[]) => amounts.map((amount, i) => ({ id: `r${i}`, amount }));
const total = (container: HTMLElement) => container.querySelector("tfoot [data-footer]")?.textContent;

describe("A sum of computed numbers", () => {
  it.each([
    [[3 * 0.1, 3 * 1.1, 2], "sum", "5.6"],
    [[0.1 + 0.2], "sum", "0.3"],
    [[3 * 0.1, 3 * 1.1, 2], "avg", "1.87"],
  ] as const)("%j %s reads %s", (amounts, aggregate, written) => {
    const { container } = render(<Sums rows={rows(...amounts)} aggregate={aggregate} />);
    expect(total(container)!.replace(/^\D+/, "")).toBe(written);
  });
});

describe("The totals line", () => {
  it("stays, with its figures, while rows are reloaded", () => {
    const { container, rerender } = render(<Sums rows={rows(1, 2)} />);
    const before = total(container);
    rerender(<Sums rows={rows(1, 2)} loading />);
    expect(total(container)).toBe(before);
  });

  it("stands empty on the first load", () => {
    const { container } = render(<Sums rows={[]} loading />);
    expect(container.querySelector("tfoot tr")!.textContent!.trim()).toBe("");
  });
});

describe("Enter in the search", () => {
  it("is not left to the form around the table", () => {
    render(<Sums rows={rows(1)} />);
    expect(fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Enter" })).toBe(false);
  });
});
