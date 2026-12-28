/* An aggregate as it is written, and an absent value as it is shown - shared
   by the footer, the group headers and the folded spans. */

import type { ReactNode } from "react";
import { VisuallyHidden, zoneFields } from "@umriss-ui/core";
import type { Formats, Wording } from "@umriss-ui/core";
import { aggregate } from "./model/grouping";
import type { AggregateColumn } from "./model/grouping";
import type { ColumnEntry, HookSnapshot } from "./registry";
import { asText, columnKind, isAbsent, isRightAligned } from "./values";
import type { ValueKind } from "./values";
import styles from "./Table.module.css";

/* An absent value: visibly a muted dash, read out a word. */
export function Absent({ wording }: { wording: Wording }) {
  return (
    <>
      <span aria-hidden="true" className={styles.absent}>
        —
      </span>
      <VisuallyHidden>{wording.cellAbsentValue}</VisuallyHidden>
    </>
  );
}

/* Sum and average are drawn: the recommended mono face has neither character,
   and a fallback face would set them unlike the figures beside them. */
const SIGN_PATHS: Partial<Record<string, string>> = {
  sum: "M8 1.5H2L5.5 5 2 8.5h6",
  avg: "M5 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zM1.5 8.5l7-7",
};

/* The sign before a footer aggregate, where the kind has one. A count, a range
   or an aggregate of one's own speaks only through its word. */
const AGGREGATE_SIGN: Partial<Record<string, string>> = { sum: "Σ", avg: "⌀", min: "min", max: "max" };

const aggregateWord = (kind: string, wording: Wording): string =>
  ({
    sum: wording.footerSum,
    avg: wording.footerAverage,
    min: wording.footerMinimum,
    max: wording.footerMaximum,
    range: wording.footerRange,
    count: wording.footerCount,
    distinct: wording.footerDistinct,
  })[kind] ?? wording.footerAggregate;

/* What a column's aggregate comes to over a set of rows, its decimals and
   whether its column is numeric - computed once per set of rows. The key is
   the rows array of the projection (or of a group), which keeps its identity
   until the rows change, so a render that changes nothing reads it back. A
   column whose `value` is another function reads other values from the same
   rows, so the function is part of what is compared. */
interface Summary {
  spec: unknown;
  reader: unknown;
  aligned: boolean | undefined;
  value: unknown;
  places: number;
  numeric: boolean;
}
const summaries = new WeakMap<readonly unknown[], Map<ColumnEntry, Summary>>();

function summaryOf(entry: ColumnEntry, rows: readonly unknown[], known?: { value: unknown }): Summary {
  const spec = entry.spec.aggregate;
  let byEntry = summaries.get(rows);
  if (!byEntry) summaries.set(rows, (byEntry = new Map()));
  const hit = byEntry.get(entry);
  const reader = entry.spec.value;
  const aligned = entry.spec.rightAligned;
  /* A value the group already holds is the aggregate of these same rows, so
     it needs no comparison: what is held for the rows stands for it. */
  if (hit && hit.spec === spec && hit.reader === reader && hit.aligned === aligned) return hit;
  const value = known
    ? known.value
    : aggregate({ id: entry.spec.id, read: entry.read, aggregate: spec as AggregateColumn<unknown>["aggregate"] }, rows);
  let places = 0;
  /* Found whatever the column's format is, so that what is held does not
     depend on a format that may change while the rows stay. */
  if ((spec === "sum" || spec === "avg") && typeof value === "number") {
    for (const row of rows) {
      const read = entry.read(row);
      if (isFiniteNumber(read)) places = Math.max(places, decimalsOf(read));
    }
  }
  const numeric = isFigureAggregate(spec, columnKind(rows, entry.read), aligned);
  const made = { spec, reader, aligned, value, places, numeric };
  byEntry.set(entry, made);
  return made;
}

/** What a column's aggregate comes to over rows, written: counts as counts, a
    range from its two ends, the rest in the column's format - and an aggregate
    of one's own through the column's presentation. */
export function AggregateValue({
  entry,
  rows,
  hook,
  formats,
  wording,
  signed = false,
  known,
  given,
}: {
  entry: ColumnEntry;
  rows: readonly unknown[];
  hook: HookSnapshot;
  formats: Formats;
  wording: Wording;
  /** With the sign and the word for the screen reader - the footer. */
  signed?: boolean;
  /** The value the rows' group already holds - not computed again. */
  known?: { value: unknown };
  /** A value computed elsewhere (the server) for rows the table does not hold. */
  given?: { value: unknown };
}) {
  const { aggregate: spec, aggregateLabel, presentation } = entry.spec;
  if (!spec) return null;
  const kind = typeof spec === "function" ? "own" : spec;
  /* A range handed in that is not a pair is read as absent. */
  const handed = kind === "range" && !(Array.isArray(given?.value) && given.value.length === 2) ? undefined : given?.value;
  const { value, places } = given
    ? { value: handed, places: typeof handed === "number" ? decimalsOf(handed) : 0 }
    : summaryOf(entry, rows, known);
  /* The column's days stand for a minimum, a maximum and a range too; what an aggregate of one's own made is its own. */
  const format = kind === "own" ? entry.spec.format : hook.writtenFormat(entry, kind === "range" && Array.isArray(value) ? value : [value]);
  const text = (v: unknown) => asText(v, format, formats, wording);
  let content: ReactNode;
  if (isAbsent(value)) content = <Absent wording={wording} />;
  else if ((kind === "sum" || kind === "avg") && format === undefined && typeof value === "number") {
    /* Computed, so its trailing digits are arithmetic: a sum keeps the
       decimals of its most precise value, an average one more - whole hours
       average to tenths, not to 13.3333333333. A fixed count, so that the
       totals of a column stand aligned on the point. */
    content = formats.number(value, Math.min(10, kind === "avg" && !given ? places + 1 : places));
  }
  else if (kind === "range" && format === "date" && sameYear(value as [unknown, unknown], formats.timeZone)) {
    /* The year once: "02/10–14/10" says as much as the long form within one
       year, and a group header has no room for the repetition. */
    const [from, to] = value as [Date, Date];
    content = from.getTime() === to.getTime() ? formats.date(from) : wording.rangeFromTo(formats.dateShort(from), formats.dateShort(to));
  }
  else if (kind === "count" || kind === "distinct") content = formats.count(value as number);
  else if (kind === "range") {
    const [from, to] = value as [unknown, unknown];
    content = text(from) === text(to) ? text(from) : wording.rangeFromTo(text(from) ?? "", text(to) ?? "");
  } else if (kind === "own" && presentation) content = (presentation as (w: unknown, z: unknown) => ReactNode)(value, rows[0]);
  else content = text(value);
  const sign = AGGREGATE_SIGN[kind];
  /* A name stands where a sign stands and is itself the word read out. */
  const named = kind === "own" && !!aggregateLabel;
  return (
    <>
      {signed && named && <span className={styles.footerKind}>{aggregateLabel} </span>}
      {signed && sign && (
        <span aria-hidden="true" className={styles.footerKind}>
          {SIGN_PATHS[kind] ? (
            <>
              <svg viewBox="0 0 10 10" aria-hidden="true">
                <path d={SIGN_PATHS[kind]} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>{sign}</span>
            </>
          ) : (
            sign
          )}
        </span>
      )}
      {signed && !named && <VisuallyHidden>{aggregateWord(kind, wording)} </VisuallyHidden>}
      {content}
    </>
  );
}


const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** The decimals a number carries as written: 0.25 has two, 1234.5 one, 12
    none - read from its exponent form, which also says it for 1e-7. At 15
    significant digits, where a computed number's float noise is gone: 0.1 + 0.2
    has one decimal, as its cell shows it. */
const decimalsOf = (n: number): number => {
  const [mantissa = "", exponent = "0"] = Number(n.toPrecision(15)).toExponential().split("e");
  return Math.max(0, (mantissa.split(".")[1]?.length ?? 0) - Number(exponent));
};

const sameYear = ([from, to]: [unknown, unknown], timeZone: string | undefined): boolean =>
  from instanceof Date && to instanceof Date && zoneFields(from, timeZone).year === zoneFields(to, timeZone).year;

/** Counts are figures whatever they count; anything else stands as its column does. */
export const isFigureAggregate = (spec: unknown, kind: ValueKind, rightAligned: boolean | undefined): boolean =>
  spec === "count" || spec === "distinct" || isRightAligned(kind, rightAligned);

/** The side an aggregate cell stands on: the column's `align`, else the end for figures. */
export const aggregateSide = (entry: ColumnEntry, rows: readonly unknown[], known?: { value: unknown }) =>
  entry.spec.align ?? (aggregateIsNumeric(entry, rows, known) ? "end" : "start");

/** Whether a column's aggregate over these rows stands right-aligned in tabular figures. */
export function aggregateIsNumeric(entry: ColumnEntry, rows: readonly unknown[], known?: { value: unknown }): boolean {
  if (!entry.spec.aggregate) return false;
  return summaryOf(entry, rows, known).numeric;
}
