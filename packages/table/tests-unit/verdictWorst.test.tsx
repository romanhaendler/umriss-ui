// @vitest-environment jsdom
/* `aggregate="worst"`: with equal weight, the reading farthest beyond its limit, in any order of the rows. */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Limit, LimitSet } from "@umriss-ui/core";
import { useTable } from "../src";

type Row = { id: string; value: number; limits: LimitSet };
const upper = (value: number, severity: Limit["severity"] = "alarm") => ({ value, side: "upper" as const, severity });
const lower = (value: number) => ({ value, side: "lower" as const, severity: "alarm" as const });

function Log({ rows }: { rows: Row[] }) {
  const { Table, Column, VerdictColumn } = useTable(rows, { rowKey: (r) => r.id });
  return (
    <Table>
      <Column value="id" label="Row" rowHeader />
      <VerdictColumn value="value" label="Reading" limits={(r: Row) => r.limits} sortBy="value" aggregate="worst" />
    </Table>
  );
}

const total = () => document.querySelector("tfoot [data-verdict]")!.textContent!.replace(/[^\d.,+−]/g, "");

function inEveryOrder(readings: [number, LimitSet][]) {
  const view = render(<Log rows={readings.map(([value, limits], i) => ({ id: String(i), value, limits }))} />);
  const seen = [total()];
  for (let click = 0; click < 2; click++) {
    fireEvent.click(screen.getByRole("button", { name: /Reading/ }));
    seen.push(total());
  }
  view.unmount();
  return seen;
}

describe("the worst reading", () => {
  const set = { limits: [upper(250, "warning"), upper(300)] };

  it("is the one farthest beyond, not the first alarm", () => {
    const seen = inEveryOrder([346, 512.5, 98765.5, 271, 301].map((v) => [v, set]));
    expect(seen).toEqual(Array(3).fill("98,765.5+98,465.5"));
  });

  it("is measured against the size of each row's limit, to a limit of 0 the excess itself", () => {
    /* 20 beyond 1,000 is 2 %, 5 beyond 10 is 50 %, 3 beyond 0 counts 3. */
    const rows: [number, LimitSet][] = [
      [1020, { limits: [upper(1000)] }],
      [15, { limits: [upper(10)] }],
      [-13, { limits: [lower(-10)] }],
    ];
    expect(inEveryOrder(rows)).toEqual(Array(3).fill("15+5"));
    expect(inEveryOrder([...rows, [3, { limits: [upper(0)] }]])).toEqual(Array(3).fill("3+3"));
  });

  it("is, with none violated, the reading nearest to a limit", () => {
    expect(inEveryOrder([10, 240, 120].map((v) => [v, set]))).toEqual(Array(3).fill("240"));
  });
});
