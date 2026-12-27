// @vitest-environment jsdom

/* Which points a hover names: only those the x axis shows, and each series'
   own, also where two share a name. */

import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Tooltip, useChart } from "../src";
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

  it("are one row per series, also where two series share a name", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const view = await renderChart(<Course names={["Pump", "Pump"]} />);
    unmount = view.unmount;
    for (const x of [45, 130, 220, 300, 390]) await hover(view.host, x);
    expect(values(view.host)).toEqual(["4", "40"]);
  });
});
