// @vitest-environment jsdom

/* What a chart does around its interaction: a table over data that empties,
   the picture under an open table, bar markers, a cancelled touch, what a
   zoom key says, a span without a point, and Escape for a pointer's tooltip. */

import { act, useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataTable, Legend, LimitLine, Tooltip, useChart, type ChartParts, type ChartView } from "../src";
import { ChartScene } from "../src/scene";
import { focusPlot, frame, plotOf, press, renderChart, sizePlot, tooltipOf } from "./renderChart";

interface Row {
  t: number;
  a: number;
  b: number;
}

const ROWS: Row[] = Array.from({ length: 11 }, (_, t) => ({ t: t * 10, a: t + 1, b: 2 }));

let unmount: (() => void) | null = null;
beforeEach(() => sizePlot());
afterEach(() => {
  unmount?.();
  unmount = null;
  vi.restoreAllMocks();
});

let parts: ChartParts<Row> | null = null;
interface Props {
  rows?: Row[];
  bars?: boolean;
  view?: ChartView;
}
function Probe({ rows = ROWS, bars = false, view }: Props) {
  const hook = useChart(rows, { initialView: view });
  useEffect(() => {
    parts = hook;
  });
  const { Chart, XAxis, YAxis, Line, Bar } = hook;
  return (
    <Chart aria-label="Probe">
      <XAxis value="t" zoomable />
      <YAxis />
      {bars ? <Bar value="a" name="A" /> : <Line value="a" name="A" />}
      {bars ? <Bar value="b" name="B" /> : <Line value="b" name="B" />}
      <LimitLine value={5} label="Max" />
      <Legend />
      <Tooltip />
      <DataTable />
    </Chart>
  );
}

async function chart(props: Props = {}) {
  const r = await renderChart(<Probe {...props} />);
  unmount = r.unmount;
  return r;
}

const key = (host: HTMLElement) => host.querySelector<HTMLButtonElement>(".uc-data-key");
const click = async (el: HTMLElement) => {
  await act(async () => el.click());
  await frame();
};
const readout = (host: HTMLElement) => host.querySelector("[aria-live]")?.textContent ?? "";
const rest = () => act(() => new Promise<void>((r) => setTimeout(r, 200)));

async function pointer(host: HTMLElement, type: string, x: number, pointerType = "mouse") {
  const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: 150 });
  Object.defineProperty(e, "offsetX", { value: x });
  Object.defineProperty(e, "offsetY", { value: 150 });
  Object.defineProperty(e, "pointerId", { value: 1 });
  Object.defineProperty(e, "pointerType", { value: pointerType });
  await act(async () => void plotOf(host).dispatchEvent(e));
  await frame();
}
const open = (host: HTMLElement) => host.querySelector(".uc-tooltip") !== null && tooltipOf(host) !== "";

describe("The open data table over data that empties", () => {
  it("keeps its key and says No data", async () => {
    const r = await chart();
    await click(key(r.host)!);
    await r.rerender(<Probe rows={[]} />);
    expect(key(r.host)).not.toBeNull();
    expect(r.host.querySelector(".uc-data-panel")?.textContent).toBe("No data");
    await click(key(r.host)!);
    expect(r.host.querySelector(".uc-data-panel")).toBeNull();
  });
});

describe("A span without a point", () => {
  it("says No data and keeps Show all", async () => {
    const { host } = await chart({ view: { domains: { x: [500, 600] } } });
    expect(host.querySelector(".uc-empty")?.textContent).toBe("No data");
    expect(host.querySelector(".uc-show-all")).not.toBeNull();
    expect(host.querySelector(".uc-legend")).not.toBeNull();
  });

  it("is no such span where a line only crosses it", async () => {
    const { host } = await chart({ view: { domains: { x: [12, 18] } } });
    expect(host.querySelector(".uc-empty")).toBeNull();
  });
});

describe("The markers of grouped bars", () => {
  it("sit in the middle of their own bar", async () => {
    let scene: ChartScene | null = null;
    const pushed = ChartScene.prototype.pushHoverSnapshot;
    vi.spyOn(ChartScene.prototype, "pushHoverSnapshot").mockImplementation(function (this: ChartScene) {
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      scene = this;
      pushed.call(this);
    });
    const { host } = await chart({ bars: true });
    await pointer(host, "pointermove", 200);
    const hover = scene!.getHoverSnapshot().hover!;
    const [a, b] = hover.marker;
    expect(a!.x).toBeLessThan(hover.hit.xPx);
    expect(b!.x).toBeGreaterThan(hover.hit.xPx);
    expect((a!.x + b!.x) / 2).toBeCloseTo(hover.hit.xPx);
  });

  it("do so on a turned chart as well", async () => {
    let scene: ChartScene | null = null;
    const pushed = ChartScene.prototype.pushHoverSnapshot;
    vi.spyOn(ChartScene.prototype, "pushHoverSnapshot").mockImplementation(function (this: ChartScene) {
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      scene = this;
      pushed.call(this);
    });
    function Turned() {
      const { Chart, XAxis, YAxis, Bar } = useChart([{ n: "one", a: 3, b: 5 }]);
      return (
        <Chart aria-label="Turned">
          <YAxis value="n" />
          <XAxis />
          <Bar value="a" name="A" />
          <Bar value="b" name="B" />
          <Tooltip />
        </Chart>
      );
    }
    const r = await renderChart(<Turned />);
    unmount = r.unmount;
    await pointer(r.host, "pointermove", 200);
    const hover = scene!.getHoverSnapshot().hover!;
    const [a, b] = hover.marker;
    expect(a!.y).toBeLessThan(hover.hit.yPx);
    expect(b!.y).toBeGreaterThan(hover.hit.yPx);
  });
});

describe("A touch the browser takes for a scroll", () => {
  it("takes the tooltip away", async () => {
    const { host } = await chart();
    await pointer(host, "pointerdown", 200, "touch");
    expect(open(host)).toBe(true);
    await pointer(host, "pointercancel", 200, "touch");
    expect(open(host)).toBe(false);
  });

  it("leaves a tap's tooltip standing", async () => {
    const { host } = await chart();
    await pointer(host, "pointerdown", 200, "touch");
    await pointer(host, "pointerup", 200, "touch");
    expect(open(host)).toBe(true);
  });
});

describe("Zoom and pan by key with a tooltip", () => {
  it("say the span and then the point, in one announcement", async () => {
    const { host } = await chart();
    await focusPlot(host);
    await press(host, "+");
    await rest();
    expect(readout(host)).toMatch(/^.+ to .+\. 100\. A 11\. B 2\.$/);
    await press(host, "ArrowLeft", { shiftKey: true });
    await rest();
    expect(readout(host)).toMatch(/^.+ to .+\. \d+\. A \d+\. B 2\.$/);
    // A walk afterwards reads the point alone.
    await press(host, "ArrowLeft");
    await rest();
    expect(readout(host)).not.toContain(" to ");
  });
});

describe("Escape on a pointer's tooltip", () => {
  const escape = async () => {
    const e = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    await act(async () => void document.body.dispatchEvent(e));
    await frame();
    return e.defaultPrevented;
  };

  it("takes it away though the plot has no focus, once", async () => {
    const { host } = await chart();
    await pointer(host, "pointermove", 200);
    expect(await escape()).toBe(true);
    expect(open(host)).toBe(false);
    // The next one is for whatever stands around the chart.
    expect(await escape()).toBe(false);
  });
});

describe("The order of the built-in tooltip", () => {
  it("counts hidden series above the total", async () => {
    function Stacked() {
      const { Chart, XAxis, YAxis, Area } = useChart(ROWS);
      return (
        <Chart aria-label="Stacked">
          <XAxis value="t" />
          <YAxis />
          <Area value="a" name="A" stack="s" />
          <Area value="b" name="B" stack="s" />
          <Tooltip />
        </Chart>
      );
    }
    const r = await renderChart(<Stacked />);
    unmount = r.unmount;
    await pointer(r.host, "pointermove", 200);
    const list = [...r.host.querySelector(".uc-tooltip-list")!.children];
    expect(list.findIndex((e) => e.classList.contains("uc-tooltip-more"))).toBeLessThan(list.findIndex((e) => e.textContent?.startsWith("Total")));
  });
});
