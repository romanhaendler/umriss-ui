// @vitest-environment jsdom
/* Folded groups are what a table shows although no row stands: while it loads
   over them they stay, and so do the counts and the pager's text. */

import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Pagination, groupPath, useTable } from "../src";

const ROWS = Array.from({ length: 6 }, (_, i) => ({ id: `r${i}`, line: i % 2 ? "One" : "Two" }));

function Folded({ loading = false }: { loading?: boolean }) {
  const { Table: Frame, Column } = useTable(ROWS, {
    rowKey: (r) => r.id,
    defaultGrouping: ["line"],
    initialView: { folded: [groupPath(["One"]), groupPath(["Two"])] },
  });
  return (
    <Frame aria-label="Rows" loading={loading}>
      <Column value="id" label="Id" rowHeader />
      <Column value="line" label="Line" />
      <Pagination />
    </Frame>
  );
}

it("keeps the pager's text over groups that are all folded", () => {
  const { rerender } = render(<Folded />);
  const said = screen.getByRole("navigation").textContent;
  rerender(<Folded loading />);
  expect(screen.getAllByRole("button", { name: /One|Two/ }).length).toBeGreaterThan(1);
  expect(screen.getByRole("navigation").textContent).toBe(said);
});
