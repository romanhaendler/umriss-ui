// @vitest-environment jsdom

/* The first picture of a chart: its legend takes its room from the plot in the
   very frame that draws it, and the size the observer reports then is drawn in
   that frame - not shown wrong for one and drawn a second time. Every later
   size waits for its animation frame. */

import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Legend, useChart } from "../src";
import { renderChart, sizePlot } from "./renderChart";

let report: (height: number) => Promise<void>;
beforeEach(() => {
  sizePlot(400, 300);
  const ctx = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
  vi.stubGlobal("Path2D", function () { return ctx; });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: ResizeObserverCallback) {
        report = (height) =>
          act(async () => callback([{ contentBoxSize: [{ inlineSize: 400, blockSize: height }] } as unknown as ResizeObserverEntry], this as unknown as ResizeObserver));
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const rows = [{ t: 0, a: 1 }, { t: 1, a: 2 }];
function Page() {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label="Load" height={300}>
      <XAxis value="t" />
      <YAxis />
      <Line value="a" name="A" />
      <Legend />
    </Chart>
  );
}

it("draws the size its legend leaves in the frame of the first picture, and a later size in the next frame", async () => {
  const chart = await renderChart(<Page />);
  const canvas = chart.host.querySelector("canvas") as HTMLCanvasElement;
  expect(canvas.style.height).toBe("300px");

  await report(275);
  expect(canvas.style.height).toBe("275px");

  // The next frame comes when the test says so, however long the report takes.
  const waiting: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => waiting.push(callback));
  await report(200);
  expect(canvas.style.height).toBe("275px");
  act(() => waiting.forEach((callback) => callback(0)));
  expect(canvas.style.height).toBe("200px");
  chart.unmount();
});
