// @vitest-environment jsdom

/* Which points a hover names: only those the x axis shows, and each series'
   own, also where two share a name. */

import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Tooltip, useChart, type TooltipHit } from "../src";
import { frame, plotOf, renderChart, sizePlot } from "./renderChart";

const ROWS = [0, 1, 2, 3, 4].map((t) => ({ t: t * 10, a: t, b: t * 10 }));

let unmount: (() => void) | null = null;
beforeEach(() => sizePlot());
afterEach(() => {
  unmount?.();
  unmount = null;
  vi.restoreAllMocks();
});

function Course({ domain, names = ["A", "B"] }: { domain?: [number, number]; names?: string[] }) {
  const { Chart, XAxis, YAxis, Line } = useChart(ROWS);
  return (
    <Chart aria-label="Course">
      <XAxis value="t" domain={domain} />
      <YAxis />
      <Line value="a" name={names[0]} />
      <Line value="b" name={names[1]} />
      <Tooltip />
    </Chart>
  );
}

function Steps({ onSelect }: { onSelect: (hit: TooltipHit) => void }) {
  const { Chart, XAxis, YAxis, Line } = useChart(ROWS, { onSelect });
  return (
    <Chart aria-label="Steps">
      <XAxis value="t" domain={[12, 18]} />
      <YAxis />
      <Line value="a" name="A" step />
      <Tooltip />
    </Chart>
  );
}

async function hover(host: HTMLElement, x: number): Promise<void> {
  const e = new MouseEvent("pointermove", { bubbles: true });
  Object.defineProperty(e, "offsetX", { value: x });
  Object.defineProperty(e, "offsetY", { value: 150 });
  await act(async () => void plotOf(host).dispatchEvent(e));
  await frame();
}

const head = (host: HTMLElement) => host.querySelector(".uc-tooltip-head")?.textContent ?? null;
const values = (host: HTMLElement) => [...host.querySelectorAll(".uc-tooltip-row .uc-tooltip-value")].map((v) => v.textContent);

describe("the hovered points", () => {
  it("are never outside the x axis' span", async () => {
    const view = await renderChart(<Course domain={[12, 18]} />);
    unmount = view.unmount;
    await hover(view.host, 200);
    expect(head(view.host)).toBeNull();
  });

  it("are the nearest the span shows, where a nearer one lies outside it", async () => {
    const view = await renderChart(<Course domain={[12, 28]} />);
    unmount = view.unmount;
    // The readings at 10 and 30 are nearer to the edges than the one at 20, and are not on screen.
    await hover(view.host, 45);
    expect(head(view.host)).toBe("20");
    await hover(view.host, 390);
    expect(head(view.host)).toBe("20");
  });

  it("include a step line's value held from left of the span, with no sample in view", async () => {
    // Every point a mark or a crosshair is drawn at.
    const marked: number[] = [];
    const ctx: unknown = new Proxy({}, { get: (_, key) => (key === "arc" ? (x: number) => marked.push(x) : key === "moveTo" ? (x: number) => marked.push(x) : () => ({ width: 0 })), set: () => true });
    vi.stubGlobal("Path2D", class { moveTo() {} lineTo() {} arc() {} rect() {} closePath() {} });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
    const onSelect = vi.fn();
    const view = await renderChart(<Steps onSelect={onSelect} />);
    unmount = view.unmount;
    marked.length = 0;
    await hover(view.host, 200);
    expect(head(view.host)).toBe("10");
    expect(values(view.host)).toEqual(["1"]);
    // The crosshair stands at the pointer; nothing is marked left of the plot.
    expect(Math.min(...marked)).toBeGreaterThan(0);
    expect(marked.some((x) => Math.abs(x - 200) <= 1)).toBe(true);
    await act(async () => void plotOf(view.host).dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 })));
    expect((onSelect.mock.calls[0]?.[0] as TooltipHit).points[0]?.datum).toBe(ROWS[1]);
    vi.unstubAllGlobals();
  });

  it("are one row per series, also where two series share a name", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const view = await renderChart(<Course names={["Pump", "Pump"]} />);
    unmount = view.unmount;
    for (const x of [45, 130, 220, 300, 390]) await hover(view.host, x);
    expect(values(view.host)).toEqual(["4", "40"]);
  });
});
