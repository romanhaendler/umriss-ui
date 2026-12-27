/* Layout engine.

   Layout area = container size minus the axis bands on all four sides minus the
   padding. Several axes on the same side stack from the inside outwards
   in registration order, separated by a fixed gap.

   Order of the calculation, the resolved chicken-and-egg chain:
   1. The extents of every axis are already known (independent of the layout, out
      of the bound series; see scene.ts).
   2. X band heights: these depend only on the line height of the labels and on
      the title, not on the tick values - so they can be determined without
      knowing the plot width. That fixes the plot height.
   3. Per y axis: ticks out of the plot height, labels formatted, the width of the
      longest label measured through the measuring span → band width → plot width.
   4. X ticks out of the plot width; a collision of the first or last label with
      the edge is resolved by shifting, never by cutting off.
   Every band size is rounded to a whole number and stabilised individually with
   hysteresis. */

import { LinearScale } from "./scale";
import { formatTick, tickFn, type ValueFormat } from "./format";
import { alignedTicks, niceDomain, dataDomain, tickStep, ticksFor } from "./ticks";
import {
  breaks as calendarBreaks,
  calendarFrom,
  MINUTE,
  SECOND,
  toWorkingTime,
  toWallClock,
} from "./workingTime";
import { dateText, isMidnight, spansYears, timeDomain, timeLabels, timeStepFor, timeText, timeTicks } from "./time";
import type { WorkingInterval } from "./workingTime";
import type { AxisOrientation, AxisPosition, Rect } from "./types";
import type { TextSize } from "./measure";

export const TICK_LEN = 5;
export const TICK_GAP = 4;
/** Fixed gap between stacked bands on the same side. */
export const BAND_GAP = 8;
export const TITLE_GAP = 4;
/** A band shrinks only once it is at least this much too large. */
export const HYSTERESIS = 8;

export const CLASS_TICK = "uc-tick-label";
export const CLASS_TITLE = "uc-axis-title";

export interface AxisInput {
  /** Unique key: orientation + id. */
  key: string;
  id: string;
  orientation: AxisOrientation;
  position: AxisPosition;
  label?: string;
  grid: boolean;
  /** Raw extent out of the bound series (independent of the layout). */
  extent: readonly [number, number];
  /** Bars stand on this value axis: a "nice" domain ends above the largest. */
  headroom?: boolean;
  /** "visible" arrives as its extent and is then widened as "nice" is. */
  domainMode: "nice" | "data" | "visible" | readonly [number, number];
  /** A zoomed x axis: its own domain, where the view puts a span in its place. */
  ownDomainMode?: "nice" | "data" | "visible" | readonly [number, number];
  tickCount?: number;
  tickFormat?: ValueFormat;
  /** Fixed tick values instead of the 1-2-5 algorithm. */
  tickValues?: readonly number[];
  /** The fixed ticks are the caller's numbers or instants, not the names of
      categories: their labels are never cut. */
  numeric?: boolean;
  /** The values themselves on an x axis, without the half Step bars and cells
      add to `extent`: what a "nice" domain is rounded from. */
  valueExtent?: readonly [number, number];
  /** Every x of the axis' series is a midnight: a reading is written as its
      date alone. */
  dateOnly?: boolean;
  /** The limit labels of an x axis get a line of their own below the ticks. */
  limitRow?: boolean;
  /** The values are instants: ticks on local boundaries, labels by level. */
  time?: boolean;
  /** The Step of the bars and boxes on a time axis: its ticks are never closer
      than that. */
  barStep?: number;
  /** The IANA zone the instants are ticked and written in; the reader's
      where it is left out. */
  timeZone?: string;
  /** Working calendar; the axis then stands in working time, and carries
      time. The module behind it builds a calendar out of the list once and
      keeps it. */
  calendar?: readonly WorkingInterval[];
  /** A further y axis: its ticks on the first y axis' grid. */
  alignTicks?: boolean;
  /** Labels of the limits on a y axis: they stand in its band beside the
      ticks, so the band is as wide as the widest of both. */
  limitLabels?: readonly string[];
}

export interface TickLayout {
  value: number;
  label: string;
  /** Pixel position on the axis (container coordinates). */
  px: number;
  /** Left edge of the label in container coordinates (x axes only). */
  labelLeft: number;
  labelWidth: number;
}

export interface AxisLayout {
  key: string;
  id: string;
  orientation: AxisOrientation;
  position: AxisPosition;
  label?: string;
  grid: boolean;
  /** Band rectangle in container coordinates. */
  band: Rect;
  /** Band width (y) or band height (x). */
  size: number;
  /** Distance of the band from the plot: 0 = directly at the plot. */
  stack: number;
  domain: readonly [number, number];
  /** What a zoomed x axis would show unzoomed: its own domain at this width. */
  ownDomain?: readonly [number, number];
  scale: LinearScale;
  ticks: readonly TickLayout[];
  /** Formatter of this axis; the tooltip labels the x value with it too.
      `seconds` asks a time axis without a format of its own for the seconds
      (readings less than a minute apart), `year` for the year (two ends of a
      range that would read alike); every other formatter ignores both. */
  format: (v: number, seconds?: boolean | "ms", year?: boolean) => string;
  /** Height of the title text; used as the band width for rotated y titles. */
  titleSize: number;
  /** Places at which the calendar removed time, in pixels. An axis that takes a
      weekend out and says nothing claims a continuity that does not exist. */
  breaks: readonly number[];
  /** A y axis' limit labels stand inside the plot, not beside the ticks: in
      the band they would have taken more than LIMIT_SHARE of the width. */
  limitsInside: boolean;
  /** A y axis whose ticks are the names of categories, not numbers. */
  names?: boolean;
  /** An x axis whose limit labels have a line of their own: its distance from
      the plot's edge. */
  limitRowAt?: number;
}

export interface LayoutResult {
  width: number;
  height: number;
  plot: Rect;
  axes: readonly AxisLayout[];
}

export interface LayoutInput {
  width: number;
  height: number;
  padding: { top: number; right: number; bottom: number; left: number };
  /** Axes in registration order. */
  axes: readonly AxisInput[];
  measure: (text: string, className: string) => TextSize;
  /** Persistent hysteresis state per band key. */
  hysteresis: Map<string, number>;
  /** The locale of the labels - the chart's wording's. */
  locale?: string;
}

export const EMPTY_LAYOUT: LayoutResult = {
  width: 0,
  height: 0,
  plot: { x: 0, y: 0, width: 0, height: 0 },
  axes: [],
};

/** Round to a whole number and stabilise with hysteresis. */
function stabilize(key: string, needed: number, hysteresis: Map<string, number>): number {
  const next = Math.ceil(needed);
  const previous = hysteresis.get(key);
  if (previous === undefined) {
    hysteresis.set(key, next);
    return next;
  }
  if (next > previous) {
    hysteresis.set(key, next);
    return next; // grows at once
  }
  if (previous - next >= HYSTERESIS) {
    hysteresis.set(key, next);
    return next; // shrinks only on a clear excess
  }
  return previous;
}

/** The calendar of an axis; an empty list is none. */
function calendarOf(axis: AxisInput): readonly WorkingInterval[] | undefined {
  return axis.calendar !== undefined && axis.calendar.length > 0 ? axis.calendar : undefined;
}

/** Does a time axis span its smallest step? Less - the [0, 1] of an axis
    without data, a millisecond of 1970 - has no tick worth a label. */
function readable(domain: readonly [number, number]): boolean {
  return domain[1] - domain[0] >= SECOND;
}

/** The readable step of a time axis over its domain. */
function stepOf(axis: AxisInput, domain: readonly [number, number], tickCount: number) {
  return timeStepFor(domain[1] - domain[0], tickCount, axis.barStep);
}

function domainOf(
  axis: AxisInput,
  tickCount: number,
): readonly [number, number] {
  const mode = axis.domainMode;
  if (Array.isArray(mode)) {
    const fixed = mode as readonly [number, number];
    if (fixed[0] === fixed[1]) return [fixed[0] - 1, fixed[1] + 1];
    return fixed;
  }
  const [min, max] = axis.extent;
  // One instant stands in the middle of its minute: a domain without a readable
  // step would leave the reading without any time.
  if (axis.time === true && calendarOf(axis) === undefined && min === max && Number.isFinite(min)) {
    return [min - MINUTE / 2, min + MINUTE / 2];
  }
  // A working time axis gets no "nice" domain. Working time is
  // milliseconds, and a rounded-up end would lie outside [0, total] - there is no
  // wall clock time back there, and the tick generation needs it. The data span
  // the extent, not the round number.
  if (calendarOf(axis) !== undefined) return dataDomain(min, max);
  if (mode === "data") return dataDomain(min, max);
  // Named ticks are the axis' ticks: "nice" widens to them, not to a 1-2-5
  // grid nobody sees. That grid left categories a step of blank on one side
  // and half of one on the other, and on a narrow chart a third of the plot.
  const named = axis.tickValues;
  if (named !== undefined && named.length > 0) {
    return dataDomain(Math.min(min, ...named), Math.max(max, ...named));
  }
  if (axis.time === true) {
    // "Nice" on a time axis is the step's local boundary, not a round number of
    // milliseconds - where there is a step to speak of.
    // Widened to whole units of the step, not to the step: six-hour ticks
    // would stretch a day's 05:00 to 19:00 over all 24 hours, and a narrow
    // chart would show its data in the middle half. Minutes are the
    // exception - a whole minute is no margin, and a point on the edge would
    // be cut in half.
    if (max - min < MINUTE) return dataDomain(min, max);
    const step = stepOf(axis, [min, max], tickCount);
    return timeDomain(min, max, step.unit === "minute" ? step : { ...step, n: 1, ms: step.ms / step.n }, axis.timeZone);
  }
  // A bar's half Step widens the nice domain only where the bar would be cut:
  // rounded after it, 0 to 23 began at -5.
  const [lo, hi] = niceDomain(...(axis.valueExtent ?? [min, max]), tickCount, axis.headroom);
  return [Math.min(lo, min), Math.max(hi, max)];
}

/** The tick values of an axis: named explicitly, on local time, or 1-2-5.

    With a calendar: candidates in WALL CLOCK TIME on local boundaries, throw
    away those in removed intervals, map the rest. Ticks generated in working
    time land in the middle of a working interval at 14.5 - an axis nobody can use. */
function tickValuesFor(
  axis: AxisInput,
  domain: readonly [number, number],
  tickCount: number,
): number[] {
  const calendar = calendarOf(axis);
  if (axis.tickValues !== undefined) {
    // Named on the clock, like the data; one in removed time has no place.
    const values =
      calendar !== undefined ? axis.tickValues.map((v) => toWorkingTime(v, calendar)) : axis.tickValues;
    return values.filter((v) => v >= domain[0] && v <= domain[1]);
  }
  if (calendar !== undefined) {
    const built = calendarFrom(calendar);
    const inside = (v: number) => toWallClock(Math.min(Math.max(v, 0), built.total), built);
    const values: number[] = [];
    for (const wall of timeTicks(inside(domain[0]), inside(domain[1]), stepOf(axis, domain, tickCount), axis.timeZone)) {
      const v = toWorkingTime(wall, built);
      // Removed time, or the seam an earlier candidate already stands on: two
      // labels on one pixel are one too many.
      if (Number.isNaN(v) || v === values[values.length - 1]) continue;
      if (v >= domain[0] && v <= domain[1]) values.push(v);
    }
    return values;
  }
  if (axis.time === true) return readable(domain) ? timeTicks(domain[0], domain[1], stepOf(axis, domain, tickCount), axis.timeZone) : [];
  return ticksFor(domain[0], domain[1], tickCount, headroomStep(axis, domain, tickCount));
}

/** The step the data gave, where the domain was widened by one step above
    it (ticks of the longer span would otherwise be coarser). */
function headroomStep(axis: AxisInput, domain: readonly [number, number], tickCount: number): number | undefined {
  if (axis.headroom !== true || axis.extent[1] <= 0) return undefined;
  const step = tickStep(axis.extent[1] - axis.extent[0], tickCount);
  return Math.abs(domain[1] - step - axis.extent[1]) < step * 1e-9 ? step : undefined;
}

function formatterFor(axis: AxisInput, domain: readonly [number, number], tickCount: number, locale: string) {
  const own = axis.tickFormat;
  const calendar = calendarOf(axis);
  if (calendar !== undefined || (axis.time === true && own === undefined)) {
    // A working time axis carries working time but labels the clock. The
    // caller's formatter therefore gets the point in time it expects - and the
    // same route labels the tooltip later.
    const clock = calendar === undefined ? (v: number) => v : (v: number) => toWallClock(v, calendar);
    if (own !== undefined) return ((f) => (v: number) => f(clock(v)))(tickFn(own, locale, 1));
    // An instant says its year where the view and the data do not lie within
    // one. The domain's end is exclusive: rounded, it is often New Year's midnight.
    const year = spansYears(clock(Math.min(domain[0], axis.extent[0])), clock(Math.max(domain[1] - 1, axis.extent[1])), axis.timeZone);
    return (v: number, seconds?: boolean | "ms", withYear?: boolean) =>
      axis.dateOnly === true && !seconds && isMidnight(v, axis.timeZone)
        ? dateText(v, locale, axis.timeZone)
        : timeText(clock(v), seconds, locale, axis.timeZone, year || withYear);
  }
  const step = headroomStep(axis, domain, tickCount) ?? tickStep(Math.abs(domain[1] - domain[0]), tickCount);
  if (own !== undefined) return tickFn(own, locale, step);
  return (v: number) => formatTick(v, step, locale);
}

/** The labels of the ticks. A time axis without a format of its own labels by
    level, and a tick's label depends on the one before it - the date stands on
    the first tick of a new day - so the labels come as a list. */
function labelsFor(
  axis: AxisInput,
  domain: readonly [number, number],
  tickCount: number,
  values: readonly number[],
  format: (v: number) => string,
  locale: string,
): string[] {
  const calendar = calendarOf(axis);
  if (axis.tickFormat !== undefined || (axis.time !== true && calendar === undefined)) return values.map(format);
  const wall = calendar === undefined ? values : values.map((v) => toWallClock(v, calendar));
  return timeLabels(wall, stepOf(axis, domain, tickCount), locale, axis.timeZone);
}

/** Does a limit's label reach over a tick's, along x? */
export const coversTick = (
  limit: { labelLeft: number; width: number },
  tick: Pick<TickLayout, "labelLeft" | "labelWidth">,
): boolean => limit.labelLeft < tick.labelLeft + tick.labelWidth && tick.labelLeft < limit.labelLeft + limit.width;

/** A label's left edge, moved inside a container of `width`. */
export function insideContainer(left: number, labelWidth: number, width: number): number {
  return Math.min(Math.max(left, 0), Math.max(0, width - labelWidth));
}

/** A label broken at the space that leaves its longer line shortest; one
    word stays as it is. */
export function twoLines(label: string, width: (text: string) => number): string {
  const words = label.split(" ");
  let best = label;
  let widest = Number.POSITIVE_INFINITY;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const w = Math.max(width(a), width(b));
    if (w < widest) {
      widest = w;
      best = `${a}\n${b}`;
    }
  }
  return best;
}

/** The least a cut name along x keeps before its ellipsis: fewer characters
    name nothing, and fewer labels say more. */
const CUT_KEEPS = 4;

/** Each line of a label cut to `max` px, ending in an ellipsis where it was cut; a line keeps `keeps`
    characters at least, and one that is a number or a time stays whole. */
export function shortened(label: string, max: number, width: (text: string) => number, keeps = 1): string {
  return label
    .split("\n")
    .map((line) => {
      let n = line.length;
      if (width(line) <= max || n <= keeps || /^[\d\s.,:/+\-−–%]*$/.test(line)) return line;
      while (n > keeps && width(`${line.slice(0, n)}…`) > max) n--;
      return `${line.slice(0, n)}…`;
    })
    .join("\n");
}

/** The most of the chart's width a y band may take for its limit labels;
    beyond it they stand inside the plot. */
export const LIMIT_SHARE = 0.2;

/** The most of the chart's width the names of rows along y may take; a longer
    one ends in an ellipsis. */
export const NAME_SHARE = 0.4;

/** The side an axis stands on: "y" upright, at the left or the right of the
    plot, "x" above or below it. Its `orientation` is its role (roles.ts). */
export const sideOf = (axis: Pick<AxisLayout, "position">): AxisOrientation =>
  axis.position === "left" || axis.position === "right" ? "y" : "x";

/** Room between two x labels; closer, and two read as one word. */
export const LABEL_GAP = 8;

/** Do the labels, in ascending order, stand clear of each other? */
export function apart(ticks: readonly Pick<TickLayout, "labelLeft" | "labelWidth">[]): boolean {
  for (let i = 1; i < ticks.length; i++) {
    const before = ticks[i - 1] as TickLayout;
    if (before.labelLeft + before.labelWidth + LABEL_GAP > (ticks[i] as TickLayout).labelLeft) return false;
  }
  return true;
}

/** Centres at least `size` apart, each as near its wish as the others allow:
    crowded ones form a run, centred on where its members want to stand. The
    labels of two limits a few pixels apart - a band and the line at its edge -
    would otherwise cover each other. Order is kept. */
export function spread(wanted: readonly number[], size: number): number[] {
  const order = wanted.map((_, i) => i).sort((a, b) => (wanted[a] as number) - (wanted[b] as number));
  const runs: { members: number[]; start: number }[] = [];
  for (const i of order) {
    runs.push({ members: [i], start: wanted[i] as number });
    // Merge while the newest run reaches into the one before it.
    for (;;) {
      const last = runs[runs.length - 1] as (typeof runs)[number];
      const before = runs[runs.length - 2];
      if (before === undefined || before.start + before.members.length * size <= last.start) break;
      runs.pop();
      before.members.push(...last.members);
      const mean = before.members.reduce((sum, m) => sum + (wanted[m] as number), 0) / before.members.length;
      before.start = mean - ((before.members.length - 1) * size) / 2;
    }
  }
  const out = wanted.slice();
  for (const run of runs) run.members.forEach((m, k) => (out[m] = run.start + k * size));
  return out;
}

/** Left edges moved so that labels of the given widths along one line do not
    overlap, inside a container of `width`; one that stands clear stays. */
export function clearAlong(labels: readonly { labelLeft: number; width: number }[], width: number): number[] {
  const order = labels.map((_, i) => i).sort((a, b) => (labels[a] as { labelLeft: number }).labelLeft - (labels[b] as { labelLeft: number }).labelLeft);
  const out = labels.map((l) => l.labelLeft);
  let end = 0;
  for (const i of order) {
    out[i] = Math.max(out[i] as number, end);
    end = (out[i] as number) + (labels[i] as { width: number }).width;
  }
  // What was pushed past the edge moves back, and takes its neighbours along.
  let start = width;
  for (const i of order.reverse()) {
    out[i] = Math.max(0, Math.min(out[i] as number, start - (labels[i] as { width: number }).width));
    start = out[i] as number;
  }
  return out;
}

/** Complete layout calculation; derivable and testable purely from the inputs. */
export function computeLayout(input: LayoutInput): LayoutResult {
  // Named x ticks that only fit on two lines need a band two lines high, and
  // whether they fit is known only once the plot width is. So a first pass,
  // on a copy of the hysteresis, finds them, and a second grants the line.
  const probe = new Map(input.hysteresis);
  const first = layoutPass(input, probe, null);
  if (first.wrapped.size === 0) {
    for (const [key, size] of probe) input.hysteresis.set(key, size);
    return first.layout;
  }
  return layoutPass(input, input.hysteresis, first.wrapped).layout;
}

/** Sum of the band sizes of one side, with the gap between neighbours. */
function sumBands(list: readonly AxisInput[], sizes: Map<string, number>): number {
  let s = 0;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a === undefined) continue;
    s += sizes.get(a.key) ?? 0;
    if (i > 0) s += BAND_GAP;
  }
  return s;
}

/** An axis title: its height, and the band it takes (height and gap; 0 without a title). */
interface TitleSize {
  size: number;
  band: number;
}

function titleOf(axis: AxisInput, measure: LayoutInput["measure"]): TitleSize {
  if (axis.label === undefined || axis.label === "") return { size: 0, band: 0 };
  const size = Math.ceil(measure(axis.label, CLASS_TITLE).height);
  return { size, band: size + TITLE_GAP };
}

/** The plot's edges; the bands stack outwards from them. */
interface PlotBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

function bandRect(axis: AxisInput, p: PlotBox, offset: number, size: number): Rect {
  switch (axis.position) {
    case "left":
      return { x: p.left - offset - size, y: p.top, width: size, height: p.height };
    case "right":
      return { x: p.right + offset, y: p.top, width: size, height: p.height };
    case "top":
      return { x: p.left, y: p.top - offset - size, width: p.width, height: size };
    default:
      return { x: p.left, y: p.bottom + offset, width: p.width, height: size };
  }
}

interface Interim {
  axis: AxisInput;
  domain: readonly [number, number];
  values: number[];
  labels: string[];
  widths: number[];
  format: (v: number) => string;
  limitsInside: boolean;
}

/** Which ticks stay along y, so that their labels stand a line of text apart:
    every k-th where rows are lower than a line. A tick without a label, as a
    minor one, takes no room and stays. */
function aLineApart(
  values: readonly number[],
  labels: readonly string[],
  domain: readonly [number, number],
  plotHeight: number,
  measure: LayoutInput["measure"],
  fromTop: boolean,
): number[] {
  const lineHeight = Math.ceil(measure("0", CLASS_TICK).height) || 14;
  const every = values.map((_, i) => i);
  const perUnit = Math.abs(plotHeight / (domain[1] - domain[0]));
  // Not yet measured, or no height: nothing to judge by.
  if (!(perUnit > 0)) return every;
  // Rows are counted from the top one, so that the first name stays.
  const walk = fromTop ? [...every].sort((a, b) => (values[b] as number) - (values[a] as number)) : every;
  let last: number | undefined;
  const kept = walk.filter((i) => {
    const v = values[i] as number;
    if (labels[i] === "") return true;
    if (last !== undefined && Math.abs(v - last) * perUnit < lineHeight - 0.5) return false;
    last = v;
    return true;
  });
  return kept.sort((a, b) => a - b);
}

/** The names of rows along y: unrotated, cut at their share of the width, and
    every k-th where a row is lower than a line. */
function nameInterim(
  { width, measure }: LayoutInput,
  axis: AxisInput,
  locale: string,
  plotHeight: number,
  tickCount: number,
): Interim {
  const domain = domainOf(axis, tickCount);
  const all = tickValuesFor(axis, domain, tickCount);
  const rowPx = all.length > 1 ? (((all[1] as number) - (all[0] as number)) * plotHeight) / (domain[1] - domain[0]) : plotHeight;
  const lineHeight = Math.ceil(measure("0", CLASS_TICK).height) || 14;
  const keep = rowPx > 0 ? Math.max(1, Math.ceil(lineHeight / rowPx)) : 1;
  const values = all.filter((_, i) => i % keep === 0);
  const format = formatterFor(axis, domain, tickCount, locale);
  const widthOf = (t: string): number => measure(t, CLASS_TICK).width;
  const labels = labelsFor(axis, domain, tickCount, values, format, locale).map((l) => shortened(l, width * NAME_SHARE, widthOf));
  // A limit on this axis labels inside the plot: the band is the names'.
  return { axis, domain, values, labels, widths: labels.map(widthOf), format, limitsInside: true };
}

/** Step 3: the y ticks, their labels and band widths, out of the plot height. */
function yInterims(
  input: LayoutInput,
  locale: string,
  plotHeight: number,
  titles: Map<string, TitleSize>,
  hysteresis: Map<string, number>,
): { interim: Map<string, Interim>; widths: Map<string, number> } {
  const { width, axes, measure } = input;
  const yInterim = new Map<string, Interim>();
  const yWidth = new Map<string, number>();
  const left = axes.filter((a) => a.position === "left");
  const right = axes.filter((a) => a.position === "right");

  // The first y axis in registration order goes first: an aligned axis takes
  // its grid.
  const firstY = axes.find((a) => a.orientation === "y");
  for (const axis of [...left, ...right].sort((a, b) => (a === firstY ? -1 : b === firstY ? 1 : 0))) {
    const tickCount = axis.tickCount ?? Math.max(2, Math.round(plotHeight / 50));
    const title = titles.get(axis.key)?.band ?? 0;
    // An x axis stands upright where the rows are read along y: it names them.
    if (axis.orientation === "x") {
      const z = nameInterim(input, axis, locale, plotHeight, tickCount);
      yInterim.set(axis.key, z);
      yWidth.set(axis.key, stabilize(axis.key, TICK_LEN + TICK_GAP + Math.max(0, ...z.widths) + title, hysteresis));
      continue;
    }
    const grid = firstY === undefined ? undefined : yInterim.get(firstY.key);
    // A fixed domain is widened from itself, any other from the extent.
    const [min, max] = Array.isArray(axis.domainMode) ? domainOf(axis, tickCount) : axis.extent;
    const aligned =
      axis.alignTicks === true && axis !== firstY && grid !== undefined
        ? alignedTicks(min, max, grid.domain, grid.values)
        : null;
    const domain = aligned?.domain ?? domainOf(axis, tickCount);
    const all = aligned?.ticks ?? tickValuesFor(axis, domain, tickCount);
    const format =
      aligned === null ? formatterFor(axis, domain, tickCount, locale) : (tickFn(axis.tickFormat ?? { useGrouping: true }, locale, aligned.step));
    const widthOf = (t: string): number => measure(t, CLASS_TICK).width;
    const everyLabel = labelsFor(axis, domain, tickCount, all, format, locale);
    // Names take their share of the width at most, as rows along y do.
    const names = axis.tickValues !== undefined && !axis.numeric;
    const kept = aLineApart(all, everyLabel, domain, plotHeight, measure, names);
    const values = kept.map((i) => all[i] as number);
    const written = kept.map((i) => everyLabel[i] as string);
    const labels = names ? written.map((l) => shortened(l, width * NAME_SHARE, widthOf)) : written;
    const widths = labels.map(widthOf);
    let maxWidth = 0;
    for (const b of widths) if (b > maxWidth) maxWidth = b;
    // A limit label carries 2px padding on either side (its background covers a tick).
    let limitWidth = 0;
    for (const l of axis.limitLabels ?? []) limitWidth = Math.max(limitWidth, measure(l, CLASS_TICK).width + 4);
    // "Objective 300 ms" beside the ticks took a third of a phone's chart and
    // left the course a strip; inside the plot it costs no width.
    const limitsInside = limitWidth > maxWidth && TICK_LEN + TICK_GAP + limitWidth + title > width * LIMIT_SHARE;
    if (!limitsInside) maxWidth = Math.max(maxWidth, limitWidth);
    yInterim.set(axis.key, { axis, domain, values, labels, widths, format, limitsInside });
    yWidth.set(axis.key, stabilize(axis.key, TICK_LEN + TICK_GAP + maxWidth + title, hysteresis));
  }
  return { interim: yInterim, widths: yWidth };
}

function buildY(
  list: readonly AxisInput[],
  plot: PlotBox,
  interim: Map<string, Interim>,
  widths: Map<string, number>,
  titles: Map<string, TitleSize>,
  result: AxisLayout[],
): void {
  let offset = 0;
  list.forEach((axis, stack) => {
    const size = widths.get(axis.key) ?? 0;
    const z = interim.get(axis.key);
    const band = bandRect(axis, plot, offset, size);
    offset += size + BAND_GAP;
    const domain = z?.domain ?? ([0, 1] as const);
    const format = z?.format ?? ((v: number) => String(v));
    // The y range is inverted: the domain minimum lies at the bottom. Rows
    // along y read downwards, the first at the top.
    const ends = [plot.top, plot.top + plot.height] as const;
    const scale = new LinearScale(domain, axis.orientation === "x" ? ends : [ends[1], ends[0]]);
    const ticks: TickLayout[] = (z?.values ?? []).map((value, i) => ({
      value,
      label: z?.labels[i] ?? "",
      px: scale.toPx(value),
      labelLeft: 0,
      labelWidth: z?.widths[i] ?? 0,
    }));
    result.push({
      key: axis.key,
      id: axis.id,
      orientation: axis.orientation,
      position: axis.position,
      label: axis.label,
      ...(axis.tickValues !== undefined && !axis.numeric && { names: true }),
      grid: axis.grid,
      band,
      size,
      stack,
      domain,
      scale,
      ticks,
      format,
      titleSize: titles.get(axis.key)?.size ?? 0,
      breaks: [],
      limitsInside: z?.limitsInside ?? false,
    });
  });
}

interface XContext {
  width: number;
  locale: string;
  measure: LayoutInput["measure"];
}

interface PlacedTicks {
  format: (v: number) => string;
  ticks: TickLayout[];
  total: number;
}

/** Every `keep`-th tick at `tickCount`, measured and placed; `wrap` breaks
    each label onto two lines. */
function placeXTicks(
  axis: AxisInput,
  domain: readonly [number, number],
  scale: LinearScale,
  cx: XContext,
  tickCount: number,
  keep: number,
  wrap = false,
  cut = false,
): PlacedTicks {
  const { width, locale, measure } = cx;
  const all = tickValuesFor(axis, domain, tickCount);
  const values = all.filter((_, i) => i % keep === 0);
  const format = formatterFor(axis, domain, tickCount, locale);
  // Labelled after thinning: a time label's date moves to the first tick
  // that is kept.
  const plain = labelsFor(axis, domain, tickCount, values, format, locale);
  const widthOf = (t: string): number => measure(t, CLASS_TICK).width;
  const broken = wrap ? plain.map((l) => twoLines(l, widthOf)) : plain;
  // Cut to the room between two neighbours.
  let room = Number.POSITIVE_INFINITY;
  for (let i = 1; i < values.length; i++) room = Math.min(room, scale.toPx(values[i] as number) - scale.toPx(values[i - 1] as number));
  const labels = cut && room - LABEL_GAP > widthOf("…") ? broken.map((l) => shortened(l, room - LABEL_GAP, widthOf, CUT_KEEPS)) : broken;
  const ticks: TickLayout[] = values.map((value, i) => {
    const label = labels[i] ?? "";
    const labelWidth = measure(label, CLASS_TICK).width;
    const px = scale.toPx(value);
    // Collision with the edge: the first and last label stay inside
    // the container.
    const labelLeft = insideContainer(px - labelWidth / 2, labelWidth, width);
    return { value, label, px, labelLeft, labelWidth };
  });
  return { format, ticks, total: all.length };
}

/** The ticks of one x axis that stand apart. `wrapped` is true when the
    named ticks needed their two lines. */
function xTickLadder(
  axis: AxisInput,
  domain: readonly [number, number],
  scale: LinearScale,
  cx: XContext,
  startCount: number,
  tall: ReadonlySet<string> | null,
): { placed: PlacedTicks; wrapped: boolean } {
  const place = (tickCount: number, keep: number, wrap = false, cut = false) =>
    placeXTicks(axis, domain, scale, cx, tickCount, keep, wrap, cut);
  let count = startCount;
  // Collision between the labels, measured and not guessed from a width
  // per tick. Generated ticks first ask for fewer, so their step stays
  // 1-2-5 or a calendar unit, as long as two remain; then - and named ticks,
  // the categories, at once - every k-th is kept.
  let placed = place(count, 1);
  if (axis.tickValues === undefined) {
    // One label cannot place a point: a week asked for three ticks gets a
    // week's step and one tick. Ask for more until there are two; should
    // they collide, keeping every other one below still leaves two.
    for (const most = count + 8; placed.total < 2 && count < most; ) placed = place(++count, 1);
    while (!apart(placed.ticks) && count > 1) {
      const next = place(count - 1, 1);
      if (next.total < 2) break;
      count--;
      placed = next;
    }
    // Below four ticks the steps jump far - six hours after three, a week
    // after two days -, and ten hours on a phone got two labels. A narrow
    // axis takes a denser step while its labels still stand apart.
    if (axis.tickCount === undefined) {
      for (let more = count + 1; placed.total < 4 && more <= count + 3; more++) {
        const next = place(more, 1);
        if (next.total <= placed.total) continue;
        if (!apart(next.ticks)) break;
        placed = next;
      }
    }
    for (let keep = 2; !apart(placed.ticks) && placed.ticks.length > 1; keep++) placed = place(count, keep);
    return { placed, wrapped: false };
  }
  // Named ticks are categories, and their names are the content: two
  // lines, then two lines cut short with an ellipsis, before any is left
  // out, and at every thinning again. The full names stay in the tooltip
  // and the data table. Numbers and times are never cut.
  const wrap = tall === null || tall.has(axis.key);
  const modes: [boolean, boolean][] = wrap ? [[false, false], [true, false]] : [[false, false]];
  if (wrap && !axis.numeric) modes.push([true, true]);
  for (let keep = 1; ; keep++) {
    for (const [lines, cut] of modes) {
      placed = place(count, keep, lines, cut);
      if (apart(placed.ticks) || placed.ticks.length <= 1) return { placed, wrapped: lines };
    }
  }
}

/** Step 4: x ticks out of the now known plot width. */
function buildX(
  list: readonly AxisInput[],
  plot: PlotBox,
  cx: XContext,
  heights: Map<string, number>,
  titles: Map<string, TitleSize>,
  tall: ReadonlySet<string> | null,
  wrapped: Set<string>,
  lineHeight: number,
  result: AxisLayout[],
): void {
  let offset = 0;
  list.forEach((axis, stack) => {
    const size = heights.get(axis.key) ?? 0;
    const band = bandRect(axis, plot, offset, size);
    offset += size + BAND_GAP;
    const count = axis.tickCount ?? Math.max(2, Math.round(plot.width / 80));
    // The domain comes from the count asked for; fewer labels below do not
    // widen it to a coarser step.
    const domain = domainOf(axis, count);
    const own = axis.ownDomainMode;
    const ownDomain = own === undefined ? undefined : domainOf({ ...axis, domainMode: own }, count);
    const scale = new LinearScale(domain, [plot.left, plot.left + plot.width]);
    const ladder = xTickLadder(axis, domain, scale, cx, count, tall);
    if (ladder.wrapped) wrapped.add(axis.key);
    const { format, ticks } = ladder.placed;
    result.push({
      key: axis.key,
      id: axis.id,
      orientation: axis.orientation,
      position: axis.position,
      label: axis.label,
      grid: axis.grid,
      band,
      size,
      stack,
      domain,
      ...(ownDomain !== undefined && { ownDomain }),
      scale,
      ticks,
      format,
      titleSize: titles.get(axis.key)?.size ?? 0,
      breaks:
        axis.calendar === undefined || axis.calendar.length === 0
          ? []
          : calendarBreaks(axis.calendar, domain[0], domain[1]).map((v) => scale.toPx(v)),
      limitsInside: false,
      ...(axis.limitRow && { limitRowAt: TICK_LEN + TICK_GAP + (tall?.has(axis.key) ? 2 : 1) * lineHeight }),
    });
  });
}

/** One pass. `tall` null: every named x axis may wrap, as the probe;
    otherwise only those it names, which have the band for it. */
function layoutPass(
  input: LayoutInput,
  hysteresis: Map<string, number>,
  tall: ReadonlySet<string> | null,
): { layout: LayoutResult; wrapped: Set<string> } {
  const { width, height, padding, axes, measure } = input;
  const locale = input.locale ?? "en-GB";
  const wrapped = new Set<string>();

  const left = axes.filter((a) => a.position === "left");
  const right = axes.filter((a) => a.position === "right");
  const top = axes.filter((a) => a.position === "top");
  const bottom = axes.filter((a) => a.position === "bottom");

  const lineHeight = Math.ceil(measure("0", CLASS_TICK).height) || 14;
  const titles = new Map(axes.map((a) => [a.key, titleOf(a, measure)]));

  /* --- Step 2: x band heights (independent of the ticks) --- */
  const xHeight = new Map<string, number>();
  for (const axis of [...top, ...bottom]) {
    const lines = (tall?.has(axis.key) === true ? 2 : 1) + (axis.limitRow ? 1 : 0);
    const title = titles.get(axis.key)?.band ?? 0;
    xHeight.set(axis.key, stabilize(axis.key, TICK_LEN + TICK_GAP + lines * lineHeight + title, hysteresis));
  }

  const plotTop = padding.top + sumBands(top, xHeight);
  const plotBottom = height - padding.bottom - sumBands(bottom, xHeight);
  const plotHeight = Math.max(0, plotBottom - plotTop);

  const y = yInterims(input, locale, plotHeight, titles, hysteresis);

  const plotLeft = padding.left + sumBands(left, y.widths);
  const plotRight = width - padding.right - sumBands(right, y.widths);
  const plotWidth = Math.max(0, plotRight - plotLeft);

  const plot: Rect = { x: plotLeft, y: plotTop, width: plotWidth, height: plotHeight };
  const box: PlotBox = {
    left: plotLeft,
    right: plotRight,
    top: plotTop,
    bottom: plotBottom,
    width: plotWidth,
    height: plotHeight,
  };

  const result: AxisLayout[] = [];
  buildY(left, box, y.interim, y.widths, titles, result);
  buildY(right, box, y.interim, y.widths, titles, result);
  const cx: XContext = { width, locale, measure };
  buildX(top, box, cx, xHeight, titles, tall, wrapped, lineHeight, result);
  buildX(bottom, box, cx, xHeight, titles, tall, wrapped, lineHeight, result);

  return { layout: { width, height, plot, axes: result }, wrapped };
}
