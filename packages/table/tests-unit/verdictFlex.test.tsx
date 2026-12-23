// @vitest-environment jsdom
/* A verdict column's `flex` and `minWidth` reach its head, as any column's do. */

import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { useTable } from "../src";

const ROWS = [{ id: "1", load: 72 }];

function Grid() {
  const { Table, VerdictColumn } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <Table aria-label="Load">
      <VerdictColumn value="load" label="Load" limits={{ limits: [] }} flex={2} minWidth={120} />
    </Table>
  );
}

it("marks its head with the share and the minimum", () => {
  const { container } = render(<Grid />);
  const head = container.querySelector<HTMLElement>('th[data-column="load"]')!;
  expect(head.dataset.flex).toBe("2");
  expect(head.style.minWidth).toBe("120px");
});
