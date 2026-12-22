/* <Bar> - series configuration.
   Renders nothing itself: children are configuration collectors, the drawing
   happens exclusively in the scene.

   Bars sit on the numeric x axis (ADR-0002) - a category's place is a number
   there too (ADR-0052): barWidth is a fraction of the step, not a width in
   pixels. Several bar series on the same x axis share this
   fraction and stand side by side. The foot lies at 0, or at the `baseline`;
   either enters the extent of the y axis, and zero only without a baseline. */

import { useMemo } from "react";
import { useSeries } from "./context";
import { readerOf } from "./value";
import { verdictOf } from "./dev";
import type { ValueFunction, Value, BarSeriesConfig } from "./types";
import type { ValueFormat } from "./format";

/** The props of `Bar`. */
export interface BarProps<T> {
  /** How far the bar reaches along the axis that measures - a number field of the row or a function of it;
      null/undefined/NaN/±Infinity means a gap. */
  value: Value<T>;
  /** Lower edge - a number field of the row or a function of it: the bar
      floats from here to `value`, either way up. A gap in either edge leaves
      the bar out. In a `stack` the stack below is the lower edge, and this is
      not read.
      @default a fixed baseline at 0 */
  baseline?: Value<T>;
  /** Binding to an x axis. */
  xAxisId?: string;
  /** Binding to a y axis. */
  yAxisId?: string;
  /** Series-own data; overrides the container data. */
  data?: readonly T[];
  /** The name in legend and tooltip. Without one a warning stands in DEV - an
      unnamed series is a colour nobody can look up.
      @default "Series n", after its place in the chart */
  name?: string;
  /** The value as the tooltip writes it, as a function or `NumberOptions`.
      @default the `tickFormat` of the axis that measures, else the built-in number format */
  format?: ValueFormat;
  /** Any CSS colour value, or a function of the row for a colour per bar:
      `undefined` falls back to the series' own colour. The legend keeps one
      entry in that colour, so say beside the chart what the others mean. A
      function is compared by its source text, as `ValueFunction` is.
      @default the palette's `--uc-series-N` */
  color?: string | ((row: T, index: number) => string | undefined);
  /** A role instead of a colour value; the theme resolves it. `color` beats
      it. As a function of the row each bar has its own, `undefined` falls
      back to the series' colour, and the tooltip, the readout and the data
      table say the verdict in words. The legend keeps one entry, so say beside
      the chart what the colours mean. A function is compared by its source
      text, as `ValueFunction` is. */
  verdict?: "ok" | "warning" | "alarm" | ((row: T, index: number) => "ok" | "warning" | "alarm" | undefined);
  /** The stack this series stands in: every Bar and Area with the same id on
      the same x and y axis stands on the ones registered before it. A gap
      stacks as zero; negative values stack downward from zero. The tooltip
      names each series' own value and the stack's total. */
  stack?: string;
  /** On any member of a stack, every x of the stack sums to 100 %: each value
      becomes its share, and the axis that measures reads in percent unless it has a
      `tickFormat`. The total stays the readings' own sum, written in the
      series' `format`. */
  normalize?: boolean;
  /** Width as a fraction of the step; the rest is the gap between neighbours.
      Several bar series share this fraction.
      @default 0.8 */
  barWidth?: number;
  /** The old name of `verdict`.
      @deprecated since 0.58 - use `verdict`. */
  tone?: "ok" | "warning" | "alarm";
}

/** A series drawn as bars from 0, or from its `baseline`, to its values, one at each x: a category
    the x axis reads from the row, a number or an instant. Several bar series
    on one x axis stand side by side, or on each other with `stack`. Where the
    y axis says `value`, the rows stand along y, the first at the top, and the
    bars grow along x. Renders
    nothing itself: it registers with the surrounding `Chart`.

    On a time axis the ticks are never closer than the bars' step, and stand
    on the unit's local boundaries: a period's bar at the period's first
    instant (a month's at the 1st) gets its tick at its centre. `ticks` names
    others. */
export function Bar<T>(props: BarProps<T>): null {
  const {
    baseline,
    xAxisId = "x",
    yAxisId = "y",
    data,
    name,
    format,
    stack,
    normalize,
    barWidth = 0.8,
  } = props;
  const verdict = verdictOf(props.verdict, props.tone, "Bar");
  const color = typeof props.color === "string" ? props.color : undefined;
  const colorOfRow = typeof props.color === "function" ? props.color : undefined;
  const fixedVerdict = typeof verdict === "string" ? verdict : undefined;
  const verdictOfRow = typeof verdict === "function" ? verdict : undefined;
  const accessor = readerOf<ValueFunction<T>>(props.value);

  const config = useMemo<BarSeriesConfig>(
    () =>
      ({
        kind: "bar",
        accessor,
        baseline: readerOf<ValueFunction<T>>(baseline),
        xAxisId,
        yAxisId,
        data,
        name,
        format,
        color,
        tone: fixedVerdict,
        colorOfRow,
        verdictOfRow,
        stack,
        normalize,
        barWidth,
      }) as BarSeriesConfig,
    [accessor, baseline, xAxisId, yAxisId, data, name, format, color, fixedVerdict, colorOfRow, verdictOfRow, stack, normalize, barWidth],
  );

  useSeries("Bar", config);
  return null;
}
