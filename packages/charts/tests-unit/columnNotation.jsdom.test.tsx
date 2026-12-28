// @vitest-environment jsdom

/* The values of one y axis are one column of figures: they are written one way. */

import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataTable, useChart } from "../src";
import { frame, renderChart, sizePlot } from "./renderChart";

let unmount: (() => void) | null = null;
beforeEach(() => sizePlot());
afterEach(() => {
  unmount?.();
  unmount = null;
  vi.restoreAllMocks();
});

async function column(values: number[]): Promise<string[]> {
  const rows = values.map((v, i) => ({ i, v }));
  function Course() {
    const { Chart, XAxis, YAxis, Line } = useChart(rows);
    return (
      <Chart aria-label="Course">
        <XAxis value="i" />
        <YAxis />
        <Line value="v" name="V" />
        <DataTable />
      </Chart>
    );
  }
  const r = await renderChart(<Course />);
  unmount = r.unmount;
  await act(async () => r.host.querySelector<HTMLButtonElement>("button")?.click());
  await frame();
  return [...r.host.querySelectorAll("tbody tr")].map((row) => row.lastElementChild?.textContent ?? "");
}

describe("a column of small values", () => {
  it("is plain where its axis is, also under a thousandth", async () => {
    expect(await column([0.0004, 0.0008, 0.0012, 0.0016])).toEqual(["0.0004", "0.0008", "0.0012", "0.0016"]);
  });

  it("is plain where the ticks of a fine axis are", async () => {
    expect(await column([2e-6, 4e-6, 8e-6])).toEqual(["0.000002", "0.000004", "0.000008"]);
  });

  it("is scientific where the ticks are", async () => {
    expect(await column([2e-9, 4e-9, 8e-9])).toEqual(["2·10⁻⁹", "4·10⁻⁹", "8·10⁻⁹"]);
  });
});
