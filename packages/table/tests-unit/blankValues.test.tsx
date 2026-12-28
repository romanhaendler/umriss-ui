// @vitest-environment jsdom
/* A text of nothing or of spaces only has a word where it would stand bare, and one box in the list filter. */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useTable } from "../src";

const ROWS = [
  { id: "a", team: "" },
  { id: "b", team: "  " },
  { id: "c", team: "North" },
];

function Teams({ grouped }: { grouped?: boolean }) {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id, defaultGrouping: grouped ? ["team"] : [] });
  return (
    <Table aria-label="Teams">
      <Column value="id" label="Id" rowHeader />
      <Column value="team" label="Team" filter="list" />
    </Table>
  );
}

describe("A blank value", () => {
  it("is named in the list filter", () => {
    render(<Teams />);
    fireEvent.click(screen.getByRole("button", { name: /filter/i }));
    const box = screen.getByRole("checkbox", { name: "Blank" });
    fireEvent.click(box);
    expect(screen.getAllByRole("rowheader").map((c) => c.textContent)).toEqual(["a", "b"]);
  });

  it("makes one group, named in its header", () => {
    render(<Teams grouped />);
    const fold = screen.getAllByRole("button", { name: /Blank/ });
    expect(fold).toHaveLength(1);
    expect(fold[0]!.closest("tr")!.textContent).toContain("2");
  });
});
