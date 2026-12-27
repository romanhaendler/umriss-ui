// @vitest-environment jsdom

/* Small cases at the edges: a gradient of one value, readings closer than a second. */

import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Tooltip, useChart } from "../src";
import { barEdges } from "../src/colourBar";
import { focusPlot, press, renderChart, sizePlot } from "./renderChart";

let unmount: (() => void) | null = null;
beforeEach(() => sizePlot());
afterEach(() => {
  unmount?.();
  unmount = null;
  vi.restoreAllMocks();
});

describe("a colour bar over one single value", () => {
  it("writes it once", () => {
    expect(barEdges(7, 3, 3, String)).toEqual([{ at: 0.5, text: "3" }]);
  });
});

const rows = [0, 100, 200].map((ms, v) => ({ t: new Date(2026, 2, 17).getTime() + ms, v }));

function Fast() {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label="Fast">
      <XAxis value="t" time />
      <YAxis />
      <Line value="v" name="V" />
      <Tooltip />
    </Chart>
  );
}

describe("readings closer than a second", () => {
  it("carry their milliseconds in the tooltip's head", async () => {
    const view = await renderChart(<Fast />);
    unmount = view.unmount;
    await focusPlot(view.host);
    await press(view.host, "Home");
    await act(async () => undefined);
    const first = view.host.querySelector(".uc-tooltip-head")?.textContent;
    await press(view.host, "ArrowRight");
    const second = view.host.querySelector(".uc-tooltip-head")?.textContent;
    expect(first).toContain("00:00:00.000");
    expect(second).toContain("00:00:00.100");
  });
});
