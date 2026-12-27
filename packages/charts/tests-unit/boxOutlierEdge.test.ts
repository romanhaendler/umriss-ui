/* A box's outlier on the plot's edge is a whole mark, as a line's dot is
   there: outliers are drawn after the clip is lifted, those beyond a zoomed
   edge not at all. */

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { drawSeriesLayer, type SeriesDrawItem } from "../src/draw";
import { LinearScale } from "../src/scale";
import { FALLBACK_THEME } from "../src/theme";

class RecordingPath {
  readonly arcs: number[] = [];
  moveTo(): void {}
  lineTo(): void {}
  arc(_: number, y: number): void {
    this.arcs.push(y);
  }
  rect(): void {}
  closePath(): void {}
}

const original = (globalThis as { Path2D?: unknown }).Path2D;
beforeEach(() => {
  (globalThis as { Path2D?: unknown }).Path2D = RecordingPath;
});
afterEach(() => {
  (globalThis as { Path2D?: unknown }).Path2D = original;
});

describe("box outliers at the edge", () => {
  it("are painted unclipped where they are inside the plot, and left out beyond it", () => {
    // Painted after the clip is lifted: what follows the last restore() is whole.
    const painted: { path: RecordingPath; by: string; clipped: boolean }[] = [];
    let clipped = false;
    const paint = (by: string) => (path?: RecordingPath) => path && painted.push({ path, by, clipped });
    const target: Record<string, unknown> = {
      clip: () => (clipped = true),
      restore: () => (clipped = false),
      fill: paint("fill"),
      stroke: paint("stroke"),
    };
    const ctx = new Proxy(target, { get: (t, k) => (k in t ? t[k as string] : () => undefined), set: () => true });
    const one = (v: number) => new Float64Array([v]);
    const item: SeriesDrawItem = {
      kind: "box",
      x: one(1),
      y: one(10),
      length: 1,
      xScale: new LinearScale([0, 2], [0, 200]),
      yScale: new LinearScale([0, 30], [100, 0]),
      color: "red",
      alpha: 1,
      offset: -0.25,
      width: 0.5,
      box: {
        lowerWhisker: one(8),
        lowerQuartile: one(9),
        upperQuartile: one(11),
        upperWhisker: one(12),
        // Far out on the top edge, near on the bottom edge, and one beyond the top.
        outliers: new Float64Array([30, 40]),
        outlierOffsets: new Uint32Array([0, 2]),
        mean: null,
        notchLower: null,
        notchUpper: null,
      },
    } as unknown as SeriesDrawItem;

    drawSeriesLayer(ctx as unknown as CanvasRenderingContext2D, {
      width: 200,
      height: 100,
      plot: { x: 0, y: 0, width: 200, height: 100 },
      axes: [],
      theme: FALLBACK_THEME,
      series: [item],
      limitBands: [],
      limitLines: [],
    });

    const marks = painted.filter((p) => p.path.arcs.length > 0);
    expect(marks.map((m) => [m.by, m.path.arcs, m.clipped])).toEqual([["stroke", [0], false]]);
  });
});
