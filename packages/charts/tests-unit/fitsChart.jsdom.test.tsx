// @vitest-environment jsdom

/* What a chart writes about its readings: domain, precision, date. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { Tooltip, useChart } from "../src";
import { focusPlot, press, renderChart, sizePlot, tooltipOf } from "./renderChart";

afterEach(() => vi.restoreAllMocks());

const xLabels = (host: HTMLElement) => [...host.querySelectorAll(".uc-axis-x .uc-tick-label")].map((e) => e.textContent);

function Readings({ data, time, bars = false }: { data: { x: number; y: number }[]; time?: boolean; bars?: boolean }) {
  const { Chart, XAxis, YAxis, Line, Bar } = useChart(data);
  return (
    <Chart aria-label="c">
      <XAxis value="x" time={time} />
      <YAxis />
      {bars ? <Bar value="y" name="V" /> : <Line value="y" name="V" />}
      <Tooltip />
    </Chart>
  );
}

async function headOfFirst(data: { x: number; y: number }[], time: boolean): Promise<{ text: string; done: () => void }> {
  sizePlot();
  const chart = await renderChart(<Readings data={data} time={time} />);
  await focusPlot(chart.host);
  await press(chart.host, "Home");
  await press(chart.host, "ArrowRight");
  return { text: tooltipOf(chart.host), done: chart.unmount };
}

describe("bars on a numeric x axis", () => {
  it("leave no empty step beside the data", async () => {
    sizePlot(480);
    const chart = await renderChart(<Readings data={Array.from({ length: 24 }, (_, x) => ({ x, y: 1 }))} bars />);
    expect(xLabels(chart.host).filter((l) => /^[-−]/.test(l ?? ""))).toEqual([]);
    expect(xLabels(chart.host)).not.toContain("30");
    chart.unmount();
  });
});

describe("the tooltip", () => {
  it("writes a value as finely as its axis, and one place more", async () => {
    const tip = await headOfFirst([0, 1, 2, 3, 4, 5].map((i) => ({ x: i, y: 5 + i / 10000 })), false);
    expect(tip.text).toContain("5.0001");
    tip.done();
  });
});
