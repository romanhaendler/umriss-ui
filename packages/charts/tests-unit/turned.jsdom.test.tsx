// @vitest-environment jsdom

/* ADR-0085: a y axis with a `value` reads the rows along y - names on the left, bars along x, the first at the top. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, type ReactNode } from "react";
import { DataTable, Legend, LimitBand, LimitLine, Tooltip, useChart } from "../src";
import { clearAlong, computeLayout } from "../src/layout";
import { drawSeriesLayer, type BarDrawItem } from "../src/draw";
import { LinearScale } from "../src/scale";
import { swapSeries } from "../src/roles";
import { FALLBACK_THEME } from "../src/theme";
import { focusPlot, frame, press, renderChart, sizePlot, tooltipOf } from "./renderChart";

const ROWS = [
  { page: "Getting started", views: 940, visits: 500 },
  { page: "Import contacts", views: 610, visits: 300 },
  { page: "Change an address", views: 180, visits: 100 },
];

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

const rest = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
const texts = (host: HTMLElement, selector: string) => [...host.querySelectorAll(selector)].map((t) => t.textContent);

function Ranking() {
  const { Chart, XAxis, YAxis, Bar } = useChart(ROWS);
  return (
    <Chart aria-label="Views per page" height={300}>
      <YAxis value="page" />
      <XAxis />
      <Bar value="views" name="Views" />
      <Bar value="visits" name="Visits" />
      <LimitLine orientation="x" value={500} label="Target" />
      <Tooltip mode="x" />
      <DataTable />
    </Chart>
  );
}

describe("a turned chart", () => {
  it("swaps a series' two axis ids, and twice gives them back", () => {
    const config = { xAxisId: "a", yAxisId: "b" };
    expect(swapSeries(config)).toEqual({ xAxisId: "b", yAxisId: "a" });
    expect(swapSeries(swapSeries(config))).toEqual(config);
  });

  it("bands the names on the left, cut at their share, the first row at the top", () => {
    const layout = computeLayout({
      width: 200,
      height: 200,
      padding: { top: 0, right: 0, bottom: 0, left: 0 },
      axes: [
        { key: "x:y", id: "y", orientation: "x", position: "left", grid: false, extent: [-0.5, 1.5], domainMode: "nice", tickValues: [0, 1], tickFormat: (v) => ["a name far too long for this chart", "b"][v] as string },
        { key: "y:x", id: "x", orientation: "y", position: "bottom", grid: false, extent: [0, 10], domainMode: "nice" },
      ],
      measure: (text) => ({ width: text.length * 7, height: 14 }),
      hysteresis: new Map(),
    });
    const [names, values] = layout.axes;
    expect(names?.ticks.map((t) => t.label)).toEqual([expect.stringMatching(/…$/), "b"]);
    expect(names?.ticks[0]?.labelWidth).toBeLessThanOrEqual(80);
    expect((names?.ticks[0]?.px ?? 0) < (names?.ticks[1]?.px ?? 0)).toBe(true);
    expect(layout.plot.x).toBe(names?.band.width);
    expect(values?.scale.toPx(0)).toBe(layout.plot.x);
    expect(values?.scale.toPx(10)).toBe(layout.plot.x + layout.plot.width);
  });

  it("draws a bar from its foot along x, on its row", () => {
    const rects: number[][] = [];
    vi.stubGlobal("Path2D", class {
      rect(...r: number[]) { rects.push(r); }
      moveTo() {}
      lineTo() {}
    });
    const item: BarDrawItem = {
      kind: "bar", turned: true, x: Float64Array.of(1), y: Float64Array.of(5), y0: null, length: 1, baseline: 0, offset: -0.4, width: 0.8,
      xScale: new LinearScale([-0.5, 1.5], [0, 200]), yScale: new LinearScale([0, 10], [50, 150]), color: "red", alpha: 1,
    };
    const ctx = new Proxy({}, { get: () => () => {}, set: () => true }) as CanvasRenderingContext2D;
    drawSeriesLayer(ctx, { width: 200, height: 200, plot: { x: 50, y: 0, width: 100, height: 200 }, axes: [], theme: FALLBACK_THEME, series: [item], limitBands: [], limitLines: [] });
    expect(rects.at(-1)).toEqual([50, 110, 50, 80]);

    // A bar with a paint of its row's takes that colour.
    const filled: string[] = [];
    let fill = "";
    const painter = new Proxy({}, {
      get: (_, key) => (key === "fill" ? () => filled.push(fill) : () => {}),
      set: (_, key, v) => (key === "fillStyle" ? ((fill = v as string), true) : true),
    }) as CanvasRenderingContext2D;
    drawSeriesLayer(painter, { width: 200, height: 200, plot: { x: 50, y: 0, width: 100, height: 200 }, axes: [], theme: FALLBACK_THEME, series: [{ ...item, paints: { of: Uint32Array.of(1), colors: ["red", "blue"], hatches: null } }], limitBands: [], limitLines: [] });
    expect(filled).toContain("blue");
    vi.unstubAllGlobals();
  });

  it("hits the bar under the pointer and walks down the rows", async () => {
    const host = await mount(<Ranking />);
    expect(texts(host, ".uc-axis-y .uc-tick-label")).toEqual(ROWS.map((r) => r.page));
    const names = host.querySelectorAll<HTMLElement>(".uc-axis-y .uc-tick");
    const second = parseFloat(names[1]?.style.top ?? "");
    const plot = host.querySelector(".uc-plot") as HTMLElement;
    const move = new MouseEvent("pointermove", { bubbles: true });
    // The plot starts at the container's padding of 8 px, as the axis band does.
    Object.defineProperties(move, { offsetX: { value: 200 }, offsetY: { value: second + 8 } });
    await act(async () => void plot.dispatchEvent(move));
    await frame();
    expect(tooltipOf(host)).toContain("Import contacts");
    expect(tooltipOf(host)).toContain("610");

    await act(async () => void plot.dispatchEvent(new MouseEvent("pointerout", { bubbles: true })));
    await focusPlot(host);
    expect(await press(host, "Home")).toBe(true);
    expect(tooltipOf(host)).toContain("Getting started");
    await press(host, "ArrowDown");
    expect(tooltipOf(host)).toContain("Import contacts");
    await press(host, "ArrowRight");
    await rest(200);
    expect(host.querySelector("[aria-live='polite']")?.textContent).toMatch(/^Import contacts.*Visits.*300.*Views.*610/);
    expect(host.textContent).toContain("Down and up arrows");
  });

  it("lists the same data table", async () => {
    const host = await mount(<Ranking />);
    await act(async () => (host.querySelector(".uc-data-key") as HTMLElement).click());
    await frame();
    expect([...host.querySelectorAll(".uc-data-panel tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent))[0]).toEqual(["Getting started", "940", "500"]);
  });

  it("warns about what does not stand on it, and throws on a value on both axes", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    function Turned() {
      const c = useChart(ROWS, { onRange: () => {} });
      return (
        <c.Chart aria-label="Wrong" height={300}>
          <c.XAxis zoomable />
          <c.YAxis value="page" />
          <c.Bar value="views" name="Views" />
          <c.Line value="visits" name="Visits" />
          <Tooltip />
        </c.Chart>
      );
    }
    await mount(<Turned />);
    const said = warn.mock.calls.map((c) => String(c[0])).join("\n");
    expect(said).toContain('Line "Visits" stands on a chart whose y axis says `value`');
    expect(said).toContain("`zoomable` does not apply");
    expect(said).toContain("`onRange` does not apply");
    unmount?.();

    vi.spyOn(console, "error").mockImplementation(() => {});
    function Both() {
      const c = useChart(ROWS);
      return (
        <c.Chart aria-label="Both" height={300}>
          <c.XAxis value="page" />
          <c.YAxis value="page" />
          <c.Bar value="views" name="Views" />
        </c.Chart>
      );
    }
    await expect(mount(<Both />)).rejects.toThrow("`value` stands on an x axis and on a y axis");
    unmount = null;
  });

  it("moves a limit label along x only where it would cover another", () => {
    const at = (...lefts: number[]) => lefts.map((labelLeft) => ({ labelLeft, width: 40 }));
    expect(clearAlong(at(10), 200)).toEqual([10]);
    expect(clearAlong(at(10, 100), 200)).toEqual([10, 100]);
    expect(clearAlong(at(100, 100), 200)).toEqual([100, 140]);
    expect(clearAlong(at(160, 160), 200)).toEqual([120, 160]);
  });

  it("stretches no category axis to a limit, and names the orientation", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    function Forgot() {
      const c = useChart(ROWS);
      return (
        <c.Chart aria-label="Forgot" height={300}>
          <c.YAxis value="page" />
          <c.XAxis />
          <c.Bar value="views" name="Views" />
          <LimitLine value={500} label="Target" />
          <LimitBand from={400} to={600} label="Goal" />
        </c.Chart>
      );
    }
    const host = await mount(<Forgot />);
    const tops = [...host.querySelectorAll<HTMLElement>(".uc-axis-y .uc-tick")].map((t) => parseFloat(t.style.top));
    expect((tops[1] as number) - (tops[0] as number)).toBeGreaterThan(50);
    expect(host.querySelector(".uc-limit-label")).toBeNull();
    expect(warn.mock.calls.map((c) => String(c[0])).join("\n")).toContain('A limit on a value takes orientation="x"');
  });

  it("names an axis without `value` that a series stands on, and the x axis by its name in the width warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    function Second() {
      const c = useChart(ROWS);
      return (
        <c.Chart aria-label="Second" height={300}>
          <c.YAxis value="page" />
          <c.YAxis id="y2" />
          <c.XAxis />
          <c.Bar value="views" name="Views" />
          <c.Bar value="visits" name="Visits" barWidth={0.5} />
          <c.Bar value="visits" name="Lost" yAxisId="y2" />
        </c.Chart>
      );
    }
    await mount(<Second />);
    const said = warn.mock.calls.map((c) => String(c[0])).join("\n");
    expect(said).toContain('Series "Lost" is bound to the y axis "y2", which says no `value`');
    expect(said).toContain('Bars and boxes on the y axis "y"');
  });

  it("gives a kind it does not draw no legend entry", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    function Mixed() {
      const c = useChart(ROWS);
      return (
        <c.Chart aria-label="Mixed" height={300}>
          <c.YAxis value="page" />
          <c.XAxis />
          <c.Bar value="views" name="Views" />
          <c.Line value="visits" name="Visits" />
          <Legend />
        </c.Chart>
      );
    }
    const host = await mount(<Mixed />);
    await frame();
    expect(host.textContent).toContain("Views");
    expect(host.querySelector(".uc-legend")?.textContent).not.toContain("Visits");
  });
});
