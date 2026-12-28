/* The grouping pipeline: from the sorted filtered set to row
   groups, their aggregates, their order, and the lines a page shows.

   It comes after the sort and before the page: the rows arrive in the order the
   sort levels gave them, and a group keeps that order among its rows. Pure
   calculation, like tableModel - no React, no formats; the text comparison
   arrives as a parameter. The form of a group follows its level and nothing
   else (ADR-0029). */

import { DEFAULT_FORMATS, zoneDayStart, zoneFields, zoneInstant } from "@umriss-ui/core";
import type { Formats, Wording } from "@umriss-ui/core";
import type { AggregateFunction } from "../types";
import { filterKey, isAbsent, isBlank } from "../values";
import type { SortLevel } from "./tableModel";

/** One level of the grouping: what a row is grouped by on it.
    @experimental a minor release may change it. */
export interface GroupLevel<Z> {
  id: string;
  /** The grouping value - the column's value, or what `groupValue` or a date
      period made of it. Absent values form one group of their own. */
  value: (row: Z) => unknown;
  /** Where the groups of a key of your own stand: by the smallest of this
      over their rows. Bands of a number are named "Small", "Large" and
      must not stand in the alphabet's order. */
  order?: (row: Z) => unknown;
}

/** The built-in aggregates. `range` is for points in time: the earliest and
    the latest.
    @experimental a minor release may change it. */
export type AggregateKind = "sum" | "avg" | "min" | "max" | "range" | "count" | "distinct";

/** A column that carries an aggregate, as the pipeline needs it.
    @experimental a minor release may change it. */
export interface AggregateColumn<Z> {
  id: string;
  read: (row: Z) => unknown;
  aggregate: AggregateKind | AggregateFunction<unknown, Z>;
}

/** @deprecated since 0.58 - use AggregateFunction. */
export type OwnAggregate<Z = never> = AggregateFunction<unknown, Z>;

const numeric = (value: unknown): number | undefined =>
  value instanceof Date ? value.getTime() : typeof value === "number" && !Number.isNaN(value) ? value : undefined;

/**
 * What a column's values come to over a set of rows. Absent values count
 * towards nothing; without a single value present a built-in has no result -
 * null would be a claim. Always over rows, never over other aggregates: that
 * is what keeps an average of averages from being written.
 */
export function aggregate<Z>(spec: AggregateColumn<Z>, rows: readonly Z[]): unknown {
  const values = rows.map(spec.read).filter((v) => !isAbsent(v) && !(v instanceof Date && Number.isNaN(v.getTime())));
  const kind = spec.aggregate;
  if (typeof kind === "function") return kind(values, rows);
  if (kind === "count") return values.length;
  if (kind === "distinct") return new Set(values.map(filterKey)).size;
  const present = values.filter((v) => numeric(v) !== undefined);
  if (present.length === 0) return undefined;
  const numbers = present.map((v) => numeric(v)!);
  const dates = present[0] instanceof Date;
  const at = (n: number) => (dates ? new Date(n) : n);
  /* A loop, not Math.min(...numbers): a spread of 125 000 values and more
     overflows the call's arguments. */
  let low = Infinity;
  let high = -Infinity;
  for (const n of numbers) {
    if (n < low) low = n;
    if (n > high) high = n;
  }
  switch (kind) {
    case "sum":
      return numbers.reduce((a, b) => a + b, 0);
    case "avg":
      return numbers.reduce((a, b) => a + b, 0) / numbers.length;
    case "min":
      return at(low);
    case "max":
      return at(high);
    case "range":
      return [at(low), at(high)];
  }
}

/** A grouping has at most this many levels - as there are at most three sort
    levels; beyond them a table no longer reads. */
export const MOST_LEVELS = 3;

export interface GroupingInput<Z> {
  /** The levels, the outermost first - at most three. */
  levels: readonly GroupLevel<Z>[];
  /** The collation of text keys; the provider's, where there is one. */
  compareText?: (a: string, b: string) => number;
  /** The table's sort levels. A level on a grouped column turns the order of
      its groups; the rows within a group arrive sorted already. */
  sort?: readonly SortLevel[];
  /** The columns that carry an aggregate; every group computes each of them. */
  aggregates?: readonly AggregateColumn<Z>[];
}

/** The rows of the filtered set that share one grouping value on one level.
    @experimental a minor release may change it. */
export interface RowGroup<Z> {
  /** Identifies the group across renders and in the view: the keys of its
      path, outermost first. */
  path: string;
  /** The grouping value; `undefined` for the group of absent values. */
  value: unknown;
  /** 0 is the outermost level. */
  level: number;
  rows: Z[];
  /** The groups of the next level; empty on the innermost. */
  groups: RowGroup<Z>[];
  /** Per column id, what its aggregate comes to over this group's rows. */
  aggregates: Record<string, unknown>;
  /** Server mode: how many rows the group has over every match, of which
      `rows` holds the ones on the page. */
  size?: number;
}

/** How many rows a group has: the server's count, or its rows'. */
export const sizeOf = (group: RowGroup<unknown>): number => group.size ?? group.rows.length;

/** A group line of a server's answer: the group whose rows begin at `at` (see
    `ServerGroup` in types.ts). */
export interface AnsweredGroup {
  path: readonly unknown[];
  count: number;
  totals?: Readonly<Record<string, unknown>>;
  at: number;
  continued?: boolean;
}

/** The path of a group as the view and a request name it: the keys of its
    values, outermost first. */
export const groupPath = (values: readonly unknown[]): string => JSON.stringify(values.map(filterKey));

const comparable = (value: unknown): string | number | undefined => {
  if (isAbsent(value)) return undefined;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "number") return value;
  return String(value);
};

function compareKeys(a: unknown, b: unknown, compareText: (a: string, b: string) => number): number {
  const ca = comparable(a);
  const cb = comparable(b);
  if (ca === undefined || cb === undefined) return ca === cb ? 0 : ca === undefined ? 1 : -1;
  return typeof ca === "number" && typeof cb === "number" ? (ca === cb ? 0 : ca - cb) : compareText(String(ca), String(cb));
}

export function groupRows<Z>(rows: readonly Z[], input: GroupingInput<Z>): RowGroup<Z>[] {
  const compareText = input.compareText ?? DEFAULT_FORMATS.compareText;

  const divide = (rows: readonly Z[], level: number, parent: readonly string[]): RowGroup<Z>[] => {
    const keys = new Map<RowGroup<Z>, string[]>();
    const spec = input.levels[level];
    if (!spec) return [];
    const byKey = new Map<string, RowGroup<Z>>();
    for (const row of rows) {
      /* Every blank text reads "Blank": one group, as the list filter has one box. */
      const read = spec.value(row);
      const value = isBlank(read) ? "" : read;
      const key = filterKey(value);
      let group = byKey.get(key);
      if (!group) {
        group = {
          path: JSON.stringify([...parent, key]),
          value: isAbsent(value) ? undefined : value,
          level,
          rows: [],
          groups: [],
          aggregates: {},
        };
        byKey.set(key, group);
        keys.set(group, [...parent, key]);
      }
      group.rows.push(row);
    }
    for (const group of byKey.values()) {
      for (const agg of input.aggregates ?? []) group.aggregates[agg.id] = aggregate(agg, group.rows);
    }
    /* The first sort level that speaks about this level decides: one on the
       grouped column orders by the grouping value, one on a column with an
       aggregate by the aggregate. Without one the groups stand ascending. */
    const decisive = input.sort?.find(
      (s) => s.column === spec.id || input.aggregates?.some((a) => a.id === s.column),
    );
    const direction = decisive?.direction === "desc" ? -1 : 1;
    const byAggregate = decisive !== undefined && decisive.column !== spec.id ? decisive.column : undefined;
    const smallest = (group: RowGroup<Z>): unknown => {
      let best: unknown;
      for (const row of group.rows) {
        const value = spec.order!(row);
        if (comparable(value) === undefined) continue;
        if (best === undefined || compareKeys(value, best, compareText) < 0) best = value;
      }
      return best;
    };
    const sortKey = (group: RowGroup<Z>): unknown => {
      if (byAggregate === undefined) return spec.order ? smallest(group) : group.value;
      const value = group.aggregates[byAggregate];
      return Array.isArray(value) ? value[0] : value;
    };
    /* Absence is decided before the direction, as in tableModel: an absent
       group or aggregate stands last either way. */
    const groups = [...byKey.values()].sort((a, b) => {
      if (a.value === undefined || b.value === undefined) return compareKeys(a.value, b.value, compareText);
      const ka = sortKey(a);
      const kb = sortKey(b);
      const order = compareKeys(ka, kb, compareText);
      return comparable(ka) === undefined || comparable(kb) === undefined ? order : order * direction;
    });
    for (const group of groups) {
      group.groups = divide(group.rows, level + 1, keys.get(group)!);
    }
    return groups;
  };

  return divide(rows, 0, []);
}

/** The paths of `folded` that still name a group - a fold outlives neither its
    group nor a change of grouping, as a view's unknown column falls out. */
export function livePaths<Z>(groups: readonly RowGroup<Z>[], folded: readonly string[]): string[] {
  const all = new Set<string>();
  const walk = (groups: readonly RowGroup<Z>[]) => {
    for (const group of groups) {
      all.add(group.path);
      walk(group.groups);
    }
  };
  walk(groups);
  return folded.filter((path) => all.has(path));
}

/* --- Date periods ----------------------------------------------------------------- */

/** The span a point in time is grouped by. */
export type DatePeriod = "day" | "week" | "month" | "year";

/** A point in time brought to the start of its day, ISO week (Monday), month
    or year - in the zone the formats show it in. */
export const periodStart =
  (kind: DatePeriod, timeZone?: string) =>
  (value: unknown): Date | undefined => {
    if (!(value instanceof Date) || Number.isNaN(value.getTime())) return undefined;
    const { year: y, month: m, day: d, weekday } = zoneFields(value, timeZone);
    if (kind === "year") return zoneInstant({ year: y, month: 0, day: 1 }, timeZone);
    if (kind === "month") return zoneInstant({ year: y, month: m, day: 1 }, timeZone);
    if (kind === "week") return zoneInstant({ year: y, month: m, day: d - ((weekday + 6) % 7) }, timeZone);
    return zoneDayStart(value, timeZone);
  };

/** ISO week number of a Monday-started week. */
export function isoWeek(date: Date, timeZone?: string): { week: number; year: number } {
  const { year, month, day, weekday } = zoneFields(date, timeZone);
  // The calendar day alone matters from here on, so UTC does the counting.
  const thursday = new Date(Date.UTC(year, month, day + 3 - ((weekday + 6) % 7)));
  const thursdayYear = thursday.getUTCFullYear();
  // A week belongs to the year of its Thursday; that year's first Thursday opens week 1.
  const ordinal = (thursday.getTime() - Date.UTC(thursdayYear, 0, 1)) / 86_400_000;
  const week = Math.floor(ordinal / 7) + 1;
  return { week, year: thursdayYear };
}

/** A period's name, as its group shows it: the day's date, "Week 42, 2026",
    the month, the year. Formats and wording arrive as parameters - only a
    component can read the provider. */
export function periodText(period: DatePeriod, start: Date, formats: Formats, wording: Wording, timeZone?: string): string {
  if (period === "year") return String(zoneFields(start, timeZone).year);
  if (period === "month") return formats.month(start);
  if (period === "week") {
    const { week, year } = isoWeek(start, timeZone);
    return wording.calendarWeek(week, year);
  }
  return formats.date(start);
}

/* --- Lines ------------------------------------------------------------------- */

/** One line of a grouped table. A header heads a group of an outer level; a row
    of the innermost level stands in its span; a folded span is one line.
    @experimental a minor release may change it. */
export type Line<Z> =
  | {
      kind: "header";
      group: RowGroup<Z>;
      /** The headers around it. */
      parents: readonly RowGroup<Z>[];
      /** Repeated at the top of a page that begins inside the group. */
      continued: boolean;
    }
  | {
      kind: "row";
      row: Z;
      parents: readonly RowGroup<Z>[];
      /** The span the row stands in - the innermost group, when there are
          several levels; a single level has no span, its rows stand under
          their group header. */
      span: RowGroup<Z> | undefined;
      /** The span shows its value on this line: the group's first row, or the
          first of a page that begins inside it. */
      first: boolean;
      continued: boolean;
    }
  | { kind: "folded"; group: RowGroup<Z>; parents: readonly RowGroup<Z>[] };

/**
 * The lines of the groups for a set of folded paths. The form of a group
 * follows its level (ADR-0029): the outermost is always a header, carrying
 * every aggregate; below it, the innermost of several levels is a span, every
 * other a header. A group of one row is a group like any other.
 */
export function linesOf<Z>(groups: readonly RowGroup<Z>[], folded: ReadonlySet<string>): Line<Z>[] {
  const lines: Line<Z>[] = [];
  const walk = (groups: readonly RowGroup<Z>[], parents: readonly RowGroup<Z>[]) => {
    for (const group of groups) {
      const shut = folded.has(group.path);
      if (group.groups.length === 0 && group.level === 0) {
        /* A single level: the header, and its rows plain beneath it. */
        lines.push({ kind: "header", group, parents, continued: false });
        if (!shut) {
          for (const row of group.rows) lines.push({ kind: "row", row, parents: [group], span: undefined, first: false, continued: false });
        }
      } else if (group.groups.length > 0) {
        lines.push({ kind: "header", group, parents, continued: false });
        if (!shut) walk(group.groups, [...parents, group]);
      } else if (shut) {
        lines.push({ kind: "folded", group, parents });
      } else {
        group.rows.forEach((row, i) => lines.push({ kind: "row", row, parents, span: group, first: i === 0, continued: false }));
      }
    }
  };
  walk(groups, []);
  return lines;
}

/** The index of each page's first line; the cut `pageLines` makes. */
export function pageStarts<Z>(lines: readonly Line<Z>[], size: number): number[] {
  const starts = [0];
  if (size > 0) {
    for (let at = 0; ; ) {
      at += Math.max(1, size - (lines[at]?.parents.length ?? 0));
      if (at >= lines.length) break;
      starts.push(at);
    }
  }
  return starts;
}

/**
 * One page of lines. A page counts lines - headers and rows alike - and is
 * `size` lines long, the last one excepted: a page that begins inside a group
 * repeats its headers above it, marked continued, and they take their room
 * from the page instead of lengthening it, so that every page of a grouped
 * table is as tall as the next (ADR-0042). Its first row shows the span's
 * value again. The pages are cut one after the other, each with at least one
 * line of its own. A size of zero is one page holding everything.
 */
export function pageLines<Z>(
  lines: readonly Line<Z>[],
  page: number,
  size: number,
): { lines: Line<Z>[]; page: number; pageCount: number } {
  const starts = pageStarts(lines, size);
  const pageCount = starts.length;
  const current = Math.min(Math.max(1, page), pageCount);
  const slice = size > 0 ? lines.slice(starts[current - 1], starts[current] ?? lines.length) : [...lines];
  return { lines: withContinuation(slice), page: current, pageCount };
}

/** The rows among lines - what a page or a window of lines holds. */
export const rowsOf = <Z,>(lines: readonly Line<Z>[]): Z[] => lines.flatMap((l) => (l.kind === "row" ? [l.row] : []));

/**
 * A run of lines cut out of the middle - a page, a virtual window - with what
 * it begins inside of: the group headers of its first line, uncounted and marked
 * continued, and the span's value again on its first row.
 */
export function withContinuation<Z>(slice: readonly Line<Z>[]): Line<Z>[] {
  const head = slice[0];
  if (!head) return [...slice];
  const repeated: Line<Z>[] = head.parents.map((group, i) => ({
    kind: "header",
    group,
    parents: head.parents.slice(0, i),
    continued: true,
  }));
  const first: Line<Z> = head.kind === "row" && head.span && !head.first ? { ...head, first: true, continued: true } : head;
  return [...repeated, first, ...slice.slice(1)];
}

/**
 * The lines of a server's page. The answer names its groups beside the rows;
 * the lines are read from it and nothing is computed over the rows: a header
 * stands before the row at its `at`, the innermost of several levels is a span
 * on its first row (one `folded` line when no row of the page belongs to it),
 * and a `continued` group is the page's repeated header. A string is the first
 * thing wrong with the answer - the rows are then shown ungrouped.
 */
export function answeredLines<Z>(
  rows: readonly Z[],
  answer: unknown,
  depth: number,
): { groups: RowGroup<Z>[]; lines: Line<Z>[] } | string {
  if (!Array.isArray(answer)) return "`groups` is not an array";
  const list = answer as readonly AnsweredGroup[];
  const roots: RowGroup<Z>[] = [];
  const made: RowGroup<Z>[] = [];
  const stack: RowGroup<Z>[] = [];
  let before = 0;
  for (const [i, g] of list.entries()) {
    const label = `groups[${i}]`;
    if (!g || typeof g !== "object" || !Array.isArray(g.path) || g.path.length < 1 || g.path.length > depth) {
      return `${label}.path must hold one value per level, 1 to ${depth}`;
    }
    if (typeof g.count !== "number" || !(g.count >= 0)) return `${label}.count must be a number`;
    if (!Number.isInteger(g.at) || g.at < before || g.at > rows.length) {
      return `${label}.at must be an index in rows, not before the one of the group above it`;
    }
    before = g.at;
    const level = g.path.length - 1;
    const parent = level > 0 ? stack[level - 1] : undefined;
    if (level > 0 && (!parent || parent.path !== groupPath(g.path.slice(0, level)))) {
      return `${label} is a group of level ${level + 1} that does not stand under the group above it`;
    }
    const value = g.path[level];
    const group: RowGroup<Z> = {
      path: groupPath(g.path),
      value: isAbsent(value) ? undefined : value,
      level,
      rows: [],
      groups: [],
      aggregates: { ...g.totals },
      size: g.count,
    };
    stack.length = level;
    stack[level] = group;
    (parent ? parent.groups : roots).push(group);
    made.push(group);
  }
  const lines: Line<Z>[] = [];
  const open: RowGroup<Z>[] = [];
  let next = 0;
  for (let at = 0; ; at++) {
    for (; next < made.length && list[next]!.at === at; next++) {
      const group = made[next]!;
      open.length = group.level;
      open[group.level] = group;
      const parents = open.slice(0, group.level);
      if (depth === 1 || group.level < depth - 1) {
        lines.push({ kind: "header", group, parents, continued: list[next]!.continued === true });
      } else if ((list[next + 1]?.at ?? rows.length) === at) {
        lines.push({ kind: "folded", group, parents });
      }
    }
    if (at === rows.length) break;
    if (open.length < depth) return `the row at index ${at} stands in no group of the innermost level`;
    const row = rows[at]!;
    const span = depth > 1 ? open[depth - 1] : undefined;
    for (const group of open) group.rows.push(row);
    const parents = depth > 1 ? open.slice(0, depth - 1) : [open[0]!];
    const index = span ? made.indexOf(span) : -1;
    const first = span !== undefined && list[index]!.at === at;
    lines.push({ kind: "row", row, parents, span, first, continued: first && list[index]!.continued === true });
  }
  return { groups: roots, lines };
}
