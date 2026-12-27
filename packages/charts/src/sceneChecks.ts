/* Development-time checks: a registration or a materialised
   series that cannot be drawn as it was given is said once, in development,
   and costs nothing in production. Functions over the scene. */

import { DEV, invariant, warnOnce } from "./dev";
import { firstKind, isCategory, isPosition } from "./materialize";
import type { ChartScene } from "./scene";
import { widthOf } from "./sceneConfig";
import type { AxisOrientation, SeriesConfig } from "./types";
import { saysTime } from "./sceneMaterial";
import { fieldOf } from "./value";
import { asSeen, stands, turnSeries } from "./roles";







/** DEV: a value named as a field that no row has - a misspelt name reads every row as a gap and the chart
    shows nothing, without a word. Rows that are no objects are not asked. */
export function checkField(data: readonly unknown[], accessor: unknown, seriesName: string | undefined): void {
  const field = fieldOf(accessor);
  if (field === undefined || data.length === 0) return;
  if (data.some((row) => typeof row !== "object" || row === null || field in row)) return;
  warnOnce(
    `no-field-${seriesName ?? ""}-${field}`,
    `${seriesName === undefined ? "A series" : `Series "${seriesName}"`} reads the field "${field}", which no row has. ` +
      "Every value is a gap; check the name against the rows.",
  );
}

/** DEV: a series whose value reads text and never a number - every row is a gap and the chart shows
    nothing. For the kinds whose value is a number, on a y axis without categories. */
export function checkNumbers(
  data: readonly unknown[],
  accessor: (d: unknown, index: number) => unknown,
  seriesName: string | undefined,
): void {
  let text = false;
  for (let i = 0; i < data.length; i++) {
    const v = accessor(data[i], i);
    if (typeof v === "number") return;
    if (typeof v === "string") text = true;
  }
  if (!text) return;
  const field = fieldOf(accessor);
  warnOnce(
    `reads-text-${seriesName ?? ""}-${field ?? ""}`,
    `${seriesName === undefined ? "A series" : `Series "${seriesName}"`} reads text${field === undefined ? "" : ` from "${field}"`}. ` +
      "A series' value is a number; every row is a gap. Categories stand on the x axis (ADR-0052).",
  );
}

/** Called from the Chart after the child effects; DEV only. */
export function validate(s: ChartScene): void {
  if (!DEV) return;
  const seen = new Set<string>();
  for (const { config } of s.axesInOrder()) {
    const key = `${asSeen(s, config.orientation)}:${config.id}`;
    const name = asSeen(s, config.orientation) === "x" ? "XAxis" : "YAxis";
    invariant(
      !seen.has(key),
      `Two <${name}> with the same id "${config.id}". A second ${name} needs an own id (R-4.12).`,
    );
    seen.add(key);
  }
  const bound = new Set<string>();
  for (const entry of s.series.values()) {
    const config = turnSeries(s, entry.config);
    invariant(
      seen.has(`x:${config.xAxisId}`),
      `Series "${config.name ?? "?"}" refers to the unknown x axis "${config.xAxisId}" (R-4.12).`,
    );
    invariant(
      seen.has(`y:${config.yAxisId}`),
      `Series "${config.name ?? "?"}" refers to the unknown y axis "${config.yAxisId}" (R-4.12).`,
    );
    bound.add(`x:${config.xAxisId}`);
    bound.add(`y:${config.yAxisId}`);
  }
  for (const { config } of s.limits.values()) {
    invariant(
      seen.has(`${asSeen(s, config.orientation)}:${s.limitAxisId(config)}`),
      `A limit refers to the unknown ${asSeen(s, config.orientation)} axis "${s.limitAxisId(config)}" (R-4.12).`,
    );
  }
  for (const key of seen) {
    if (!bound.has(key) && s.series.size > 0) {
      warnOnce(
        `axis-without-series-${key}`,
        `Axis "${key}" has no bound series; it is drawn with the domain [0, 1] (R-4.13).`,
      );
    }
  }
  checkRoles(s);
  // Six hatches tell six states apart (marks.ts); a seventh is drawn as the first.
  const states = new Set([...s.series.values()].flatMap(({ config }) => (config.kind === "state" ? config.states.map((z) => z.label) : [])));
  if (states.size > 6) {
    warnOnce(
      "more-than-six-states",
      `${states.size} states on one chart: by hatch only six are told apart, as under forced colours and \`encoding="marks"\`.`,
    );
  }
  // A bar group calculates with one width fraction - that of the first member.
  // Boxes stand in the same group.
  const fractions = new Map<string, number>();
  for (const { config } of s.seriesInOrder()) {
    if (config.kind !== "bar" && config.kind !== "box") continue;
    const first = fractions.get(config.xAxisId);
    if (first === undefined) {
      fractions.set(config.xAxisId, widthOf(config));
    } else if (first !== widthOf(config)) {
      warnOnce(
        `bar-width-${config.xAxisId}`,
        `Bars and boxes on the ${asSeen(s, "x")} axis "${config.xAxisId}" give different barWidth or boxWidth. ` +
          `A group shares one width fraction; that of the first (${first}) applies (ADR-0002).`,
      );
    }
  }
  // A notch needs both bounds; one alone is not drawn.
  for (const { order, config } of s.series.values()) {
    if (config.kind !== "box" || (config.notchLower === undefined) === (config.notchUpper === undefined)) continue;
    const name = config.name ?? "?";
    warnOnce(
      `box-notch-${order}`,
      `BoxPlot "${name}" gives only one of notchLower and notchUpper. A notch needs both bounds; none is drawn.`,
    );
  }
  for (const { order, config } of s.series.values()) {
    if ((config.kind !== "bar" && config.kind !== "area") || config.baseline === undefined || config.stack === undefined) {
      continue;
    }
    const name = config.name ?? "?";
    warnOnce(
      `baseline-stack-${order}`,
      `${config.kind === "bar" ? "Bar" : "Area"} "${name}" gives baseline and stack. ` +
        "In a stack the stack below is the lower edge; baseline is not read.",
    );
  }
  let gridAxes = 0;
  for (const axis of s.axesInOrder()) if (axis.config.grid === true) gridAxes++;
  if (gridAxes > 1) {
    warnOnce(
      "multiple-grids",
      "More than one axis draws grid. Unaligned grids compete visually; " +
        "`alignTicks` puts a further y axis' ticks on the first one's grid instead (R-4.15).",
    );
  }
}

/** DEV: the axes say which way the rows are read (ADR-0085), and a turned
    chart draws bars alone. */
function checkRoles(s: ChartScene): void {
  const readers = s.axesInOrder().filter(({ config }) => config.accessor !== undefined);
  invariant(
    !s.turned || readers.every(({ config }) => config.readsRows === true),
    "`value` stands on an x axis and on a y axis of one chart. The rows are read along one of the two: " +
      "give `value` to the XAxis for upright bars, to the YAxis for bars that grow along x.",
  );
  if (readers.length === 0 && s.series.size > 0 && s.axes.size > 0) {
    warnOnce("no-axis-value", "No axis says `value`, so the rows have no place and nothing is drawn. Give it to the XAxis - or to the YAxis for bars that grow along x.");
  }
  if (readers.length > 0) {
    for (const { config } of s.series.values()) {
      const axis = stands(s, config) ? s.findAxisConfig("x", config.xAxisId) : null;
      if (axis === null || axis.accessor !== undefined) continue;
      warnOnce(
        `axis-no-value-${config.xAxisId}`,
        `Series "${config.name ?? "?"}" is bound to the ${asSeen(s, "x")} axis "${config.xAxisId}", which says no \`value\` ` +
          "where another axis does: its rows have no place there and it is not drawn.",
      );
    }
  }
  if (!s.turned) return;
  for (const { order, config } of s.series.values()) {
    if (stands(s, config) || config.kind === "bar") continue;
    const kind = { line: "Line", area: "Area", scatter: "Scatter", state: "StateBand", matrix: "Matrix", box: "BoxPlot" }[config.kind];
    warnOnce(
      `turned-kind-${order}`,
      `${kind} "${config.name ?? "?"}" stands on a chart whose y axis says \`value\`. Only Bar is drawn there; this series is not.`,
    );
  }
  if (s.axesInOrder().some(({ config }) => config.zoomable === true)) {
    warnOnce("turned-zoom", "`zoomable` does not apply where the y axis says `value`: the chart neither zooms nor pans.");
  }
  if (s.givenRange !== null) {
    warnOnce("turned-range", "`onRange` does not apply where the y axis says `value`: no range is marked or reported.");
  }
}

/** One axis has one kind (ADR-0052): DEV names the series that brings
    another - a category among numbers, a number or a `Date` among
    categories -, the one that brings a category its axis does not list,
    and the one that brings a category twice. */
export function checkValues(
  s: ChartScene,
  config: SeriesConfig,
  data: readonly unknown[],
  where: { orientation: AxisOrientation; id: string },
  accessor: (d: unknown, index: number) => unknown,
): void {
  const name = config.name ?? "?";
  const axis = `${asSeen(s, where.orientation)} axis "${where.id}"`;
  const key = `${where.orientation}-${where.id}-${name}`;
  const other = (what: string, reads: string): void =>
    warnOnce(
      `axis-kind-${key}`,
      `Series "${name}" brings ${what} to the ${axis}, which reads ${reads}. ` +
        "One axis has one kind: it is no place there and is not drawn (ADR-0052).",
    );
  const categories = s.categoriesAt(where.orientation, where.id);
  if (categories === undefined) {
    const inTime = where.orientation === "x" && s.dated.has(where.id);
    const xAxis = where.orientation === "x" ? s.findAxisConfig("x", where.id) : null;
    if (inTime || (xAxis !== null && saysTime(s, xAxis))) {
      // A string is an instant here; one that is none is named where it is
      // read (placeOnX). What is left to say: a series that begins with a
      // number is read as numbers alone - the fast path - and loses the rest.
      if (firstKind([data], accessor) !== "number") return;
      const index = data.findIndex((d, i) => {
        const v = accessor(d, i);
        return isCategory(v) || v instanceof Date;
      });
      if (index >= 0) {
        warnOnce(
          `instant-mixed-${key}`,
          `Series "${name}": row ${index} holds a date or a string on the time axis "${where.id}" after numbers. ` +
            "A series that begins with milliseconds is read as milliseconds: that row has no place and is not drawn (ADR-0052).",
        );
      }
      return;
    }
    // A numeric axis: the first value that is a place tells the series' kind.
    for (let i = 0; i < data.length; i++) {
      const v = accessor(data[i], i);
      if (isPosition(v)) return;
      if (isCategory(v)) return other("a category", "numbers");
      if (v instanceof Date) return other("a Date", "numbers");
    }
    return;
  }
  // A matrix brings its column once per row and its row once per column.
  const once = config.kind !== "matrix";
  const seen = new Set<string>();
  for (let i = 0; i < data.length; i++) {
    const v = accessor(data[i], i);
    if (isPosition(v)) other("a number", "categories");
    else if (v instanceof Date) other("a Date", "categories");
    if (!isCategory(v)) continue;
    if (!categories.place.has(v)) {
      warnOnce(
        `category-unlisted-${key}`,
        `Series "${name}" brings the category "${v}", which the ${axis} does not list in \`categories\`. ` +
          "It has no place and is not drawn (ADR-0052).",
      );
    }
    if (once && seen.has(v)) {
      warnOnce(
        `category-twice-${key}`,
        `Series "${name}" brings the category "${v}" more than once to the ${axis}. ` +
          "Both rows are drawn in the one place; add them up before the chart (ADR-0052).",
      );
    }
    seen.add(v);
  }
}
