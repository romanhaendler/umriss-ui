/* <StateBand> - the fifth series kind (ADR-0007).

   The `state` yields a NUMBER: the index of the state in the state list. That
   keeps the materialised series at the same three channels as every other kind,
   the drawing loop monomorphic and the affine scale contract untouched. A caller
   whose data carries strings maps them in a `state` function - one line, once per point
   during materialisation.

   The lane stands in domain units of the y axis, not in pixels and not in
   fractions of the plot height. Four resources are one axis with a domain of four
   units and four series of one each - labelled through the tickFormat the axis
   has anyway. No new lane concept, no new layout, no pixel arithmetic on the
   caller's side. */

import { useMemo } from "react";
import { useSeries } from "./context";
import { readerOf } from "./value";
import { warnDeprecated } from "./dev";
import type { ValueFunction, Value, StateEntry, StateSeriesConfig } from "./types";

/** The props of `StateBand`. Its lane is named, or given by its two edges -
    one way or the other (`OneLane`). */
export interface StateBandProps<T> {
  /** Index of the state in `states` - a number field of the row or a
      function of it; null/undefined/NaN/±Infinity is a gap -
      and a gap stays a hole, it gets no colour for "unknown". A colour would
      be a claim about the interval. */
  state?: Value<T>;
  /** The closed set of states, in the order of their codes. */
  states: readonly StateEntry[];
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
  /** The lane by its name: a category of the y axis, whose place the band
      takes, as wide as a bar is. The y axis then lists a lane per name, the
      first at the top, in the bands' order or its own `categories`
      (ADR-0052). Not together with `laneFrom` or `laneTo`. */
  lane?: string;
  /** Lower edge of the lane in domain units of a numeric y axis.
      @default the beginning of the axis' domain */
  laneFrom?: number;
  /** Upper edge of the lane in domain units of a numeric y axis.
      @default the end of the axis' domain */
  laneTo?: number;
  /** The old name of `state`.
      @deprecated since 0.58 - use `state`. */
  value?: Value<T>;
}

/** A lane is named or given by its edges: the compiler refuses both at once.
    Beside the props and not in them, so that `StateBandProps` stays an
    interface another can extend. */
export type OneLane = { lane: string; laneFrom?: undefined; laneTo?: undefined } | { lane?: undefined };

/** A band of states: each point's state holds from its x until the next
    point's. The last one holds until the latest reading of the chart - the
    last x of any visible series on the same x axis - and where the band itself
    reports last, one median step of its own x values past its last point;
    never beyond the x domain. A state is claimed for as long as it was
    reported, not until the axis' rounded end. Where several states share a
    device pixel, it shows one: the gravest - a state coloured in the alarm or
    warning token - and among equals the one with the longest time. */
export function StateBand<T>(props: StateBandProps<T> & OneLane): null {
  const {
    states,
    xAxisId = "x",
    yAxisId = "y",
    data,
    name,
    lane,
    laneFrom,
    laneTo,
  } = props;
  if (props.value !== undefined) warnDeprecated("value on StateBand", "state");
  const accessor = readerOf<ValueFunction<T>>(props.state ?? props.value);

  const config = useMemo<StateSeriesConfig>(
    () =>
      ({
        kind: "state",
        accessor,
        states,
        xAxisId,
        yAxisId,
        data,
        name,
        lane,
        laneFrom,
        laneTo,
      }) as StateSeriesConfig,
    [accessor, states, xAxisId, yAxisId, data, name, lane, laneFrom, laneTo],
  );

  useSeries("StateBand", config);
  return null;
}
