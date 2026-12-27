/* The series layer at the edges of pixels and of the domain: what lies on an
   end stays whole, touching marks share one edge, many short states do not mix,
   and a gradient's steps are told apart without colour. */

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { drawSeriesLayer, type SeriesDrawItem, type SeriesLayerInput } from "../src/draw";
import { densityHatch, hatchLines } from "../src/marks";
import { LinearScale } from "../src/scale";
import { FALLBACK_THEME } from "../src/theme";

class Path {
  readonly ops: [string, ...number[]][] = [];
  moveTo(x: number, y: number) { this.ops.push(["moveTo", x, y]); }
  lineTo(x: number, y: number) { this.ops.push(["lineTo", x, y]); }
  arc(x: number, y: number) { this.ops.push(["arc", x, y]); }
  rect(x: number, y: number, w: number, h: number) { this.ops.push(["rect", x, y, w, h]); }
  closePath() { this.ops.push(["closePath"]); }
}

function record() {
  const strokes: { style: unknown; width: unknown; ops: Path["ops"] }[] = [];
  const fills: { style: unknown; ops: Path["ops"] }[] = [];
  const clips: number[][] = [];
  let current = new Path();
  const target: Record<string, unknown> = {
    beginPath: () => (current = new Path()),
    moveTo: (x: number, y: number) => current.moveTo(x, y),
    lineTo: (x: number, y: number) => current.lineTo(x, y),
    rect: (x: number, y: number, w: number, h: number) => current.rect(x, y, w, h),
    clip: () => current.ops[0]?.[0] === "rect" && clips.push(current.ops[0].slice(1) as number[]),
    stroke: (p?: Path) => strokes.push({ style: target.strokeStyle, width: target.lineWidth, ops: (p ?? current).ops }),
    fill: (p?: Path) => p !== undefined && fills.push({ style: target.fillStyle, ops: p.ops }),
  };
  const ctx = new Proxy(target, { get: (t, k) => (k in t ? t[k as string] : () => undefined) });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, strokes, fills, clips };
}

const original = (globalThis as { Path2D?: unknown }).Path2D;
beforeEach(() => { (globalThis as { Path2D?: unknown }).Path2D = Path; });
afterEach(() => { (globalThis as { Path2D?: unknown }).Path2D = original; });

const plot = { x: 0, y: 0, width: 100, height: 100 };
const xScale = new LinearScale([0, 100], [0, 100]);
const yScale = new LinearScale([0, 100], [100, 0]);
const base = { xScale, yScale, color: "#00f", alpha: 1 };
const rows = (x: number[], y: number[]) => ({ x: Float64Array.from(x), y: Float64Array.from(y), length: x.length });

function draw(series: SeriesDrawItem[], more: Partial<SeriesLayerInput> = {}) {
  const r = record();
  drawSeriesLayer(r.ctx, { width: 100, height: 100, plot, axes: [], theme: FALLBACK_THEME, series, limitBands: [], limitLines: [], ...more });
  return r;
}

const rects = (ops: Path["ops"]) => ops.filter((o) => o[0] === "rect").map((o) => o.slice(1) as number[]);

describe("the ends of the domain", () => {
  const limit = (px: number, orientation: "x" | "y") => ({ orientation, fromPx: px, toPx: px, color: "#f00", band: false, dash: [] });

  it("keeps a limit on the plot's foot or right end inside the plot", () => {
    const { strokes } = draw([], { limitLines: [limit(100, "y"), limit(100, "x"), limit(0, "y")] });
    expect(strokes.map((s) => s.ops[0])).toEqual([["moveTo", 0, 99.5], ["moveTo", 99.5, 0], ["moveTo", 0, 0.5]]);
  });

  const course: SeriesDrawItem = { kind: "line", ...base, ...rows([0, 100], [0, 0]), strokeWidth: 6, markers: "never" };

  it("clips a course half its stroke wider, so that it is whole on an end", () => {
    expect(draw([course]).clips).toContainEqual([-3, -3, 106, 106]);
  });

  it("does not widen across a zoomed end", () => {
    expect(draw([{ ...course, zoomed: true }]).clips).toContainEqual([0, -3, 100, 106]);
  });
});

describe("touching marks", () => {
  const cells = (ratio: number) => {
    const { fills } = draw(
      [{ kind: "matrix", ...base, ...rows([10.3, 20.6, 30.9], [50, 50, 50]), buckets: Int32Array.from([0, 1, 0]), colors: ["#111", "#222"], width: 10.3, height: 10 }],
      { ratio },
    );
    return fills.flatMap((f) => rects(f.ops)).sort((a, b) => (a[0] as number) - (b[0] as number));
  };

  it.each([1, 1.5, 2, 3])("share one edge on device pixels at a ratio of %s", (ratio) => {
    const out = cells(ratio);
    for (const [x, , w] of out as [number, number, number, number][]) {
      expect(Math.abs(x * ratio - Math.round(x * ratio))).toBeLessThan(1e-6);
      expect(Math.abs((x + w) * ratio - Math.round((x + w) * ratio))).toBeLessThan(1e-6);
    }
    for (let i = 1; i < out.length; i++) expect((out[i - 1]![0] as number) + (out[i - 1]![2] as number)).toBeCloseTo(out[i]![0] as number, 6);
  });

  it.each([1, 1.5, 2, 3])("stands bars on the zero line from either side at a ratio of %s", (ratio) => {
    const { fills } = draw(
      [{ kind: "bar", ...base, yScale: new LinearScale([-100, 100], [100.4, 0]), ...rows([10, 40], [50, -50]), y0: null, baseline: 0, offset: 0, width: 10, zeroLine: 50 }],
      { ratio },
    );
    const [up, down] = rects(fills[0]!.ops) as [number[], number[]];
    // The line covers [50, 51]: the rise ends on it, the fall begins under it.
    expect(up[1]! + up[3]!).toBeCloseTo(Math.ceil(50 * ratio - 1e-6) / ratio, 6);
    expect(down[1]! + down[3]!).toBeCloseTo(Math.floor(51 * ratio + 1e-6) / ratio, 6);
  });
});

describe("limits and courses over bars", () => {
  it("lays three pixels of ground beneath a limit line", () => {
    const { strokes } = draw([], { limitLines: [{ orientation: "y", fromPx: 50, toPx: 50, color: "#f00", band: false, dash: [4, 3], halo: true }] });
    expect(strokes.map((s) => [s.style, s.width])).toEqual([["#ffffff", 3], ["#f00", 1]]);
  });

  it("lays a stroke of ground beneath a course marked so", () => {
    const { strokes } = draw([{ kind: "line", ...base, ...rows([0, 100], [0, 100]), strokeWidth: 2, markers: "never", halo: true }]);
    expect(strokes.map((s) => [s.style, s.width])).toEqual([["#ffffff", 4], ["#00f", 2]]);
  });
});

describe("states closer than a device pixel", () => {
  // 1000 states of a tenth of a pixel, every fifth a fault.
  const x = Array.from({ length: 1000 }, (_, i) => i / 10);
  const codes = x.map((_, i) => (i % 5 === 0 ? 1 : 0));
  const band = (ranks?: number[]): SeriesDrawItem => ({ kind: "state", ...base, ...rows(x, codes), colors: ["#0a0", "#a00"], laneTop: 0, laneBottom: 10, lastEnd: 100, ranks });

  it("shows in each pixel the gravest state", () => {
    const { fills } = draw([band([0, 2])]);
    expect(rects(fills[0]!.ops)).toEqual([]);
    expect(rects(fills[1]!.ops)).toEqual([[0, 0, 100, 10]]);
  });

  it("without severities the one with the longest time, never a mix", () => {
    const { fills } = draw([band()]);
    expect(rects(fills[0]!.ops)).toEqual([[0, 0, 100, 10]]);
    expect(rects(fills[1]!.ops)).toEqual([]);
  });
});

describe("a gradient without colour", () => {
  it("is a scale of density: no step of seven looks like another", () => {
    const seven = [0, 1, 2, 3, 4, 5, 6].map((k) => densityHatch(k, 7));
    expect(seven[6]).toBe("none");
    expect(new Set(seven).size).toBe(7);
    const lines = seven.map((h) => hatchLines({ x: 0, y: 0, width: 100, height: 100 }, h, 6).length);
    expect(lines).toEqual([...lines].sort((a, b) => b - a));
    expect(new Set(lines).size).toBe(7);
  });
});
