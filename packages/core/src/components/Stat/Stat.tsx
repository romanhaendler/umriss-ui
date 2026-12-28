/* <Stat> – the tile that reads its own value.

   No `tone` prop: the rule is kept away from the call site, `limits` carry it.

   No trend arrow: a direction taken from two points of a noisy signal is
   noise. The history line shows the shape; where a target is given, the
   deviation from it is shown.

   Assessment, freshness and quality are three axes. A stale value keeps its
   verdict (ADR-0010) and does not turn into `unknown`: a lost connection must
   not take away the last picture. A bad value keeps its number, its verdict
   and its age (ADR-0077): the source's doubt is said in a word and a line
   under the figure, never in a verdict colour. */

import type { HTMLAttributes } from "react";
import { useShapeWarning } from "../../lib/useShapeWarning";
import { cx } from "../../lib/cx";
import type { RefProp } from "../../lib/refProp";
import { assess, type LimitSet, type Verdict } from "../../lib/limit";
import { useFreshness } from "../../lib/useFreshness";
import type { FreshnessAges } from "../../lib/freshness";
import type { Quality } from "../../lib/quality";
import { useFormats, useWording } from "../../lib/language";
import type { Formats, Wording } from "../../lib/language";
import { Sparkline } from "../DataViz";
import styles from "./Stat.module.css";

/** The props of `Stat`. */
export interface StatProps extends Omit<HTMLAttributes<HTMLDivElement>, "children">, RefProp<HTMLDivElement> {
  /** What is being measured. */
  label: string;
  /** The measured value. Absent or non-finite gives the verdict `unknown` –
      and the tile says so, instead of showing a zero or an empty bar. */
  value: number | null | undefined;
  /** The unit as it stands behind the value – "ms", "%", "GB". */
  unit?: string;
  /** Fixed number of decimal places. Without it the notation decides; a metric
      whose number of digits jumps reads as a jump in the value. */
  decimals?: number;
  /** The rule the value is read against. Without it the tile is neutral – the
      honest display of a number for which nobody has named a rule. */
  limits?: LimitSet;
  /** Values in chronological order; yields the history line, across the
      tile beneath the figures, or beside them in a tile of 380 px and more. */
  history?: readonly number[];
  /** When the value was true – not when it was fetched. */
  asOf?: Date | number | null;
  /** Without ages there is no freshness display and no cadence. */
  ages?: FreshnessAges;
  /** How far the value's source vouches for it. Absent and `good` show
      nothing; `uncertain` and `bad` say so in a word, in the tile's name and
      in a line under the figure. The verdict and the freshness stay. */
  quality?: Quality;
}

function verdictWord(verdict: Verdict, wording: Wording): string {
  switch (verdict) {
    case "alarm":
      return wording.verdictAlarm;
    case "warning":
      return wording.verdictWarning;
    case "unknown":
      return wording.verdictUnknown;
    default:
      return wording.verdictOk;
  }
}

function deviationWord(
  deviation: number | undefined,
  decimals: number | undefined,
  formats: Formats,
  wording: Wording,
): string | null {
  if (deviation === undefined) return null;
  const amount = formats.number(Math.abs(deviation), decimals);
  /* A deviation the figure rounds away is none. */
  if (amount === formats.number(0, decimals)) return wording.deviationOnTarget;
  return deviation > 0 ? wording.deviationAbove(amount) : wording.deviationBelow(amount);
}

/** The freshness line. Its own component, because it owns the cadence: a tile
    without an as-of time must not start a timer. */
function FreshnessLine({
  asOf,
  ages,
}: {
  asOf: Date | number | null;
  ages: FreshnessAges;
}) {
  const formats = useFormats();
  const wording = useWording();
  const reading = useFreshness(asOf, ages);
  const word =
    reading.freshness === "lost"
      ? wording.freshnessDisconnected
      : reading.freshness === "stale"
        ? wording.freshnessStale
        : wording.freshnessFresh;
  const age = reading.age;
  return (
    <span className={styles.asOf} data-freshness={reading.freshness}>
      <span className={styles.word}>{word}</span>
      {age !== null && <span className={styles.age}>{formats.relative(age)}</span>}
    </span>
  );
}

/** Metric tile: one value, read against its limits. */
export function Stat({ ref, label, value: valueGiven, unit, decimals, limits, history, asOf, ages, quality, className, ...rest }: StatProps) {
  const value = typeof valueGiven === "string" ? undefined : valueGiven;
  useShapeWarning("Stat", "value", typeof valueGiven === "string", "a number, null or undefined");
  useShapeWarning("Stat", "asOf", typeof asOf === "string", "a Date, a number of milliseconds or null");
  const formats = useFormats();
  const wording = useWording();

  const assessment = assess(value, limits);
  const verdict = assessment.verdict;
  const word = verdictWord(verdict, wording);
  const known = verdict !== "unknown";
  /* Without a limit there is no verdict to reach: the tile stays neutral
     rather than claim "ok". An absent VALUE is unknown whether or not anyone
     has named a rule. */
  const hasRule = (limits?.limits?.length ?? 0) > 0;
  const showsVerdict = hasRule || !known;
  const deviation = deviationWord(assessment.deviation, decimals, formats, wording);

  const display = known
    ? formats.number(value as number, decimals)
    : wording.statAbsentValue;

  const qualityWord =
    quality === "bad" ? wording.qualityBad : quality === "uncertain" ? wording.qualityUncertain : null;
  const hasFreshness = asOf !== undefined && ages !== undefined;

  // The accessible name carries what is measured, how it stands and how far its source vouches for it.
  const name = `${label}: ${known ? `${display}${unit ? ` ${unit}` : ""}` : word}${
    known && showsVerdict && verdict !== "ok" ? `, ${word}` : ""
  }${qualityWord ? `, ${qualityWord}` : ""}`;
  const qualitySpan = qualityWord && (
    <span className={styles.quality} data-quality={quality}>
      {qualityWord}
    </span>
  );

  return (
    <div
      ref={ref}
      className={cx(styles.stat, className)}
      {...rest}
      /* After `rest`: the name and the verdict are what the tile has read, and
         a caller's attribute would contradict what it shows. */
      role="group"
      aria-label={name}
      data-verdict={showsVerdict ? verdict : undefined}
    >
      {/* Two parts, so that the tile can lay them out by its own width: the
          figures, and the history beside them in a wide tile or beneath them
          in a narrow one. */}
      <div className={styles.body}>
        <div className={styles.figures}>
          <span className={styles.label}>{label}</span>
          <span className={styles.valueRow}>
            <span
              className={styles.value}
              data-quality={known && qualityWord ? quality : undefined}
              title={display}
            >
              {display}
            </span>
            {known && unit !== undefined && <span className={styles.unit}>{unit}</span>}
          </span>
          {showsVerdict && (
            <span className={styles.verdict} data-verdict={verdict}>
              {word}
            </span>
          )}
          {deviation !== null && known && (
            <span className={styles.deviation}>{deviation}</span>
          )}
          {hasFreshness && qualitySpan ? (
            <span className={styles.statusLine}>
              {qualitySpan}
              <FreshnessLine asOf={asOf ?? null} ages={ages} />
            </span>
          ) : hasFreshness ? (
            <FreshnessLine asOf={asOf ?? null} ages={ages} />
          ) : (
            qualitySpan
          )}
        </div>
        {history !== undefined && history.length >= 2 && (
          <Sparkline data={history} width="fill" className={styles.history} aria-hidden="true" />
        )}
      </div>
    </div>
  );
}
