// @vitest-environment jsdom

/* A bar that takes its colour or verdict from its row: the channel beside the
   points (rows in axis order, a stack, the visible window), what tooltip,
   readout, table and legend say, and the paths it draws. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, type ReactNode } from "react";
import { DataTable, Legend, Tooltip, useChart, type TooltipPoint } from "../src";
import { drawSeriesLayer, type BarDrawItem } from "../src/draw";
import type { ChartScene } from "../src/scene";
import { legendItems } from "../src/sceneColors";
import { drawItems } from "../src/sceneDraw";
import { LinearScale } from "../src/scale";
import { FALLBACK_THEME } from "../src/theme";
import { focusPlot, frame, press, renderChart, sizePlot, tooltipOf } from "./renderChart";

// The legend's snapshot is how the test gets hold of the chart's scene.
vi.mock("../src/sceneColors", { spy: true });

interface Row {
  step: string;
  v: number;
}
const rows: Row[] = [
  { step: "a", v: 5 },
  { step: "b", v: -3 },
  { step: "c", v: 4 },
];
const judge = (r: Row) => (r.v < 0 ? ("alarm" as const) : r.v > 4 ? ("ok" as const) : undefined);

let unmount: (() => void) | null = null;
let seen: readonly TooltipPoint[] = [];
beforeEach(() => sizePlot());
afterEach(() => {
  unmount?.();
  unmount = null;
  vi.restoreAllMocks();
});

async function mount(element: ReactNode) {
  const r = await renderChart(element);
  unmount = r.unmount;
  return r;
}
const sceneOf = (): ChartScene => vi.mocked(legendItems).mock.calls.at(-1)![0];
const barsOf = () => drawItems(sceneOf()) as BarDrawItem[];
/** The colour of every bar, in the series' point order. */
const coloursOf = (item: BarDrawItem) =>
  [...item.y].map((_, i) => item.paints?.colors[item.paints.of[i] as number] ?? item.color);

const { colorOk, colorAlarm, series } = FALLBACK_THEME;
const own = series[0] as string;

interface Props {
  data?: Row[];
  categories?: string[];
  stack?: string;
  color?: string | ((r: Row) => string | undefined);
  verdict?: "alarm" | ((r: Row) => "ok" | "warning" | "alarm" | undefined);
  domain?: [number, number];
  render?: boolean;
  marks?: boolean;
}

function Steps({ data = rows, categories, stack, color, verdict = judge, render, marks }: Props) {
  const { Chart, XAxis, YAxis, Bar } = useChart(data);
  return (
    <Chart aria-label="Steps" encoding={marks === true ? "marks" : undefined}>
      <XAxis value="step" categories={categories} />
      <YAxis />
      <Bar value="v" name="Change" stack={stack} color={color} verdict={verdict} />
      <Legend />
      {render === true ? (
        <Tooltip render={(hit) => ((seen = hit.points), null)} />
      ) : (
        <Tooltip />
      )}
      <DataTable />
    </Chart>
  );
}

async function table(host: HTMLElement): Promise<string[]> {
  await act(async () => (host.querySelector(".uc-data-key") as HTMLButtonElement).click());
  await frame();
  return [...host.querySelectorAll(".uc-data-panel tbody tr")].map((tr) => tr.querySelector("td")?.textContent ?? "");
}

describe("the colour of each bar", () => {
  it("follows the row's verdict and falls back to the series' colour", async () => {
    await mount(<Steps />);
    expect(coloursOf(barsOf()[0]!)).toEqual([colorOk, colorAlarm, own]);
  });

  it("takes the row's color over its verdict, and a fixed color over every verdict", async () => {
    const r = await mount(<Steps color={(d) => (d.v < 0 ? "#111" : undefined)} />);
    expect(coloursOf(barsOf()[0]!)).toEqual([colorOk, "rgb(17, 17, 17)", own]);
    await r.rerender(<Steps color="#222" />);
    expect(coloursOf(barsOf()[0]!)).toEqual(Array(3).fill("rgb(34, 34, 34)"));
  });

  it("follows rows reordered into axis order", async () => {
    await mount(<Steps categories={["c", "b", "a"]} />);
    expect(coloursOf(barsOf()[0]!)).toEqual([own, colorAlarm, colorOk]);
  });

  it("survives a stack", async () => {
    await mount(<Steps stack="s" />);
    const [item] = barsOf();
    expect(coloursOf(item!)).toEqual([colorOk, colorAlarm, own]);
  });

  it("stays with its bar in the visible window", async () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ step: String(i), v: i % 2 === 0 ? -1 : 5 }));
    await mount(<Steps data={many} />);
    const scene = sceneOf();
    const axis = scene.findAxis("x", "x")!;
    // Places 21 to 23, as a zoom leaves them.
    Object.assign(axis.scale, { domain: [21, 23] });
    const [item] = barsOf();
    expect(item!.length).toBeLessThan(10);
    expect(coloursOf(item!)).toEqual([...item!.x].map((x) => (x % 2 === 0 ? colorAlarm : colorOk)));
  });

  it("keeps the materialised series for a function with the same text, and reads it anew for another", async () => {
    const r = await mount(<Steps verdict={(d) => (d.v < 0 ? "alarm" : undefined)} />);
    const channel = () => [...sceneOf().series.values()][0]!.paint;
    const first = channel();
    await r.rerender(<Steps verdict={(d) => (d.v < 0 ? "alarm" : undefined)} />);
    expect(channel()).toBe(first);
    await r.rerender(<Steps verdict={(d) => (d.v > 0 ? "alarm" : undefined)} />);
    expect(coloursOf(barsOf()[0]!)).toEqual([colorAlarm, own, colorAlarm]);
  });

  it("is no channel at all for a fixed verdict", async () => {
    await mount(<Steps verdict="alarm" />);
    const [item] = barsOf();
    expect(item!.paints).toBeUndefined();
    expect(item!.color).toBe(colorAlarm);
  });

  it("hatches each verdict apart under encoding by marks", async () => {
    await mount(<Steps marks />);
    const { paints } = barsOf()[0]!;
    const hatches = [...paints!.of].map((k) => paints!.hatches![k]);
    expect(new Set(hatches).size).toBe(3);
  });
});

describe("what a painted bar says", () => {
  it("gives the hit the colour of the bar", async () => {
    const { host } = await mount(<Steps render />);
    await focusPlot(host);
    await press(host, "Home");
    await press(host, "ArrowRight");
    expect(seen.map((p) => p.color)).toEqual([colorAlarm]);
  });

  it("names the verdict in the tooltip and the readout", async () => {
    const { host } = await mount(<Steps />);
    await focusPlot(host);
    await press(host, "Home");
    await press(host, "ArrowRight");
    expect(tooltipOf(host)).toContain("-3, Alarm");
    await act(() => new Promise<void>((r) => setTimeout(r, 200)));
    expect(host.querySelector("[aria-live='polite']")?.textContent).toContain("Change -3, Alarm");
  });

  it("names the verdict in the data table, in axis order", async () => {
    const { host } = await mount(<Steps categories={["c", "b", "a"]} />);
    expect(await table(host)).toEqual(["4", "-3, Alarm", "5, OK"]);
  });

  it("says nothing for a fixed verdict", async () => {
    const { host } = await mount(<Steps verdict="alarm" />);
    expect(await table(host)).toEqual(["5", "-3", "4"]);
  });

  it("keeps one legend entry in the series' own colour", async () => {
    await mount(<Steps />);
    expect(legendItems(sceneOf()).map((i) => [i.name, i.color])).toEqual([["Change", own]]);
  });
});

describe("painted bars, drawn", () => {
  it("fills one path per paint", () => {
    class Path {
      n = 0;
      rect() {
        this.n++;
      }
    }
    vi.stubGlobal("Path2D", Path);
    const fills: [string, number][] = [];
    const ctx = {
      fill(path: Path) {
        fills.push([this.fillStyle, path.n]);
      },
      fillStyle: "",
      globalAlpha: 1,
      setTransform() {},
      clearRect() {},
      save() {},
      restore() {},
      beginPath() {},
      rect() {},
      clip() {},
      fillRect() {},
      moveTo() {},
      lineTo() {},
      stroke() {},
      setLineDash() {},
    };
    const scale = new LinearScale([0, 10], [0, 100]);
    const item: BarDrawItem = {
      kind: "bar",
      x: Float64Array.of(1, 2, 3, 4),
      y: Float64Array.of(1, 1, 1, 1),
      length: 4,
      xScale: scale,
      yScale: scale,
      color: "own",
      alpha: 1,
      y0: null,
      baseline: 0,
      offset: -0.4,
      width: 0.8,
      paints: { of: Uint32Array.of(0, 2, 2, 0), colors: ["own", "unused", "red"], hatches: null },
    };
    drawSeriesLayer(ctx as unknown as CanvasRenderingContext2D, {
      series: [item],
      axes: [],
      plot: { x: 0, y: 0, width: 100, height: 100 },
      theme: FALLBACK_THEME,
      width: 100,
      height: 100,
      limitBands: [],
      limitLines: [],
    } as unknown as Parameters<typeof drawSeriesLayer>[1]);
    expect(fills).toEqual([["own", 2], ["red", 2]]);
    vi.unstubAllGlobals();
  });
});
