// @vitest-environment jsdom

/* A bar centred outside the x domain still shows its half: the pointer on that
   half reads it, as the picture says. */

import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Tooltip, type TooltipHit, useChart } from "../src";
import { frame, plotOf, renderChart, sizePlot } from "./renderChart";

const ROWS = Array.from({ length: 10 }, (_, i) => ({ i, v: 10 + i }));

let unmount: (() => void) | null = null;
beforeEach(() => sizePlot());
afterEach(() => {
  unmount?.();
  unmount = null;
  vi.restoreAllMocks();
});

async function clickAt(domain: [number, number], x: number, barWidth?: number): Promise<TooltipHit | undefined> {
  const onSelect = vi.fn();
  function Bars() {
    const { Chart, XAxis, YAxis, Bar } = useChart(ROWS, { onSelect });
    return (
      <Chart aria-label="Bars">
        <XAxis value="i" domain={domain} />
        <YAxis />
        <Bar value="v" name="V" barWidth={barWidth} />
        <Tooltip />
      </Chart>
    );
  }
  const r = await renderChart(<Bars />);
  unmount = r.unmount;
  for (const type of ["pointermove", "click"]) {
    const e = new MouseEvent(type, { bubbles: true, detail: 1 });
    Object.defineProperty(e, "offsetX", { value: x });
    Object.defineProperty(e, "offsetY", { value: 200 });
    Object.defineProperty(e, "pointerType", { value: "mouse" });
    await act(async () => void plotOf(r.host).dispatchEvent(e));
    await frame();
  }
  return onSelect.mock.calls[0]?.[0] as TooltipHit | undefined;
}

describe("a bar cut by the edge of the domain", () => {
  // The plot is 400 px less its y axis: x 60 lies on the left half of bar 4, which begins the domain at 4.1.
  it("is named under the pointer, not its neighbour", async () => {
    const hit = await clickAt([4.1, 5.3], 60);
    expect(hit?.points[0]?.index).toBe(4);
    // The crosshair stays with the pointer: the bar's centre is off the plot.
    expect(hit?.xPx).toBeGreaterThanOrEqual(0);
  });

  it("is named where it fills the plot alone", async () => {
    expect((await clickAt([4.1, 4.4], 200))?.points[0]?.index).toBe(4);
  });

  it("is not named where the bar itself ends before the plot begins", async () => {
    expect((await clickAt([4.3, 6.3], 45, 0.3))?.points[0]?.index).toBe(5);
  });
});
