// @vitest-environment jsdom
/* The names the chart gives by itself. */

import { describe, expect, it, vi } from "vitest";
import { ControlChart, Legend, useChart } from "../src";
import { GERMAN_CHARTS_WORDING } from "../src/wording/de";
import { renderChart, sizePlot } from "./renderChart";

const data = Array.from({ length: 6 }, (_, i) => ({ x: i, v: i === 3 ? 50 : 1 }));

function Control({ wording }: { wording?: typeof GERMAN_CHARTS_WORDING }) {
  const { Chart, XAxis, YAxis } = useChart(data);
  return (
    <Chart aria-label="Lengths" wording={wording}>
      <XAxis value="x" />
      <YAxis />
      <Legend />
      <ControlChart value="v" data={data} name="Length" origin={{ kind: "given", center: 0, sigma: 1 }} />
    </Chart>
  );
}

describe("the violations of a control chart", () => {
  it("have a name without one being given, in the chart's wording", async () => {
    sizePlot();
    const warn = vi.spyOn(console, "warn");
    const { host, rerender, unmount } = await renderChart(<Control />);
    expect(host.querySelector(".uc-legend")?.textContent).toContain("Outside the limits");
    await rerender(<Control wording={GERMAN_CHARTS_WORDING} />);
    expect(host.querySelector(".uc-legend")?.textContent).toContain("Außerhalb der Grenzen");
    expect(warn.mock.calls).toEqual([]);
    unmount();
  });
});

const STATES = Array.from({ length: 8 }, (_, i) => ({ label: `State ${i + 1}`, color: "#333333" }));

function Band() {
  const { Chart, XAxis, YAxis, StateBand } = useChart(data);
  return (
    <Chart aria-label="Line 3">
      <XAxis value="x" />
      <YAxis />
      <StateBand state="v" states={STATES} name="Line 3" />
    </Chart>
  );
}

describe("states beyond six", () => {
  it("are named in a development warning", async () => {
    sizePlot();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { unmount } = await renderChart(<Band />);
    expect(warn.mock.calls.flat().join(" ")).toContain("8 states on one chart");
    unmount();
  });
});
