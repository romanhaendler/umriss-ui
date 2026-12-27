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

function Trend({ rows, calendar }: { rows: { t: number; v: number }[]; calendar?: { from: number; to: number }[] }) {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label="Trend">
      <XAxis value="t" time {...(calendar && { calendar })} />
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
    expect(tooltip).toContain("1 Jul 2024");
    expect(table.querySelector("tbody th")!.textContent).toBe("1 Jul 2024");
    expect(table.querySelector("caption")!.textContent).toBe("Values from 1 Jul 2024 to 1 Jul 2026.");
  });

  it("carry it on a working time axis too", async () => {
    const day = (year: number) => new Date(year, 6, 1, 9);
    const calendar = [2024, 2025].map((year) => ({ from: day(year).getTime(), to: day(year).getTime() + 8 * 3_600_000 }));
    const { tooltip } = await firstReading(await mount(<Trend calendar={calendar} rows={rowsAt(day(2024), day(2025))} />));
    expect(tooltip).toContain("1 Jul 2024 09:00");
  });

  it("carry no year for one full year of data, whose rounded domain ends on the next's first instant", async () => {
    const full = rowsAt(new Date(2026, 0, 1), new Date(2026, 6, 1), new Date(2026, 11, 31, 23));
    const { tooltip, table } = await firstReading(await mount(<Trend rows={full} />));
    expect(tooltip).toContain("1 Jan 00:00");
    expect(tooltip).not.toContain("2026");
    expect(table.querySelector("tbody th")!.textContent).toBe("1 Jan 00:00");
  });

  it("carry the year where a reading lies on the next year's first instant", async () => {
    const { tooltip } = await firstReading(await mount(<Trend rows={rowsAt(new Date(2026, 0, 1), new Date(2027, 0, 1))} />));
    expect(tooltip).toContain("1 Jan 2026");
  });

  it("are written as dates alone where every reading is a midnight, and with the time where one is not", async () => {
    const days = [new Date(2026, 2, 26), new Date(2026, 2, 27)];
    const daily = await firstReading(await mount(<Trend rows={rowsAt(...days)} />));
    expect(daily.tooltip).toContain("26 Mar 2026");
    expect(daily.tooltip).not.toContain("00:00");
    expect(daily.table.querySelector("tbody th")!.textContent).toBe("26 Mar 2026");
    unmount?.();
    const mixed = await firstReading(await mount(<Trend rows={rowsAt(...days, new Date(2026, 2, 27, 6))} />));
    expect(mixed.tooltip).toContain("26 Mar 00:00");
  });

  it("leave it out within one year", async () => {
    const { tooltip, table } = await firstReading(await mount(<Trend rows={rowsAt(new Date(2026, 2, 17, 8), new Date(2026, 2, 17, 10))} />));
    expect(tooltip).toContain("17 Mar 08:00");
    expect(tooltip).not.toContain("2026");
    expect(table.querySelector("tbody th")!.textContent).toBe("17 Mar 08:00");
  });

  it("tell the two New Years of one full year apart, in the caption and the summary", async () => {
    const full = rowsAt(new Date(2026, 0, 1), new Date(2026, 6, 1), new Date(2026, 11, 31, 23));
    const host = await mount(<Trend rows={full} />);
    const { table } = await firstReading(host);
    expect(table.querySelector("caption")!.textContent).toBe("Values from 1 Jan 2026 00:00 to 1 Jan 2027 00:00.");
    await act(async () => new Promise<void>((r) => setTimeout(r, 150)));
    expect(host.textContent).toContain("From 1 Jan 2026 00:00 to 1 Jan 2027 00:00");
  });
});
