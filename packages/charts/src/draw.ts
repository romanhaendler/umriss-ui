/* Canvas drawing code.

   Principles:
   - Exactly one stroke() call per series; gaps produce a moveTo, not separate
     stroke calls. No drawing per point.
   - Markers are a batched pass of their own.
   - The domain→pixel calculation is taken from the scale as a line equation
     (m, b) and computed inline in the loop: monomorphic, allocation-free.
   - Series are clipped to the plot area; a marker by its centre, so that one
     on the edge stays whole.
   - 1-px lines lie on half pixels, so that they are crisp at DPR 1. */

import { hatchLines, markerPath, type Hatch, type MarkerShape } from "./marks";
import { segmentEnd } from "./state";
import { sideOf, type AxisLayout } from "./layout";
import type { ResolvedTheme } from "./theme";
import type { BoxChannels, HoverState, Rect, Scale } from "./types";

/** What every series kind needs in order to be drawn: the channels, both scales,
    the colour. */
export interface DrawBase {
  x: Float64Array;
  y: Float64Array;
  length: number;
  xScale: Scale;
  yScale: Scale;
  color: string;
  alpha: number;
}

export interface LineDrawItem extends DrawBase {
  kind: "line";
  strokeWidth: number;
  dash?: readonly number[];
  markers: "auto" | "always" | "never";
  step?: boolean;
  /** A step in x longer than this breaks the course; off without it. */
  maxGap?: number;
  /** The markers' shape; a circle without one. */
  marker?: MarkerShape;
  /** The course runs over bars: a stroke of the ground lies beneath it. */
  halo?: boolean;
  /** Its x axis is zoomed: nothing shows left or right of the plot. */
  zoomed?: boolean;
}

export interface AreaDrawItem extends DrawBase {
  kind: "area";
  /** Lower edge per point; null = the fixed baseline at `baseline`. */
  y0: Float64Array | null;
  /** Fixed lower edge in domain space; only effective where y0 is null. */
  baseline: number;
  fillOpacity: number;
  strokeWidth: number;
  dash?: readonly number[];
  /** Lines across the fill, in the series' colour. */
  hatch?: Hatch;
  /** A stacked member: a line in the ground's colour parts it from the
      member above. */
  edges?: boolean;
  /** A step in x longer than this closes the section; off without it. */
  maxGap?: number;
  zoomed?: boolean;
}

export interface BarDrawItem extends DrawBase {
  kind: "bar";
  /** Foot per bar - a stacked bar stands on the stack below;
      null = the fixed baseline at `baseline`. */
  y0: Float64Array | null;
  /** Fixed lower edge in domain space; only effective where y0 is null. */
  baseline: number;
  /** Left edge relative to the x value, in domain units (ADR-0002). */
  offset: number;
  /** The x scale runs down the plot and the y scale across it (roles.ts). */
  turned?: boolean;
  /** Bar width in domain units. */
  width: number;
  /** Lines across the bars, in the background's colour. */
  hatch?: Hatch;
  /** A stacked member: a line in the ground's colour along each foot parts
      it from the bar below. */
  edges?: boolean;
  /** Where the value axis draws its zero line, in pixels: bars on it stand on
      the line's edge, from either side. */
  zeroLine?: number;
  /** Bars with a colour of their own: per bar the index into `colors` and,
      under encoding by marks, `hatches`. */
  paints?: { of: Uint32Array; colors: readonly string[]; hatches: readonly Hatch[] | null };
}

export interface BoxDrawItem extends DrawBase {
  kind: "box";
  /** The further numbers beside the median in y (ADR-0011). */
  box: BoxChannels;
  /** Left edge relative to the x value, in domain units (ADR-0002). */
  offset: number;
  /** Box width in domain units. */
  width: number;
  /** Lines across the box, in the series' colour. */
  hatch?: Hatch;
  zoomed?: boolean;
}

export interface ScatterDrawItem extends DrawBase {
  kind: "scatter";
  radius: number;
  /** The points' shape; a circle without one. */
  marker?: MarkerShape;
}

export interface StateDrawItem extends DrawBase {
  kind: "state";
  /** Colours per state code, resolved once per frame. The loop reads a colour
      through its index and never resolves a CSS variable. */
  colors: readonly string[];
  /** Lane in pixels - top and bottom, in container coordinates. */
  laneTop: number;
  laneBottom: number;
  /** Where the last segment ends (lastSegmentEnd). */
  lastEnd: number;
  /** A hatch per state code, across its colour; null draws colour alone. */
  hatches?: readonly Hatch[] | null;
  /** How grave each state is, by code; where several share a device pixel the
      gravest shows, among equals the one with the longest time. */
  ranks?: readonly number[];
}

export interface MatrixDrawItem extends DrawBase {
  kind: "matrix";
  /** Bucket per point: the index into colors, or -1 for a hole. Computed once
      per frame, so that the loop calls no function per cell. */
  buckets: Int32Array;
  colors: readonly string[];
  /** Cell edges in domain units. */
  width: number;
  height: number;
  /** A hatch per bucket, across its colour; null draws colour alone. */
  hatches?: readonly Hatch[] | null;
  /** The text each cell writes, by point, and how: the font and one line's
      height. Without it no cell carries text. */
  labels?: { text: (i: number) => string; font: string; lineHeight: number } | null;
}

/** Mirrors the union of the series configuration (types.ts). */
export type SeriesDrawItem =
  | LineDrawItem
  | AreaDrawItem
  | BarDrawItem
  | BoxDrawItem
  | ScatterDrawItem
  | StateDrawItem
  | MatrixDrawItem;

/** A limit, ready in pixels. A band carries two edges, a line twice the same
    one. */
export interface LimitDrawItem {
  orientation: "x" | "y";
  fromPx: number;
  toPx: number;
  color: string;
  band: boolean;
  /** Dash pattern; empty means solid. It carries the difference between a chosen
      and a calculated limit (ADR-0008). */
  dash: readonly number[];
  /** A stroke of the ground beneath the line. */
  halo?: boolean;
  /** A band hatched in its colour, not only tinted. */
  hatch?: boolean;
}

export interface SeriesLayerInput {
  width: number;
  height: number;
  plot: Rect;
  axes: readonly AxisLayout[];
  theme: ResolvedTheme;
  series: readonly SeriesDrawItem[];
  /** Bands lie below every series, lines above every series: a band is ground,
      a line is a landmark, and one common layer would hide one of them behind
      an area series. */
  limitBands: readonly LimitDrawItem[];
  limitLines: readonly LimitDrawItem[];
  /** The page is being printed. */
  paper?: boolean;
  /** Device pixels per pixel of the layer; 1 without it. */
  ratio?: number;
}

/** A pixel on the nearest device pixel. The slack makes two edges that are one
    but for float noise round alike. */
function snap(px: number, ratio: number): number {
  return Math.round(px * ratio + 1e-6) / ratio;
}

/** Align 1-px lines to half pixels. */
function crisp(px: number): number {
  return Math.round(px) + 0.5;
}

function drawGrid(ctx: CanvasRenderingContext2D, input: SeriesLayerInput): void {
  const { plot, axes, theme } = input;
  const x1 = plot.x;
  const x2 = plot.x + plot.width;
  const y1 = plot.y;
  const y2 = plot.y + plot.height;

  ctx.lineWidth = 1;
  for (const axis of axes) {
    if (!axis.grid) continue;
    // The zero line is stronger than the rest of the grid.
    for (const pass of [0, 1] as const) {
      const zeroLine = pass === 1;
      ctx.beginPath();
      let any = false;
      for (const tick of axis.ticks) {
        // A name's place 0 is not the number 0.
        const isZero = axis.orientation === "y" && axis.names !== true && tick.value === 0;
        if (isZero !== zeroLine) continue;
        any = true;
        if (sideOf(axis) === "y") {
          const py = crisp(tick.px);
          ctx.moveTo(x1, py);
          ctx.lineTo(x2, py);
        } else {
          const px = crisp(tick.px);
          ctx.moveTo(px, y1);
          ctx.lineTo(px, y2);
        }
      }
      if (!any) continue;
      ctx.strokeStyle = zeroLine ? theme.colorAxis : theme.colorGrid;
      ctx.stroke();
    }
  }
}

/* ---------------- Hatches ----------------

   Lines across a fill, clipped to it: a pattern a reader can tell apart where
   the colours cannot be. One path of lines per filled path, across the plot,
   so a series of bars stays one stroke however many bars it has. */

const HATCH_SPACING = 6;

function drawHatch(ctx: CanvasRenderingContext2D, area: Path2D, box: Rect, hatch: Hatch, color: string): void {
  if (hatch === "none") return;
  const flat = hatchLines(box, hatch, HATCH_SPACING);
  const lines = new Path2D();
  for (let i = 0; i < flat.length; i += 4) {
    lines.moveTo(flat[i] as number, flat[i + 1] as number);
    lines.lineTo(flat[i + 2] as number, flat[i + 3] as number);
  }
  ctx.save();
  ctx.clip(area);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  ctx.stroke(lines);
  ctx.restore();
}

/* ---------------- Line ---------------- */

/** From this number of points on, markers="auto" marks only isolated points. */
const MARKER_LIMIT = 60;

/** Is the value at i present, with a gap or the edge on either side? Such a
    point is a lone moveTo in the path - no stroke, no pixel - and only a marker
    shows it. */
function isolated(xs: Float64Array, ys: Float64Array, n: number, i: number, maxGap: number | undefined): boolean {
  return (
    (i === 0 || Number.isNaN(ys[i - 1] as number) || longStep(xs, i, maxGap)) &&
    (i === n - 1 || Number.isNaN(ys[i + 1] as number) || longStep(xs, i + 1, maxGap))
  );
}

/** Is the step from reading i - 1 to reading i longer than maxGap? Equal to it
    is not: a gap is a silence longer than the threshold. */
function longStep(xs: Float64Array, i: number, maxGap: number | undefined): boolean {
  return maxGap !== undefined && i > 0 && (xs[i] as number) - (xs[i - 1] as number) > maxGap;
}

/** Markers, filled after the plot's clip is lifted: a point on the plot's
    edge - the 100 % of a Pareto, the first day of a burn-down - is a whole
    point, not half of one. Only points whose centre lies in the plot are in
    them, so nothing beyond a zoomed edge shows. */
interface Markers {
  path: Path2D;
  color: string;
  alpha: number;
  /** Rings: stroked, not filled. */
  ring?: boolean;
  /** A rim of this colour around each. */
  halo?: string;
}

/** Is the centre inside the plot? Half a pixel of slack for float noise at
    the domain's ends. */
function inPlot(plot: Rect, px: number, py: number): boolean {
  return px >= plot.x - 0.5 && px <= plot.x + plot.width + 0.5 && py >= plot.y - 0.5 && py <= plot.y + plot.height + 0.5;
}

function drawLine(ctx: CanvasRenderingContext2D, item: LineDrawItem, plot: Rect, ground: string, late: Markers[]): void {
  const n = item.length;
  const xm = item.xScale.m;
  const xb = item.xScale.b;
  const ym = item.yScale.m;
  const yb = item.yScale.b;
  const xs = item.x;
  const ys = item.y;

  const step = item.step === true;
  const path = new Path2D();
  let penDown = false;
  let held = 0; // a step line's last y in pixels
  for (let i = 0; i < n; i++) {
    const value = ys[i] as number;
    const px = (xs[i] as number) * xm + xb;
    if (penDown && longStep(xs, i, item.maxGap)) {
      // A reading is good for maxGap: the hold ends there, not at the next
      // reading across the silence.
      if (step) path.lineTo(((xs[i - 1] as number) + (item.maxGap as number)) * xm + xb, held);
      penDown = false;
    }
    if (Number.isNaN(value)) {
      // A held value holds until the gap's x: that sample says it is no longer
      // known from there, not that it never was.
      if (step && penDown) path.lineTo(px, held);
      penDown = false; // gap
      continue;
    }
    const py = value * ym + yb;
    if (penDown) {
      if (step) path.lineTo(px, held);
      path.lineTo(px, py);
    } else {
      path.moveTo(px, py);
      penDown = true;
    }
    held = py;
  }

  if (item.halo === true) {
    ctx.strokeStyle = ground;
    ctx.lineWidth = item.strokeWidth + 2;
    ctx.setLineDash([]);
    ctx.stroke(path);
  }
  ctx.strokeStyle = item.color;
  ctx.lineWidth = item.strokeWidth;
  if (item.dash !== undefined && item.dash.length > 0) {
    ctx.setLineDash(item.dash as number[]);
  } else {
    ctx.setLineDash([]);
  }
  ctx.stroke(path); // exactly one stroke per series
  ctx.setLineDash([]);

  if (item.markers !== "never") {
    const every = item.markers === "always" || n <= MARKER_LIMIT;
    const r = item.strokeWidth + 1.5;
    const shape = item.marker ?? "circle";
    const points = new Path2D();
    for (let i = 0; i < n; i++) {
      const value = ys[i] as number;
      if (Number.isNaN(value)) continue;
      if (!every && !isolated(xs, ys, n, i, item.maxGap)) continue;
      const px = (xs[i] as number) * xm + xb;
      const py = value * ym + yb;
      if (inPlot(plot, px, py)) markerPath(points, shape, px, py, r);
    }
    late.push({ path: points, color: item.color, alpha: item.alpha, ...(item.halo === true && { halo: ground }) }); // batched marker pass
  }
}

/* ---------------- Area ----------------

   Two paths over the same channels: the fill closes along the lower edge, the
   outline follows only the upper one. A shared path would be the way by which
   the baseline gets stroked along.

   A gap in either channel ends the current section; the next present point
   begins a new one. A gap is a hole, not a straight line across it.
   A section of one point has no width to fill: it is a stroke from its foot to
   its value, or it would not be drawn at all. */

function drawArea(ctx: CanvasRenderingContext2D, item: AreaDrawItem, plot: Rect, ground: string): void {
  const n = item.length;
  const xm = item.xScale.m;
  const xb = item.xScale.b;
  const ym = item.yScale.m;
  const yb = item.yScale.b;
  const xs = item.x;
  const ys = item.y;
  const us = item.y0;
  const baselinePx = item.baseline * ym + yb;

  const fill = new Path2D();
  const outline = new Path2D();
  const lone = new Path2D();
  let i = 0;
  while (i < n) {
    while (
      i < n &&
      (Number.isNaN(ys[i] as number) || (us !== null && Number.isNaN(us[i] as number)))
    ) {
      i++;
    }
    if (i >= n) break;
    const start = i;
    while (
      i < n &&
      !Number.isNaN(ys[i] as number) &&
      (us === null || !Number.isNaN(us[i] as number)) &&
      (i === start || !longStep(xs, i, item.maxGap))
    ) {
      i++;
    }
    const end = i - 1;

    if (start === end) {
      const px = (xs[start] as number) * xm + xb;
      lone.moveTo(px, us === null ? baselinePx : (us[start] as number) * ym + yb);
      lone.lineTo(px, (ys[start] as number) * ym + yb);
      continue;
    }

    for (let k = start; k <= end; k++) {
      const px = (xs[k] as number) * xm + xb;
      const py = (ys[k] as number) * ym + yb;
      if (k === start) {
        fill.moveTo(px, py);
        outline.moveTo(px, py);
      } else {
        fill.lineTo(px, py);
        outline.lineTo(px, py);
      }
    }
    if (us === null) {
      fill.lineTo((xs[end] as number) * xm + xb, baselinePx);
      fill.lineTo((xs[start] as number) * xm + xb, baselinePx);
    } else {
      for (let k = end; k >= start; k--) {
        fill.lineTo((xs[k] as number) * xm + xb, (us[k] as number) * ym + yb);
      }
    }
    fill.closePath();
  }

  ctx.globalAlpha = item.alpha * item.fillOpacity;
  ctx.fillStyle = item.color;
  ctx.fill(fill);

  ctx.globalAlpha = item.alpha;
  // Across a faint fill the hatch takes the series' colour, not the ground's.
  drawHatch(ctx, fill, plot, item.hatch ?? "none", item.color);
  if (item.edges === true) {
    // A stacked member: a pixel of ground on either side of its outline. The
    // one below the outline parts its fill from the member above; the one
    // above lies under that member's fill, drawn next, and does not show.
    ctx.setLineDash([]);
    ctx.strokeStyle = ground;
    ctx.lineWidth = item.strokeWidth + 2;
    ctx.stroke(outline);
  }
  ctx.strokeStyle = item.color;
  if (item.strokeWidth > 0) {
    ctx.setLineDash((item.dash ?? []) as number[]);
    ctx.lineWidth = item.strokeWidth;
    ctx.stroke(outline);
  }
  ctx.setLineDash([]);
  // Even without an outline: a lone point has nothing else to be seen by.
  ctx.lineWidth = Math.max(1, item.strokeWidth);
  ctx.stroke(lone);
}

/** The stretch between two pixels on device pixels, as start and length: the
    edges are rounded, not the length, so that neighbours share one edge. Never
    less than one device pixel. */
function span(a: number, b: number, ratio: number): [number, number] {
  const from = snap(Math.min(a, b), ratio);
  return [from, Math.max(1 / ratio, snap(Math.max(a, b), ratio) - from)];
}

/** A bar's end and foot on device pixels. One standing on zero where the zero
    line is drawn begins at that line's side, not under or short of it. */
function reach(end: number, foot: number, footValue: number, zeroLine: number | undefined, ratio: number): [number, number] {
  const to = snap(end, ratio);
  let from = snap(foot, ratio);
  if (zeroLine !== undefined && footValue === 0 && end !== foot) {
    // The line covers [zeroLine, zeroLine + 1]; a pixel it only partly covers is the bar's.
    from = end < foot ? Math.ceil(zeroLine * ratio - 1e-6) / ratio : Math.floor((zeroLine + 1) * ratio + 1e-6) / ratio;
  }
  // A value that is one is never less than a device pixel.
  if (end !== foot && (end < foot ? from - to : to - from) < 1 / ratio) return [from + (end < foot ? -1 : 1) / ratio, from];
  return [to, from];
}

/* ---------------- Bars (ADR-0002) ----------------

   Offset and width come in in domain units and are turned into pixels with the
   slope of the x scale - a distance, not a place, hence without the intercept.
   One Path2D and one fill() for the whole series, or per colour where the bars
   have their own. */

function drawBars(ctx: CanvasRenderingContext2D, item: BarDrawItem, plot: Rect, ground: string, ratio: number): void {
  const n = item.length;
  const xm = item.xScale.m;
  const xb = item.xScale.b;
  const ym = item.yScale.m;
  const yb = item.yScale.b;
  const xs = item.x;
  const ys = item.y;
  const us = item.y0;
  const baselinePx = item.baseline * ym + yb;
  const edgePx = item.offset * xm;
  const widthPx = item.width * xm;

  // One path per paint; a series without its own has the one.
  const of = item.paints?.of;
  const paths = [new Path2D()];
  // A stacked bar's foot where it stands on another bar - not on zero.
  const feet = item.edges === true && us !== null ? new Path2D() : null;
  for (let i = 0; i < n; i++) {
    const value = ys[i] as number;
    if (Number.isNaN(value)) continue; // a gap leaves its bar out
    const px = (xs[i] as number) * xm + xb + edgePx;
    const py = value * ym + yb;
    const footPx = us === null ? baselinePx : (us[i] as number) * ym + yb;
    if (Number.isNaN(footPx)) continue; // a gap in the baseline leaves it out too
    const [left, width] = span(px, px + widthPx, ratio);
    const [end, foot] = reach(py, footPx, us === null ? item.baseline : (us[i] as number), item.zeroLine, ratio);
    (paths[of?.[i] ?? 0] ??= new Path2D()).rect(left, end, width, foot - end);
    if (feet !== null && us?.[i] !== 0) {
      const at = snap(footPx, ratio);
      feet.moveTo(left, at);
      feet.lineTo(left + width, at);
    }
  }
  // forEach passes over the paints no bar in the window has.
  paths.forEach((path, k) => {
    ctx.fillStyle = item.paints?.colors[k] ?? item.color;
    ctx.fill(path);
    drawHatch(ctx, path, plot, item.paints?.hatches?.[k] ?? item.hatch ?? "none", ground);
  });
  if (feet !== null) {
    ctx.strokeStyle = ground;
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.stroke(feet);
  }
}

/** As drawBars, with the place running down the plot and the value across it:
    a loop of its own, so that neither branches per point. */
function drawBarsAcross(ctx: CanvasRenderingContext2D, item: BarDrawItem, plot: Rect, ground: string, ratio: number): void {
  const n = item.length;
  const xm = item.xScale.m;
  const xb = item.xScale.b;
  const ym = item.yScale.m;
  const yb = item.yScale.b;
  const xs = item.x;
  const ys = item.y;
  const us = item.y0;
  const baselinePx = item.baseline * ym + yb;
  const edgePx = item.offset * xm;
  const heightPx = item.width * xm;

  const of = item.paints?.of;
  const paths = [new Path2D()];
  const feet = item.edges === true && us !== null ? new Path2D() : null;
  for (let i = 0; i < n; i++) {
    const value = ys[i] as number;
    if (Number.isNaN(value)) continue;
    const py = (xs[i] as number) * xm + xb + edgePx;
    const px = value * ym + yb;
    const footPx = us === null ? baselinePx : (us[i] as number) * ym + yb;
    if (Number.isNaN(footPx)) continue;
    const [top, height] = span(py, py + heightPx, ratio);
    const [end, foot] = reach(px, footPx, us === null ? item.baseline : (us[i] as number), item.zeroLine, ratio);
    (paths[of?.[i] ?? 0] ??= new Path2D()).rect(foot, top, end - foot, height);
    if (feet !== null && us?.[i] !== 0) {
      const at = snap(footPx, ratio);
      feet.moveTo(at, top);
      feet.lineTo(at, top + height);
    }
  }
  paths.forEach((path, k) => {
    ctx.fillStyle = item.paints?.colors[k] ?? item.color;
    ctx.fill(path);
    drawHatch(ctx, path, plot, item.paints?.hatches?.[k] ?? item.hatch ?? "none", ground);
  });
  if (feet !== null) {
    ctx.strokeStyle = ground;
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.stroke(feet);
  }
}

/* ---------------- Box ----------------

   Placed as a bar is (ADR-0002). Four paths for the whole series, each
   stroked or filled once: the boxes, filled faintly and outlined in full;
   the medians, heavier; the whiskers with their caps, half a box wide. Two
   more for the outliers on the box's centre line: dots, and rings for the far
   out; and one for the means' crosses. A gap - a missing median - leaves its box out whole. */

const BOX_FILL = 0.18;
const BOX_MEDIAN = 2;
const OUTLIER_RADIUS = 3;
/** Half the mean's ×, in pixels. */
const MEAN_SIZE = 3.5;
const MEAN_STROKE = 1.5;
/** How deep a notch cuts into each side, as a share of the box's width. */
const NOTCH_DEPTH = 0.2;
/** An outlier this many IQR of its own box beyond a quartile is far out: a
    ring, not a dot (ADR-0040). */
const FAR_OUT = 3;
/** Pixels left open between two boxes side by side, so that one's outline
    does not lie on the other's; dropped where a box is too narrow for it. */
const BOX_GAP = 3;

function drawBoxes(ctx: CanvasRenderingContext2D, item: BoxDrawItem, plot: Rect, late: Markers[]): void {
  const n = item.length;
  const xm = item.xScale.m;
  const xb = item.xScale.b;
  const ym = item.yScale.m;
  const yb = item.yScale.b;
  const xs = item.x;
  const ys = item.y;
  const { lowerQuartile, upperQuartile, lowerWhisker, upperWhisker, outliers, outlierOffsets, mean, notchLower, notchUpper } = item.box;
  const edgePx = item.offset * xm;
  const widthPx = item.width * xm;
  const gap = widthPx > 4 * BOX_GAP ? BOX_GAP / 2 : 0;
  // The centre's distance from the x value - exactly 0 for a box alone, so
  // that its pixel is the grid line's to the bit.
  const centrePx = (item.offset + item.width / 2) * xm;

  const boxes = new Path2D();
  const medians = new Path2D();
  const whiskers = new Path2D();
  const dots = new Path2D();
  const means = new Path2D();
  const rings = new Path2D();
  for (let i = 0; i < n; i++) {
    const median = ys[i] as number;
    if (Number.isNaN(median)) continue;
    // The 1px outline, whiskers and caps on half pixels and the 2px median on
    // whole ones, so that each stays crisp; a notch's slants cannot.
    const from = (xs[i] as number) * xm + xb + edgePx;
    const left = crisp(from + gap);
    const right = Math.round(from + widthPx - gap) - 0.5;
    const width = right - left;
    // Rounded as a grid line at the same x is, so that a whisker covers it
    // rather than standing a pixel beside it.
    const mid = crisp((xs[i] as number) * xm + xb + centrePx);
    const capPx = width / 4;
    const notchPx = width * NOTCH_DEPTH;
    const q1 = crisp((lowerQuartile[i] as number) * ym + yb);
    const q3 = crisp((upperQuartile[i] as number) * ym + yb);
    const py = Math.round(median * ym + yb);
    const nLo = notchLower === null ? Number.NaN : (notchLower[i] as number) * ym + yb;
    const nHi = notchUpper === null ? Number.NaN : (notchUpper[i] as number) * ym + yb;
    const notched = !Number.isNaN(nLo) && !Number.isNaN(nHi);
    if (!Number.isNaN(q1) && !Number.isNaN(q3)) {
      if (notched) {
        // The waist: in from each side at the notch's bounds to the median,
        // drawn as given even where a bound lies beyond its quartile.
        boxes.moveTo(left, q3);
        boxes.lineTo(left, nHi);
        boxes.lineTo(left + notchPx, py);
        boxes.lineTo(left, nLo);
        boxes.lineTo(left, q1);
        boxes.lineTo(right, q1);
        boxes.lineTo(right, nLo);
        boxes.lineTo(right - notchPx, py);
        boxes.lineTo(right, nHi);
        boxes.lineTo(right, q3);
        boxes.closePath();
      } else boxes.rect(left, q3, width, q1 - q3);
    }
    const inset = notched ? notchPx : 0;
    medians.moveTo(left + inset, py);
    medians.lineTo(right - inset, py);
    const m = mean === null ? Number.NaN : (mean[i] as number) * ym + yb;
    if (!Number.isNaN(m)) {
      means.moveTo(mid - MEAN_SIZE, m - MEAN_SIZE);
      means.lineTo(mid + MEAN_SIZE, m + MEAN_SIZE);
      means.moveTo(mid - MEAN_SIZE, m + MEAN_SIZE);
      means.lineTo(mid + MEAN_SIZE, m - MEAN_SIZE);
    }
    const lo = crisp((lowerWhisker[i] as number) * ym + yb);
    const hi = crisp((upperWhisker[i] as number) * ym + yb);
    // Each whisker from its quartile out, where both ends are given.
    for (const [start, to] of [[q3, hi], [q1, lo]] as const) {
      if (Number.isNaN(start) || Number.isNaN(to)) continue;
      whiskers.moveTo(mid, start);
      whiskers.lineTo(mid, to);
      whiskers.moveTo(mid - capPx, to);
      whiskers.lineTo(mid + capPx, to);
    }
    if (outliers !== null && outlierOffsets !== null) {
      // Far out by the box's own quartiles, in domain units; a box without
      // them has no far.
      const lower = lowerQuartile[i] as number;
      const upper = upperQuartile[i] as number;
      const reach = FAR_OUT * (upper - lower);
      for (let k = outlierOffsets[i] as number; k < (outlierOffsets[i + 1] as number); k++) {
        const v = outliers[k] as number;
        const path = v > upper + reach || v < lower - reach ? rings : dots;
        const oy = v * ym + yb;
        if (!inPlot(plot, mid, oy)) continue;
        path.moveTo(mid + OUTLIER_RADIUS, oy);
        path.arc(mid, oy, OUTLIER_RADIUS, 0, Math.PI * 2);
      }
    }
  }
  const alpha = ctx.globalAlpha;
  const cap = ctx.lineCap;
  ctx.globalAlpha = alpha * BOX_FILL;
  ctx.fillStyle = item.color;
  ctx.fill(boxes);
  ctx.globalAlpha = alpha;
  // Across a faint fill the hatch takes the series' colour, as an area's does.
  drawHatch(ctx, boxes, plot, item.hatch ?? "none", item.color);
  ctx.strokeStyle = item.color;
  ctx.setLineDash([]);
  ctx.lineCap = "butt";
  ctx.lineWidth = 1;
  ctx.stroke(boxes);
  ctx.stroke(whiskers);
  ctx.lineWidth = MEAN_STROKE;
  ctx.stroke(means);
  ctx.lineWidth = BOX_MEDIAN;
  ctx.stroke(medians);
  ctx.lineCap = cap;
  // Outliers are dots like any: whole on the plot's edge.
  late.push({ path: dots, color: item.color, alpha: item.alpha }, { path: rings, color: item.color, alpha: item.alpha, ring: true });
}

/* ---------------- Scatter ----------------

   No connecting path: a scatter claims no order between its points. One Path2D
   for the whole series, one fill() - the same batched move as the marker pass of
   the line. */

function drawScatter(item: ScatterDrawItem, plot: Rect, late: Markers[]): void {
  const n = item.length;
  const xm = item.xScale.m;
  const xb = item.xScale.b;
  const ym = item.yScale.m;
  const yb = item.yScale.b;
  const xs = item.x;
  const ys = item.y;
  const r = item.radius;
  const shape = item.marker ?? "circle";

  const points = new Path2D();
  for (let i = 0; i < n; i++) {
    const value = ys[i] as number;
    if (Number.isNaN(value)) continue; // a gap leaves its point out
    const px = (xs[i] as number) * xm + xb;
    const py = value * ym + yb;
    if (inPlot(plot, px, py)) markerPath(points, shape, px, py, r);
  }
  late.push({ path: points, color: item.color, alpha: item.alpha });
}


/* ---------------- State band (ADR-0007) ----------------

   A segment runs from the x value of one point to the x value of the next; the
   last one to the end of the domain, because otherwise the current state would
   be missing - and that is the one read first.

   One path per state, not per segment: the set of states is small and closed, so
   this costs as many fill() calls as there are states and not as many as there
   are changes. */

function drawStateBand(ctx: CanvasRenderingContext2D, item: StateDrawItem, plot: Rect, ground: string, ratio: number): void {
  const n = item.length;
  const xm = item.xScale.m;
  const xb = item.xScale.b;
  const xs = item.x;
  const ys = item.y;
  const top = snap(item.laneTop, ratio);
  const height = snap(item.laneBottom, ratio) - top;
  const count = item.colors.length;
  if (count === 0 || height <= 0) return;

  const paths: Path2D[] = [];
  for (let k = 0; k < count; k++) paths.push(new Path2D());
  const ranks = item.ranks;

  /* One state per device pixel: parts of pixels would mix into a colour no
     state has, and a rare grave state would vanish in it. Runs of one state
     are one rectangle. */
  const lo = Math.floor(plot.x * ratio);
  const hi = Math.ceil((plot.x + plot.width) * ratio);
  let runCode = -1;
  let runFrom = 0;
  let runTo = 0;
  let any = false;
  const put = (k: number, from: number, to: number) => {
    if (k === runCode && from === runTo) {
      runTo = to;
      return;
    }
    if (runCode >= 0) paths[runCode]?.rect(runFrom / ratio, top, (runTo - runFrom) / ratio, height);
    runCode = k;
    runFrom = from;
    runTo = to;
    any ||= k >= 0;
  };

  // The one pixel column several segments share, and each state's share of it.
  const share = new Float64Array(count);
  const touched: number[] = [];
  let column = Number.NaN;
  const settle = () => {
    let best = -1;
    let covered = 0;
    for (const k of touched) {
      const d = (ranks?.[k] ?? 0) - (ranks?.[best] ?? 0);
      if (best < 0 || d > 0 || (d === 0 && (share[k] as number) > (share[best] as number))) best = k;
      covered += share[k] as number;
    }
    // Mostly gap stays a hole, unless what is there is grave.
    if (best >= 0 && (covered >= 0.5 - 1e-6 || (ranks?.[best] ?? 0) > 0)) put(best, column, column + 1);
    for (const k of touched) share[k] = 0;
    touched.length = 0;
  };
  const add = (k: number, at: number, part: number) => {
    if (!(part > 1e-6)) return;
    if (at !== column) {
      settle();
      column = at;
    }
    if (share[k] === 0) touched.push(k);
    share[k] = (share[k] as number) + part;
  };

  for (let i = 0; i < n; i++) {
    const code = ys[i] as number;
    // A gap is a hole: not drawn, and not in a colour for "unknown". A colour
    // would be a claim about the interval.
    if (Number.isNaN(code)) continue;
    const k = code | 0;
    if (paths[k] === undefined) continue; // code outside the state list
    const from = xs[i] as number;
    const to = segmentEnd(xs, n, i, item.lastEnd);
    if (!(to > from)) continue;
    const a = Math.max(lo, (from * xm + xb) * ratio);
    const b = Math.min(hi, (to * xm + xb) * ratio);
    if (!(b > a)) continue;
    const first = Math.ceil(a - 1e-6);
    const last = Math.floor(b + 1e-6);
    if (first > last) {
      add(k, last, b - a); // within one column
      continue;
    }
    add(k, first - 1, first - a);
    if (last > first) {
      settle();
      column = Number.NaN;
      put(k, first, last);
    }
    add(k, last, b - last);
  }
  settle();
  put(-1, 0, 0);
  if (!any) return;

  for (let k = 0; k < count; k++) {
    ctx.fillStyle = item.colors[k] as string;
    ctx.fill(paths[k] as Path2D);
    drawHatch(ctx, paths[k] as Path2D, plot, item.hatches?.[k] ?? "none", ground);
  }
}

/* ---------------- Matrix (ADR-0002 in two dimensions) ----------------

   The colour per cell already stands as a bucket index when this loop runs. One
   path per bucket: the same batched move as with the state band, and for the same
   reason - the number of colours is small, the number of cells is not. */

function drawMatrix(ctx: CanvasRenderingContext2D, item: MatrixDrawItem, plot: Rect, theme: ResolvedTheme, ratio: number): void {
  const ground = theme.colorBg;
  const n = item.length;
  const xm = item.xScale.m;
  const xb = item.xScale.b;
  const ym = item.yScale.m;
  const yb = item.yScale.b;
  const xs = item.x;
  const ys = item.y;
  const buckets = item.buckets;
  const count = item.colors.length;
  if (count === 0) return;

  // Width and height are distances, not places: without the intercept.
  // The y slope is negative (domain minimum at the bottom), hence the absolute
  // value.
  const widthPx = item.width * xm;
  const heightPx = Math.abs(item.height * ym);

  const paths: Path2D[] = [];
  for (let k = 0; k < count; k++) paths.push(new Path2D());

  for (let i = 0; i < n; i++) {
    const k = buckets[i] as number;
    if (k < 0) continue; // hole
    const path = paths[k];
    if (path === undefined) continue;
    // A cell is centred on its pair of values.
    const px = (xs[i] as number) * xm + xb - widthPx / 2;
    // Its x channel runs row by row and cannot be searched; a cell wholly
    // outside the plot is left out of the path instead.
    if (px + widthPx < plot.x || px > plot.x + plot.width) continue;
    const py = (ys[i] as number) * ym + yb - heightPx / 2;
    if (py + heightPx < plot.y || py > plot.y + plot.height) continue;
    const [left, width] = span(px, px + widthPx, ratio);
    const [top, height] = span(py, py + heightPx, ratio);
    path.rect(left, top, width, height);
  }

  for (let k = 0; k < count; k++) {
    ctx.fillStyle = item.colors[k] as string;
    ctx.fill(paths[k] as Path2D);
    drawHatch(ctx, paths[k] as Path2D, plot, item.hatches?.[k] ?? "none", ground);
  }
  if (item.labels != null) drawCellLabels(ctx, item, plot, theme);
}

const DARK_INK = "#18181b";
const inkCache = new Map<string, string>();
let swatch: CanvasRenderingContext2D | null | undefined;

/** The ink on `color` over the theme's ground: the theme's text or ground, whichever contrasts more, where it
    reads at 4.5 : 1; else white or dark. A colour is painted onto one pixel and read back, so that any CSS
    colour the canvas can draw is understood; where it cannot be read, dark. */
export function inkOn(color: string, theme: Pick<ResolvedTheme, "colorInk" | "colorBg">): string {
  const { colorInk: text, colorBg: ground } = theme;
  const key = `${color}\0${ground}\0${text}`;
  let ink = inkCache.get(key);
  if (ink !== undefined) return ink;
  if (swatch === undefined) {
    const canvas = typeof document === "undefined" ? null : document.createElement("canvas");
    if (canvas !== null) canvas.width = canvas.height = 1;
    swatch = canvas?.getContext("2d", { willReadFrequently: true }) ?? null;
  }
  if (swatch === null || typeof swatch.getImageData !== "function") return DARK_INK;
  const context = swatch;
  const luminance = (...paints: string[]): number => {
    for (const paint of paints) {
      context.fillStyle = paint;
      context.fillRect(0, 0, 1, 1);
    }
    const [r = 255, g = 255, b = 255] = Array.from(context.getImageData(0, 0, 1, 1).data, (v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const under = luminance(ground, color);
  const contrast = (other: number) => (Math.max(under, other) + 0.05) / (Math.min(under, other) + 0.05);
  const [best, reads] = [text, ground]
    .map((own) => [own, contrast(luminance(ground, color, own))] as const)
    .reduce((a, b) => (b[1] > a[1] ? b : a));
  // DARK_INK's luminance is 0.0098.
  ink = reads >= 4.5 ? best : contrast(1) > contrast(0.0098) ? "#ffffff" : DARK_INK;
  inkCache.set(key, ink);
  return ink;
}

/** Each cell's text, centred, where its width plus 4 px and the line's height
    plus 2 px fit in the part of the cell the plot shows; elsewhere none, never
    cut. The text is in the ink that reads on its cell (`inkOn`); over a
    hatch, a rim of the cell's colour keeps the lines off the digits. */
function drawCellLabels(ctx: CanvasRenderingContext2D, item: MatrixDrawItem, plot: Rect, theme: ResolvedTheme): void {
  const { text: textOf, font, lineHeight } = item.labels as NonNullable<MatrixDrawItem["labels"]>;
  const widthPx = item.width * item.xScale.m;
  const heightPx = Math.abs(item.height * item.yScale.m);
  // Cells lower than a line: nothing to measure.
  if (heightPx < lineHeight + 2) return;
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  // Under forced colours every cell is the text colour.
  const inks = item.colors.map((c) => (theme.forced ? theme.colorBg : inkOn(c, theme)));
  for (let i = 0; i < item.length; i++) {
    if ((item.buckets[i] as number) < 0) continue;
    const left = Math.max((item.x[i] as number) * item.xScale.m + item.xScale.b - widthPx / 2, plot.x);
    const right = Math.min((item.x[i] as number) * item.xScale.m + item.xScale.b + widthPx / 2, plot.x + plot.width);
    const top = Math.max((item.y[i] as number) * item.yScale.m + item.yScale.b - heightPx / 2, plot.y);
    const bottom = Math.min((item.y[i] as number) * item.yScale.m + item.yScale.b + heightPx / 2, plot.y + plot.height);
    // Less than a margin of width: outside the plot, or too narrow for any text.
    if (bottom - top < lineHeight + 2 || right - left <= 4) continue;
    const text = textOf(i);
    if (ctx.measureText(text).width + 4 > right - left) continue;
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    const k = item.buckets[i] as number;
    if ((item.hatches?.[k] ?? "none") !== "none") {
      ctx.strokeStyle = item.colors[k] as string;
      ctx.strokeText(text, cx, cy);
    }
    ctx.fillStyle = inks[k] as string;
    ctx.fillText(text, cx, cy);
  }
}

/* ---------------- Limits ---------------- */

/** A limit's 1 px line on half pixels, and one that lies on the plot's edge
    just inside it, where the clip leaves it whole. */
function onPlot(px: number, start: number, end: number): number {
  const at = crisp(px);
  return px >= start - 0.5 && px <= end + 0.5 ? Math.min(end - 0.5, Math.max(start + 0.5, at)) : at;
}

function drawLimits(
  ctx: CanvasRenderingContext2D,
  plot: Rect,
  limits: readonly LimitDrawItem[],
  ground: string,
): void {
  for (const g of limits) {
    if (g.band) {
      // A side open to infinity lands at +-Infinity pixels; the plot's edge is where it is drawn to.
      const lo = g.orientation === "y" ? plot.y : plot.x;
      const hi = lo + (g.orientation === "y" ? plot.height : plot.width);
      const a = Math.max(lo, Math.min(g.fromPx, g.toPx));
      const b = Math.min(hi, Math.max(g.fromPx, g.toPx));
      ctx.fillStyle = g.color;
      ctx.save();
      // A band is ground, not a mark: it carries only enough opacity to make the
      // zone readable, without colouring the data above it.
      ctx.globalAlpha = 0.12;
      if (g.hatch !== true) {
        if (g.orientation === "y") ctx.fillRect(plot.x, a, plot.width, b - a);
        else ctx.fillRect(a, plot.y, b - a, plot.height);
        ctx.restore();
        continue;
      }
      // Hatched, the band says "zone" where its tint cannot be told apart: the
      // hatch lies over the tint at half the strength of a mark, and stays
      // ground under the data.
      const area = new Path2D();
      if (g.orientation === "y") area.rect(plot.x, a, plot.width, b - a);
      else area.rect(a, plot.y, b - a, plot.height);
      ctx.fill(area);
      ctx.globalAlpha = 0.5;
      drawHatch(ctx, area, plot, "rising", g.color);
      ctx.restore();
      continue;
    }
    ctx.beginPath();
    if (g.orientation === "y") {
      const py = onPlot(g.fromPx, plot.y, plot.y + plot.height);
      ctx.moveTo(plot.x, py);
      ctx.lineTo(plot.x + plot.width, py);
    } else {
      const px = onPlot(g.fromPx, plot.x, plot.x + plot.width);
      ctx.moveTo(px, plot.y);
      ctx.lineTo(px, plot.y + plot.height);
    }
    // A limit is read against what it crosses: a stroke of the ground parts it from a bar of any colour.
    if (g.halo === true) {
      ctx.strokeStyle = ground;
      ctx.lineWidth = 3;
      ctx.setLineDash([]);
      ctx.stroke();
    }
    ctx.strokeStyle = g.color;
    ctx.lineWidth = 1;
    ctx.setLineDash(g.dash as number[]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/** Empties a layer. On paper, neither by `clearRect` nor by assigning the size
    it has: a canvas drawn while the page prints is recorded call by call, either
    of those is recorded as a clear, and on the sheet a clear wipes whatever lies
    below - the other canvas, the page. A change of size is not recorded, so the
    width goes one pixel up and back. That resets the context, the transform with
    it. */
function wipe(ctx: CanvasRenderingContext2D, width: number, height: number, paper: boolean | undefined): void {
  if (paper !== true) return ctx.clearRect(0, 0, width, height);
  const transform = ctx.getTransform();
  const pixels = ctx.canvas.width;
  ctx.canvas.width = pixels + 1;
  ctx.canvas.width = pixels;
  ctx.setTransform(transform);
}

export function drawSeriesLayer(
  ctx: CanvasRenderingContext2D,
  input: SeriesLayerInput,
): void {
  const { width, height, plot, series } = input;
  wipe(ctx, width, height, input.paper);
  if (plot.width <= 0 || plot.height <= 0) return;

  drawGrid(ctx, input);

  const ratio = input.ratio ?? 1;
  const ground = input.theme.colorBg;
  const clipTo = (x: number, y: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(plot.x - x, plot.y - y, plot.width + 2 * x, plot.height + 2 * y);
    ctx.clip();
  };

  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const late: Markers[] = [];

  // Bands first: they are ground.
  ctx.globalAlpha = 1;
  clipTo(0, 0);
  drawLimits(ctx, plot, input.limitBands, ground);
  ctx.restore();

  // A course or a box at an end of its domain is as thick as elsewhere: its
  // clip is half its stroke wider there. Not across a zoomed end, and not for
  // bars and cells, whose whole area would show beyond it.
  let widest = 0;
  for (const item of series) {
    if (item.kind === "line" || item.kind === "area") widest = Math.max(widest, item.strokeWidth / 2 + (item.kind === "line" && item.halo === true ? 1 : 0));
    else if (item.kind === "box") widest = Math.max(widest, BOX_MEDIAN / 2);
  }

  for (const item of series) {
    if (item.length === 0) continue;
    const bleed = item.kind === "line" || item.kind === "area" || item.kind === "box";
    const over = bleed ? Math.ceil(widest) : 0;
    clipTo(bleed && item.zoomed !== true ? over : 0, over);
    ctx.globalAlpha = item.alpha;
    // Exactly one branch per series, outside the point loop: the calculation in
    // the loop thereby stays monomorphic and allocation-free.
    switch (item.kind) {
      case "line":
        drawLine(ctx, item, plot, ground, late);
        break;
      case "area":
        drawArea(ctx, item, plot, ground);
        break;
      case "bar":
        (item.turned === true ? drawBarsAcross : drawBars)(ctx, item, plot, ground, ratio);
        break;
      case "box":
        drawBoxes(ctx, item, plot, late);
        break;
      case "scatter":
        drawScatter(item, plot, late);
        break;
      case "state":
        drawStateBand(ctx, item, plot, ground, ratio);
        break;
      case "matrix":
        drawMatrix(ctx, item, plot, input.theme, ratio);
        break;
    }
    ctx.restore();
  }

  // Lines last: they are landmarks and must stay visible above a filled area.
  ctx.globalAlpha = 1;
  clipTo(0, 0);
  drawLimits(ctx, plot, input.limitLines, ground);
  ctx.restore();

  for (const markers of late) {
    ctx.globalAlpha = markers.alpha;
    if (markers.ring === true) {
      ctx.strokeStyle = markers.color;
      ctx.lineWidth = 1;
      ctx.stroke(markers.path);
    } else {
      if (markers.halo !== undefined) {
        ctx.strokeStyle = markers.halo;
        ctx.lineWidth = 2;
        ctx.stroke(markers.path);
      }
      ctx.fillStyle = markers.color;
      ctx.fill(markers.path);
    }
  }
  ctx.globalAlpha = 1;
}

export interface OverlayLayerInput {
  width: number;
  height: number;
  plot: Rect;
  theme: ResolvedTheme;
  hover: HoverState | null;
  /** The crosshair another chart's pointer asks for (`syncId`); the own
      hover wins. */
  syncPx: number | null;
  /** The rows stand along y: the crosshair lies level (roles.ts). */
  turned?: boolean;
  /** The stretch a reader is marking, in pixels - drawn while the pointer is
      down and never kept (ADR-0074). */
  band?: readonly [number, number] | null;
  /** The page is being printed. */
  paper?: boolean;
}

export function drawOverlayLayer(
  ctx: CanvasRenderingContext2D,
  input: OverlayLayerInput,
): void {
  const { width, height, plot, theme, hover } = input;
  wipe(ctx, width, height, input.paper);
  if (input.band != null && plot.width > 0 && plot.height > 0) {
    // The first series colour: the theme's emphasis. In forced colours that is
    // the text colour, so the band is an outline and no fill.
    const [a, b] = input.band;
    const x = Math.min(a, b);
    const w = Math.abs(b - a);
    ctx.save();
    ctx.setLineDash([]);
    ctx.strokeStyle = theme.series[0] ?? theme.colorText;
    ctx.lineWidth = 1;
    ctx.strokeRect(crisp(x), plot.y + 0.5, w, plot.height - 1);
    ctx.restore();
  }
  const turned = input.turned === true;
  const at = (turned ? hover?.hit.yPx : hover?.hit.xPx) ?? input.syncPx;
  if (at === null || plot.width <= 0 || plot.height <= 0) return;

  // Crosshair at the snapped pixel position of the place.
  const line = crisp(at);
  const start = turned ? plot.y : plot.x;
  if (line >= start && line <= start + (turned ? plot.height : plot.width)) {
    ctx.beginPath();
    if (turned) {
      ctx.moveTo(plot.x, line);
      ctx.lineTo(plot.x + plot.width, line);
    } else {
      ctx.moveTo(line, plot.y);
      ctx.lineTo(line, plot.y + plot.height);
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = theme.colorAxis;
    ctx.setLineDash([]);
    ctx.stroke();
  }

  // Hover marker: fill in the series colour, a 2-px ring in the background
  // colour. The overlay is not clipped: a reading beyond a zoomed edge
  // - the nearest one can lie there - gets no marker on the axis.
  for (const marker of hover?.marker ?? []) {
    if (marker.x < plot.x || marker.x > plot.x + plot.width || marker.y < plot.y || marker.y > plot.y + plot.height) {
      continue;
    }
    ctx.beginPath();
    ctx.arc(marker.x, marker.y, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = theme.colorBg;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(marker.x, marker.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = marker.color;
    ctx.fill();
  }
}
