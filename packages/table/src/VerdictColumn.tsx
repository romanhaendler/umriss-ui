/* The verdict column: a numeric value and a limit set, read
   with `assess` from @umriss-ui/core.

   It is built with nothing a caller of @umriss-ui/table would not have as well:
   a `Column` from the hook, `assess`, `verdictWeight`, the formats and the
   wording; it imports only @umriss-ui/core and React.

   - The excess beside the value is signed by the side of the limit: plus above
     an upper one, minus below a lower one. It is never written as zero.
   - `limits` and `format` may be functions of the row. A row with no limits has
     no verdict: the value stands alone, sorting by verdict and `"worst"` leave
     it out, and without a value either it is absent like any other.
   - Sorting is by the weight of the verdict (ascending ok, unknown, warning,
     alarm), so the worst stands at one end; `sortBy="value"` sorts by the
     value instead. With equal weight the existing order stays (stable sort).
     `"worst"` does not take the order into account.
   - The export carries the value, not the verdict, which is a function of
     value and limit set.
   - An unknown verdict is a verdict (glossary: Verdict), not an absent value:
     where the row has limits, the column's value is the pair of measured value
     and assessment, and `children` is called for `null` and `NaN` as well. */

import { VisuallyHidden, assess, verdictWeight, useFormats, useWording, writeNumber } from "@umriss-ui/core";
import type { Assessment, Formats, LimitSet, NumberFormat, NumberOptions, Verdict, Wording } from "@umriss-ui/core";
import { useMemo } from "react";
import type { ReactNode } from "react";
import styles from "./VerdictColumn.module.css";

interface Reading {
  row: never;
  measured: number | null;
  /** Both absent where the row has no limits. */
  set?: LimitSet;
  assessment?: Assessment;
}

type RowLimits = (row: never) => LimitSet | undefined;
type RowFormat = (row: never) => NumberFormat | undefined;

export interface VerdictColumnProps {
  id?: string;
  value: string | ((row: never) => number | null | undefined);
  label: string;
  limits: LimitSet | RowLimits;
  format?: NumberFormat | RowFormat;
  sortBy?: "verdict" | "value";
  align?: "start" | "center" | "end";
  width?: number;
  flex?: number;
  minWidth?: number;
  resizable?: boolean;
  pin?: "start" | "end";
  firstSort?: "asc" | "desc";
  aggregate?: "worst";
  aggregateLabel?: string;
}

const verdictWord = (verdict: Verdict, wording: Wording): string =>
  verdict === "alarm"
    ? wording.verdictAlarm
    : verdict === "warning"
      ? wording.verdictWarning
      : verdict === "unknown"
        ? wording.verdictUnknown
        : wording.verdictOk;

/** The excess as its format writes it - or, where that reads as zero, with one
    significant digit in the same notation and unit: a violated limit never
    reads "+0". */
function writeExcess(formats: Formats, excess: number, format: NumberFormat | undefined): string {
  const written = writeNumber(formats, excess, format);
  if (written !== writeNumber(formats, 0, format)) return written;
  const options = typeof format === "object" ? format : format === "percent" ? { style: "percent" as const } : {};
  const intl: Intl.NumberFormatOptions & Pick<NumberOptions, "decimals"> & { roundingIncrement?: number; roundingPriority?: string } = { ...options };
  /* A rounding increment or priority is not allowed beside significant digits alone. */
  delete intl.decimals;
  delete intl.roundingIncrement;
  delete intl.roundingPriority;
  return writeNumber(formats, excess, { ...intl, minimumSignificantDigits: 1, maximumSignificantDigits: 1 });
}

/* The shape carries the verdict even without colour: a tick, a question mark, a
   triangle, a square - four outlines that differ in greyscale. */
const GLYPHS: Record<Verdict, string> = {
  ok: "✓",
  unknown: "?",
  warning: "▲",
  alarm: "■",
};

function VerdictCell({ reading, format }: { reading: Reading; format: NumberFormat | RowFormat | undefined }) {
  const formats = useFormats();
  const wording = useWording();
  const { row, measured, assessment } = reading;
  const written = typeof format === "function" ? format(row) : format;
  /* A true minus, as the excess has: a hyphen is shorter and is often passed over when read aloud. */
  const plain = measured === null ? wording.statAbsentValue : writeNumber(formats, measured, written);
  const figure = measured !== null && measured < 0 ? plain.replace("-", "\u2212") : plain;
  const value = <span className={styles.value}>{figure}</span>;
  if (!assessment) return <span className={styles.verdict}>{value}</span>;
  const word = verdictWord(assessment.verdict, wording);
  /* The excess takes its sign from the side, not from a `signDisplay` of the value's format. */
  const distance = typeof written === "object" && written.signDisplay ? { ...written, signDisplay: "never" as const } : written;
  /* The excess is a distance; the side says which way. */
  const excess =
    assessment.excess === undefined ? "" : (assessment.limit!.side === "lower" ? "\u2212" : "+") + writeExcess(formats, assessment.excess, distance);
  return (
    /* `data-cut-tip`: what the table's tip says once a part of this is not to be seen. */
    <span className={styles.verdict} data-verdict={assessment.verdict} data-cut-tip={excess ? `${figure} ${excess}` : figure}>
      {/* The mark and the figure first: they keep the end of the line, and the excess, drawn before them, goes first. */}
      <span className={styles.figures}>
        <span className={styles.lead}>
          <span aria-hidden="true" className={styles.glyph} title={word}>
            {GLYPHS[assessment.verdict]}
          </span>
          {value}
        </span>
        {excess && <span className={styles.excess}>{excess}</span>}
      </span>
      <VisuallyHidden>{word}</VisuallyHidden>
    </span>
  );
}

/** Builds the verdict column on top of a hook's `Column`. */
const onlyTheValue = (reading: Reading) => reading.measured;

/* Without a verdict there is no weight: such a row sorts last in either direction. */
const weightOf = (reading: Reading) => (reading.assessment ? verdictWeight(reading.assessment.verdict) : null);

/* The table's own rule for an accessor: a function written in the call is held
   while its source text stays the same, a native or bound one only by identity.
   Anything else is compared as text, because a set usually stands as a literal
   at the call site. */
function useHeld<T>(next: T): T {
  const source = String(next);
  const key = typeof next !== "function" ? JSON.stringify(next) : source.includes("[native code]") ? next : source;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `next` is held for as long as its key is
  return useMemo(() => next, [key]);
}

/* How far a value is beyond a bound, in relation to the size of the bound - to
   a bound of 0 as it is. Negative on the near side. */
const beyond = (excess: number, bound: number) => excess / (Math.abs(bound) || 1);

/* The distance beyond the limit that decided the verdict; with none violated,
   the nearest limit's, which is negative. */
const reach = ({ measured, assessment, set }: Reading): number =>
  assessment!.limit
    ? beyond(assessment!.excess!, assessment!.limit.value)
    : Math.max(
        -Number.MAX_VALUE,
        ...(measured === null ? [] : (set!.limits ?? []))
          .filter((l) => Number.isFinite(l.value))
          .map((l) => beyond(l.side === "upper" ? measured! - l.value : l.value - measured!, l.value)),
      );

/* The worst verdict among the readings; with equal weight the reading farthest
   beyond its limit, and of two as far the greater value, so that the order of
   the rows decides nothing. A reading without a verdict takes no part. */
const worse = (a: Reading, b: Reading) =>
  (weightOf(a)! - weightOf(b)! || reach(a) - reach(b) || (a.measured ?? 0) - (b.measured ?? 0)) > 0;
const worst = (readings: readonly Reading[]): Reading | undefined =>
  readings.reduce<Reading | undefined>((found, r) => (r.assessment && (!found || worse(r, found)) ? r : found), undefined);

export function buildVerdictColumn(
  Column: (props: {
    /* If the id is missing on a computed value, `Column` reports that in
       development - the types at the call site require it anyway. */
    id: string | undefined;
    label: string;
    value: (row: never) => Reading | null;
    numeric: boolean;
    align?: "start" | "center" | "end";
    width?: number;
    flex?: number;
    minWidth?: number;
    resizable?: boolean;
    pin?: "start" | "end";
    firstSort?: "asc" | "desc";
    sortValue: (reading: Reading) => number | null;
    exportValue: (reading: Reading) => number | null;
    children: (reading: Reading) => ReactNode;
    aggregate?: (readings: readonly Reading[]) => Reading | undefined;
    aggregateLabel?: string;
  }) => ReactNode,
) {
  return function VerdictColumn({ id, value, label, limits, format, sortBy = "verdict", align, width, flex, minWidth, resizable, pin, firstSort, aggregate, aggregateLabel }: VerdictColumnProps) {
    /* The table holds a value function by its source text, and `read` has the
       same text whatever it closes over. Bound, it counts by identity: it is new
       exactly when the field, the value function or the limits are, so the
       model is not recalculated on every render. */
    const heldValue = useHeld(value);
    const heldLimits = useHeld(limits);
    const read = useMemo(
      () =>
        ((row: never): Reading | null => {
          const raw =
            typeof heldValue === "string"
              ? ((row as Record<string, unknown> | null)?.[heldValue] as number | null | undefined)
              : heldValue(row);
          const measured = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
          const set = typeof heldLimits === "function" ? heldLimits(row) : heldLimits;
          if (!set && measured === null) return null;
          return { row, measured, set, assessment: set ? assess(raw, set) : undefined };
        }).bind(null),
      [heldValue, heldLimits],
    );
    return (
      <Column
        id={id ?? (typeof value === "string" ? value : undefined)}
        label={label}
        numeric
        align={align}
        width={width}
        flex={flex}
        minWidth={minWidth}
        resizable={resizable}
        pin={pin}
        firstSort={firstSort}
        value={read}
        sortValue={sortBy === "value" ? onlyTheValue : weightOf}
        exportValue={onlyTheValue}
        aggregate={aggregate === "worst" ? worst : undefined}
        aggregateLabel={aggregateLabel}
      >
        {(reading) => <VerdictCell reading={reading} format={format} />}
      </Column>
    );
  };
}
