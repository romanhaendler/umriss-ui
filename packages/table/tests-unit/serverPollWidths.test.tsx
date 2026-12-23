// @vitest-environment jsdom
/* While an answer is out, placeholders keep the columns' widths. Rows that stay through a poll keep none of
   their own: a width left on a cell would hold its column when it is made narrower later. */

import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { useTable } from "../src";

const rows = [{ id: "a", name: "Bolt" }];

function Poll({ loading, data = rows }: { loading: boolean; data?: typeof rows }) {
  const { Table, Column } = useTable(data, { rowKey: (r) => r.id, server: true, rowCount: data.length, onRequest: () => {} });
  return (
    <Table aria-label="Items" loading={loading}>
      <Column value="name" label="Name" />
    </Table>
  );
}

const widths = () => Array.from(document.querySelectorAll<HTMLTableCellElement>("tbody td"), (td) => td.style.width);

it("leaves no width on the rows a poll keeps", () => {
  const { rerender } = render(<Poll loading={false} />);
  rerender(<Poll loading />);
  rerender(<Poll loading={false} />);
  expect(widths()).toEqual([""]);
});

it("holds the placeholders that stand where rows stood", () => {
  const { rerender } = render(<Poll loading={false} />);
  rerender(<Poll loading data={[]} />);
  expect(widths()[0]).toBe("0px");
});
