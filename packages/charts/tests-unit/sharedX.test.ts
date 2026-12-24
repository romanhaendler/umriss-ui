/* What a chart reads of its rows when several series stand on one x axis: a
   row's place once, however many series it carries. In production, where no
   development check reads the rows again. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChartScene } from "../src/scene";
import type { AxisConfig, SeriesConfig } from "../src/types";

type Row = { t: number | string | Date; a: number };

const line = (part: object = {}): SeriesConfig =>
  ({ kind: "line", accessor: (d: unknown) => (d as Row).a, xAxisId: "x", yAxisId: "y", strokeWidth: 1.5, markers: "auto", ...part }) as SeriesConfig;

let Scene: typeof ChartScene;
beforeEach(async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.resetModules();
  Scene = (await import("../src/scene")).ChartScene;
});
afterEach(() => vi.unstubAllEnvs());

/** The reads of x that a new array of rows costs with `count` series. */
function reads(count: number, rows: Row[], part: Partial<AxisConfig> = {}): number {
  let n = 0;
  const scene = new Scene();
  scene.registerAxis({ id: "x", orientation: "x", position: "bottom", domain: "nice", accessor: (d) => (n++, (d as Row).t), ...part } as AxisConfig);
  scene.registerAxis({ id: "y", orientation: "y", position: "left", domain: "nice" } as AxisConfig);
  for (let i = 0; i < count; i++) scene.registerSeries(line());
  scene.axisExtent("x", "x");
  n = 0;
  scene.setData([...rows]);
  scene.axisExtent("x", "x");
  return n;
}

const rows = (t: (i: number) => Row["t"]): Row[] => Array.from({ length: 1000 }, (_, i) => ({ t: t(i), a: i }));

describe("The x of rows several series share", () => {
  it.each<[string, Row[]]>([
    ["numbers", rows((i) => i)],
    ["dates", rows((i) => new Date(i * 1000))],
    ["categories", rows((i) => `c${i}`)],
  ])("is read as often for ten series as for one: %s", (_kind, data) => {
    // Beside the reading a series asks its first row what kind it is.
    expect(reads(10, data)).toBeLessThan(reads(1, data) + 100);
  });

  it("is not shared with a series that brings its own rows or stands on another axis", () => {
    const scene = new Scene();
    const axis = (id: string, by: number) =>
      ({ id, orientation: "x", position: "bottom", domain: "data", accessor: (d: unknown) => ((d as Row).t as number) + by }) as AxisConfig;
    scene.registerAxis(axis("x", 0));
    scene.registerAxis(axis("late", 500));
    scene.registerAxis({ id: "y", orientation: "y", position: "left", domain: "nice" } as AxisConfig);
    scene.setData(rows((i) => i));
    for (const part of [{}, { xAxisId: "late" }, { data: rows((i) => i * 2) }, {}]) scene.registerSeries(line(part));
    scene.axisExtent("x", "x");
    const last = scene.seriesInOrder().map((e) => e.materialized?.x[999]);
    expect(last).toEqual([999, 1499, 1998, 999]);
    expect(scene.axisExtent("x", "late")).toEqual([500, 1499]);
  });

  it("keeps a row without a place out of every series", () => {
    const scene = new Scene();
    scene.registerAxis({ id: "x", orientation: "x", position: "bottom", domain: "data", accessor: (d: unknown) => (d as Row).t } as AxisConfig);
    scene.registerAxis({ id: "y", orientation: "y", position: "left", domain: "data" } as AxisConfig);
    scene.setData([{ t: 1, a: 1 }, { t: Number.NaN, a: 900 }, { t: 3, a: 3 }]);
    scene.registerSeries(line());
    scene.registerSeries(line());
    expect(scene.axisExtent("y", "y")).toEqual([1, 3]);
    for (const e of scene.seriesInOrder()) expect([...(e.materialized?.y ?? [])]).toEqual([1, Number.NaN, 3]);
  });
});
