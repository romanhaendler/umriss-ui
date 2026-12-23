// @vitest-environment jsdom

/* A time axis over more than one calendar year: the tooltip, the data table and
   its caption write the year, which "1 Jul 00:00" alone would not say. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, type ReactNode } from "react";
import { fireEvent } from "@testing-library/react";
import { DataTable, Tooltip, useChart } from "../src";
import { focusPlot, press, renderChart, sizePlot, tooltipOf } from "./renderChart";

let unmount: (() => void) | null = null;
beforeEach(() => sizePlot());
afterEach(() => {
  unmount?.();
  unmount = null;
  vi.restoreAllMocks();
});

async function mount(element: ReactNode): Promise<HTMLElement> {
  const r = await renderChart(element);
  unmount = r.unmount;
  return r.host;
}

function Trend({ rows }: { rows: { t: number; v: number }[] }) {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label="Trend">
      <XAxis value="t" time />
      <YAxis />
      <Line value="v" name="Value" />
      <Tooltip mode="x" />
      <DataTable />
    </Chart>
  );
}

const rowsAt = (...times: Date[]) => times.map((t, v) => ({ t: t.getTime(), v }));
async function firstReading(host: HTMLElement) {
  await focusPlot(host);
  await press(host, "Home");
  const tooltip = tooltipOf(host);
  await act(async () => void fireEvent.click(host.querySelector(".uc-data-key")!));
  return { tooltip, table: host.querySelector(".uc-data-table")! };
}

describe("instants on a time axis", () => {
  it("carry the year where the axis spans more than one", async () => {
    const { tooltip, table } = await firstReading(await mount(<Trend rows={rowsAt(new Date(2024, 6, 1), new Date(2025, 6, 1), new Date(2026, 6, 1))} />));
    expect(tooltip).toContain("1 Jul 2024 00:00");
    expect(table.querySelector("tbody th")!.textContent).toBe("1 Jul 2024 00:00");
    expect(table.querySelector("caption")!.textContent).toMatch(/2024 .*2026 /);
  });

  it("read as before within one year", async () => {
    const { tooltip, table } = await firstReading(await mount(<Trend rows={rowsAt(new Date(2026, 2, 17, 8), new Date(2026, 2, 17, 10))} />));
    expect(tooltip).toContain("17 Mar 08:00");
    expect(tooltip).not.toContain("2026");
    expect(table.querySelector("tbody th")!.textContent).toBe("17 Mar 08:00");
  });
});
