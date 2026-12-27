/* The view of a chart (ADR-0047): the span each zoomable x axis shows and the
   hidden series - how the reader is looking, never the data.

   The scene holds it; `useChart` takes a start through `initialView`, reports
   what the reader did through `onViewChange` and goes to a whole view through
   `setView`. Pure, so that the rules can be
   tested without a canvas. */

/** The span each zoomable x axis shows, by axis `id`, in the axis' units. */
export type AxisSpans = Readonly<Record<string, readonly [number, number]>>;

/** How a reader is looking at a chart. Whatever is at its default is absent. */
export interface ChartView {
  /** The span each zoomable x axis shows, by axis `id` - a lone x axis is
      `"x"`. An axis absent here shows its own `domain`. An id that names no
      zoomable x axis falls out. */
  domains?: AxisSpans;
  /** The hidden series, by `name`; a series without one cannot be hidden. A
      name no series carries falls out. */
  hidden?: readonly string[];
}

/** The narrowest and the widest span zoom may reach, in the axis' units - the
    schedule's shape. */
export interface ZoomLimits {
  readonly min: number;
  readonly max: number;
}

/** What a view is compared by: its content, not its identity. Ids and names
    are sets, so their order does not count, and an empty part is no part. */
export const viewKey = (view: ChartView): string =>
  JSON.stringify([
    Object.entries(view.domains ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    [...(view.hidden ?? [])].sort(),
  ]);

/** The view without what does not occur here: the spans of axes that do not
    zoom, the hidden names no series carries. `null` while nothing of the kind
    is declared: then that part stays as it is - otherwise the first render
    would erase it. */
export function onlyKnown(
  view: ChartView,
  axes: ReadonlySet<string> | null,
  names: ReadonlySet<string> | null = null,
): ChartView {
  const domains = Object.entries(view.domains ?? {}).filter(([id]) => axes === null || axes.has(id));
  const hidden = (view.hidden ?? []).filter((name) => names === null || names.has(name));
  if (domains.length === Object.keys(view.domains ?? {}).length && hidden.length === (view.hidden ?? []).length) return view;
  return {
    ...(domains.length > 0 && { domains: Object.fromEntries(domains) }),
    ...(hidden.length > 0 && { hidden }),
  };
}

/** The hidden names after `names` are toggled: shown together where every
    one is hidden, hidden together otherwise. */
export function toggleHidden(hidden: readonly string[], names: readonly string[]): string[] {
  const show = names.every((name) => hidden.includes(name));
  return show ? hidden.filter((name) => !names.includes(name)) : [...new Set([...hidden, ...names])];
}

/** The hidden names that show only the series `names` among the chart's
    series - by name, `undefined` for one without. */
export function showOnly(names: readonly string[], series: readonly (string | undefined)[]): string[] {
  return [...new Set(series.filter((one): one is string => one !== undefined && !names.includes(one)))];
}

/** Whether `names` are the only series visible already - a legend gesture
    then shows all. A series without a name does not count: it cannot be
    hidden. */
export function onlyVisible(
  names: readonly string[],
  hidden: readonly string[],
  series: readonly (string | undefined)[],
): boolean {
  return series.every((one) => one === undefined || names.includes(one) !== hidden.includes(one));
}

/** Whether `hidden` hides every series - which nothing may do but a view
    handed in: where it would, all are shown instead. */
export function hidesAll(hidden: readonly string[], series: readonly (string | undefined)[]): boolean {
  return series.length > 0 && series.every((one) => one !== undefined && hidden.includes(one));
}

/** Zoom a span by `factor` (below 1 is closer) around a `share` of it, which
    keeps its value; the span stays within the limits. */
export function zoomSpan(
  domain: readonly [number, number],
  share: number,
  factor: number,
  limits: ZoomLimits,
): [number, number] {
  const span = domain[1] - domain[0];
  const next = Math.min(limits.max, Math.max(limits.min, span * factor));
  const from = domain[0] + share * span - share * next;
  return [from, from + next];
}

/** A span as wide as `whole` or wider is placed so that it holds all of it;
    a narrower one stays where it is. */
export function holding(span: readonly [number, number], whole: readonly [number, number]): [number, number] {
  const width = span[1] - span[0];
  if (width < (whole[1] - whole[0]) * (1 - 1e-9)) return [span[0], span[1]];
  const from = Math.min(whole[0], Math.max(whole[1] - width, span[0]));
  return [from, from + width];
}

/** The limits of an axis that names none: at most the data's extent - or the
    axis' own domain, where that is wider, as a "nice" one is: zooming out
    never narrows what the axis shows unzoomed -, at least three data steps,
    the smallest distance between two neighbouring points. Where no step can
    be measured - a lone point - there is nothing to zoom into. */
export function defaultLimits(
  extent: readonly [number, number],
  step: number,
  own: readonly [number, number] = extent,
): ZoomLimits {
  const max = Math.max(extent[1] - extent[0], own[1] - own[0]);
  return { min: step > 0 ? 3 * step : max, max };
}

/** Whether a span is the axis' own domain - then it is the default and no
    part of the view. Up to rounding: a zoom out to the widest span lands on
    it by arithmetic, not exactly. */
export function sameSpan(span: readonly [number, number], own: readonly [number, number]): boolean {
  const near = 1e-9 * Math.max(Math.abs(own[1] - own[0]), Number.MIN_VALUE);
  return Math.abs(span[0] - own[0]) <= near && Math.abs(span[1] - own[1]) <= near;
}
