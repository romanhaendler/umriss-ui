/* The view of <Calculation> - evaluates a model and shows the
   derivation as a statement (ADR-0027, ADR-0028). Because the package performs
   every operation it shows, what stands on the screen cannot disagree with the
   number.

   A statement on a surface of its own, in fixed columns - label, names,
   operator, number, unit, assessment. The outermost statement stands as on
   paper and closes on the Result as its last row, and a chain in view stands
   open, its interims beneath their lines. Every tree below that is folded,
   and a derivation opens BENEATH the row that was clicked - the row never
   moves - as one group with it, closing with "= label", so that it says whose
   it is twice: attached, and by name.

   A nested list: every quantity is an item, its derivation a list inside it.
   Each row is drawn for the eye and read as one sentence; the drawn parts are
   hidden from assistive technology and the sentence from the eye.

   With metrics (ADR-0038) every row carries a number per metric, each in its
   own column under a head that names the metric and its unit. The unit stands
   again only where a result closes. Where the figures leave the label less
   than 10 rem - measured, since it depends on how many metrics and digits -
   each row puts its figures on a line beneath its label. */

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { CalculationProps } from "./Reader";
import { AngleGlyph, Badge, Tooltip, VisuallyHidden, useDensityFor, useFormats, useFreshness, useWording, verdictWeight } from "@umriss-ui/core";
import type { BadgeTone, FreshnessAges, Verdict } from "@umriss-ui/core";
import { evaluate } from "./evaluate";
import type { Evaluation } from "./evaluate";
import { warnOnce } from "./dev";
import { perMetric } from "./model";
import type { CalculationModel, Quantity } from "./model";
import { lineText, metricsSentence, operatorText, positionOf, verdictWord } from "./present";
import type { LineText, Position } from "./present";
import styles from "./Calculation.module.css";

/** The view: a calculation's model, evaluated and drawn. Everything but the
    children and the metrics, which the model already holds, arrives as the
    reader was given it. */
interface CalculationViewProps extends Omit<CalculationProps, "children" | "metrics"> {
  model: CalculationModel;
}

/** What the label keeps at least beside the figures before they move to a
    line of their own. */
const LABEL_MIN_REM = 10;
/** Below this a folded line's formula is a smudge, and is not drawn. */
const NAMES_MIN_REM = 4;
/** The stylesheet's narrow form. */
const NARROW_REM = 34;

/* The grid lines of a metric's number and unit, as the stylesheet lays out
   the tracks: label, names, operator, then number and unit per metric, then
   the assessment - which therefore stands where a further metric's number
   would. */
const amountLine = (metric: number) => 4 + 2 * metric;
const unitLine = (metric: number) => 5 + 2 * metric;

/** What one metric says of one line: its evaluation and its text. */
interface Reading {
  own: Evaluation;
  text: LineText;
}

/** The tone of a verdict's badge - a word beside it always (core's Badge). */
const TONE: Record<Verdict, BadgeTone> = { ok: "success", unknown: "neutral", warning: "warning", alarm: "danger" };

const cx = (...parts: Array<string | false | undefined>) => parts.filter(Boolean).join(" ");

/** Freshness beside a given: its own component, because it owns the cadence. */
function FreshnessNote({ asOf, ages }: { asOf: Date | number; ages: FreshnessAges }) {
  const formats = useFormats();
  const wording = useWording();
  const reading = useFreshness(asOf, ages);
  const word =
    reading.freshness === "lost"
      ? wording.freshnessDisconnected
      : reading.freshness === "stale"
        ? wording.freshnessStale
        : wording.freshnessFresh;
  return (
    <span className={styles.freshness} data-freshness={reading.freshness}>
      {word}
      {reading.age !== null && ` · ${formats.relative(reading.age)}`}
    </span>
  );
}

/** Where a quantity is drawn: how deep, whether it is an interim of a chain in
    view (`flat`: the interims before it stand beside it, not inside it),
    which quantity it is an operand of, and with which operator. */
interface Place {
  depth: number;
  flat: boolean;
  parent: string | null;
  position?: Position;
}

export function CalculationView({
  model,
  ref,
  className,
  style,
  density,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  ...rest
}: CalculationViewProps) {
  if (!label && !labelledBy)
    warnOnce("no-name", "A Calculation has no accessible name: give it aria-label or aria-labelledby.");
  const metrics = model.metrics;
  const compact = useDensityFor(density, "regular") === "compact";
  const formats = useFormats();
  const wording = useWording();
  const uid = useId();
  /* One view of the model and its evaluation per metric; without metrics,
     one. */
  const byMetric = perMetric(model).map((view) => ({ view, results: evaluate(view) }));
  /* The component's own, and never touched by data. Every tree below the
     outermost statement starts folded (ADR-0028). */
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [marked, setMarked] = useState<string | null>(null);

  const frameRef = useRef<HTMLDivElement | null>(null);
  /* The surface is measured here and handed to the caller's ref as well. */
  const setFrame = useCallback(
    (node: HTMLDivElement | null) => {
      frameRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  const [twoLines, setTwoLines] = useState(false);
  /* The formulas of folded lines have too little room to be read. */
  const [cramped, setCramped] = useState(false);
  const count = metrics?.length ?? 0;
  /* Two lines where the room the figures and the assessment leave is less
     than the labels need: their longest, from its indent, up to 10 rem,
     beyond which a label may wrap - and never less than its longest word,
     which would break. The resolved tracks give what the figures take: the
     operator column and every number and unit. A label's width is measured
     over all its line boxes, so it is the same on one line or two, and the
     answer does not flip once it is taken. */
  const measure = useCallback(() => {
    const frame = frameRef.current;
    const tracks = frame ? getComputedStyle(frame.firstElementChild!).gridTemplateColumns.split(" ").map(parseFloat) : [];
    /* From the operator's track up to the assessment's; tracks count from 0,
       grid lines from 1. Unresolved tracks (no layout, as in a test) keep one
       line. */
    const end = amountLine(Math.max(count, 1)) - 1;
    if (!frame || tracks.length <= end || tracks.some((track) => !Number.isFinite(track))) {
      setTwoLines(false);
      setCramped(false);
      return;
    }
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    setCramped(tracks[1]! < NAMES_MIN_REM * rem);
    const figures = tracks.slice(2, end).reduce((sum, track) => sum + track, 0);
    /* Narrow, the stylesheet puts the assessment beneath the label; wider, it
       takes its room beside the figures - measured from what it holds, which
       is the same on one line and on two. */
    let assessment = 0;
    if (frame.clientWidth > NARROW_REM * rem) {
      for (const cell of frame.querySelectorAll<HTMLElement>(`.${styles.assessment}:not(:empty)`)) {
        const style = getComputedStyle(cell);
        const held = [...cell.children].reduce((sum, child) => sum + (child as HTMLElement).offsetWidth, 0);
        assessment = Math.max(assessment, held + (cell.children.length - 1) * parseFloat(style.columnGap) + parseFloat(style.paddingRight));
      }
    }
    let needed = 0;
    /* Rects are the window's pixels, tracks and `clientWidth` the frame's own:
       a dialog that opens scaled down, or a zoomed page, sets them apart. */
    const scale = frame.getBoundingClientRect().width / frame.offsetWidth || 1;
    const range = document.createRange();
    const width = () => [...range.getClientRects()].reduce((sum, box) => sum + box.width, 0) / scale;
    for (const label of frame.querySelectorAll<HTMLElement>(`.${styles.label}`)) {
      range.selectNodeContents(label);
      const text = width();
      if (text === 0) continue;
      let word = 0;
      for (const node of label.childNodes) {
        for (const match of (node.textContent ?? "").matchAll(/\S+/g)) {
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          word = Math.max(word, width());
        }
      }
      const cell = label.parentElement!;
      const around = (label.getBoundingClientRect().left - cell.getBoundingClientRect().left) / scale + parseFloat(getComputedStyle(cell).paddingRight);
      needed = Math.max(needed, around + word, Math.min(around + text, LABEL_MIN_REM * rem));
    }
    setTwoLines(frame.clientWidth - figures - assessment < needed);
  }, [count]);
  /* After every commit - other numbers, other widths - and on every change of
     the place; the state changes only when the answer does. */
  useLayoutEffect(() => measure());
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(frame);
    return () => observer.disconnect();
  }, [measure]);

  /* The widest unit of the whole tree, in characters of the figures' monospace,
     per metric: the unit's column keeps it, so that opening a line moves no
     figure sideways. */
  const unitChars = byMetric.map(({ view }) =>
    [...view.quantities.values()].reduce((most, q) => Math.max(most, q.format === "percent" ? 1 : [...(q.unit ?? "")].length), 0),
  );

  const toggle = (key: string) =>
    setOpen((before) => {
      const next = new Set(before);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  /** Where the operand at `index` stands, from its number as shown in every
      metric - a line that rounds to zero has no direction. */
  const positionIn = (parent: Quantity, index: number): Position | undefined =>
    positionOf(
      parent,
      index,
      byMetric.map(({ results }) => results.get(parent.operands[index]!.key)!.shown),
    );

  /* Whether anything can fold at all: where nothing can, the disclosure's
     column is not kept free, and the labels start at the surface's edge. */
  let folds = false;

  /** Each metric's number and unit - one pair without metrics - drawn for
      the eye; the line's sentence reads them. With metrics, the unit stands
      only where a result closes. */
  const figures = (readings: readonly Reading[], closes: boolean) =>
    readings.map(({ own, text }, i) => [
      <span
        key={`amount-${i}`}
        className={styles.amount}
        aria-hidden="true"
        data-verdict={own.verdict}
        data-quality={own.quality === "good" ? undefined : own.quality}
        data-later={i > 0 ? "" : undefined}
        style={metrics ? ({ "--_calculation-column": amountLine(i) } as CSSProperties) : undefined}
      >
        {own.approximate && (
          <Tooltip content={wording.calculationApproximateNote}>
            <span className={styles.approximate}>≈</span>
          </Tooltip>
        )}
        {closes ? text.ownAmount : text.amount}
      </span>,
      <span
        key={`unit-${i}`}
        className={styles.unit}
        aria-hidden="true"
        style={{ "--_calculation-unit-ch": unitChars[i], ...(metrics && { "--_calculation-column": unitLine(i) }) } as CSSProperties}
        data-last={metrics && i === readings.length - 1 ? "" : undefined}
      >
        {metrics && !closes ? undefined : text.unit}
      </span>,
    ]);

  const markOf = (key: string, parent: string | null) =>
    marked === null ? undefined : key === marked ? "use" : parent === marked ? "operand" : undefined;

  /** The items of one quantity: for an interim of a chain in view, the
      interims before it
      first, then its own item - its line, and beneath it its derivation. */
  const items = (key: string, reference: boolean, place: Place, slot: string): ReactNode[] => {
    const quantity = model.quantities.get(key)!;
    const readings: Reading[] = byMetric.map(({ view, results }) => ({
      own: results.get(key)!,
      text: lineText(view, results, key, reference, formats, wording, place.position, (index) => positionIn(quantity, index)),
    }));
    /* With metrics nothing is assessed, and an absence always reaches the
       row itself: what the first metric says of verdicts holds for the row. */
    const { own, text } = readings[0]!;
    const derived = quantity.operator !== undefined && !reference;
    const isResult = key === model.result && !reference;
    /* What stands open for good, its operands above it as on paper: the
       outermost tree, and every interim of a chain in view - a chain is the
       working itself, and folding it would take away what it is for. Trees in
       its lines fold, and so does a chain that is an operand. */
    /* An empty sum has nothing to stand above it, as a statement or folded;
       its line says so instead. */
    const statement = derived && quantity.operands.length > 0 && (quantity.interim ? place.flat : isResult);
    const foldable = derived && !statement && quantity.operands.length > 0;
    const isOpen = foldable && open.has(key);
    folds ||= foldable;
    /* From the position: a React key may hold a space, which would cut an id in two. */
    const listId = `${uid}-${slot}`;
    const inner: Place = { depth: statement ? place.depth : place.depth + 1, flat: false, parent: key };
    const previous = derived ? quantity.operands.find((o) => o.previous) : undefined;
    const beside = previous && place.flat ? items(previous.key, false, { ...place, parent: key, position: undefined }, `${slot}-c`) : [];
    /* A chain that is an operand opens whole: the interims before its last
       stand first in its derivation, open as in any chain in view. */
    const opening = previous && !place.flat ? items(previous.key, false, { ...inner, flat: true }, `${slot}-c`) : [];
    const operands = derived
      ? quantity.operands.map((operand, index) =>
          operand.previous
            ? null
            : items(operand.key, operand.reference, { ...inner, position: positionIn(quantity, index) }, `${slot}-${index}`),
        )
      : [];
    const worst: Verdict | undefined =
      foldable && !isOpen && own.worst !== undefined && verdictWeight(own.worst) > verdictWeight(own.verdict ?? "ok")
        ? own.worst
        : undefined;
    const given = reference ? undefined : quantity.given;
    const operator = place.position ? operatorText(place.position, false, wording) : undefined;
    /* Beneath the label only what a given or a quantity says about itself;
       everything else keeps to the row, so that rows keep one height. */
    const notes = [
      !reference && quantity.explanation !== undefined && <span key="explanation">{quantity.explanation}</span>,
      given?.source !== undefined && <span key="source">{wording.calculationSource(given.source)}</span>,
      given?.asOf !== undefined &&
        (given.ages !== undefined || Number.isFinite(Number(given.asOf))) &&
        (given.ages !== undefined ? (
          <FreshnessNote key="asOf" asOf={given.asOf} ages={given.ages} />
        ) : (
          <span key="asOf">{wording.asOfAgo(formats.dateTime(new Date(given.asOf), false))}</span>
        )),
      !reference && quantity.aside !== undefined && <span key="aside">{quantity.aside}</span>,
    ].filter(Boolean);
    /* An interim closes the lines above it only where its chain is in view; the
       folded head of a chain that is an operand has nothing above to close. */
    const kind = isResult ? "result" : quantity.interim && !reference && place.flat ? "interim" : undefined;

    const line = (
      <div
        className={styles.line}
        style={{ "--_calculation-depth": place.depth } as CSSProperties}
        data-inner={place.depth > 0 ? "" : undefined}
        data-kind={kind}
        data-foldable={foldable ? "" : undefined}
        data-reference={reference ? "" : undefined}
        data-emphasis={reference ? undefined : quantity.emphasis}
        data-rule={!reference && quantity.rule ? "" : undefined}
        data-mark={markOf(key, place.parent)}
        onPointerEnter={() => setMarked(key)}
        onPointerLeave={() => setMarked(null)}
        onFocus={() => setMarked(key)}
        onBlur={() => setMarked(null)}
        /* The whole row opens it for the pointer; the button is what the
           keyboard and a screen reader reach, and its click arrives here. */
        onClick={
          foldable
            ? (event) => {
                /* A double or triple click selects text; it is no second ask. */
                if (event.detail > 1) return;
                /* Selecting a figure to copy it is not asking for its derivation. */
                if (window.getSelection()?.toString()) return;
                toggle(key);
              }
            : undefined
        }
      >
        <VisuallyHidden id={foldable ? `${listId}-sentence` : undefined} className={styles.sentence}>
          {[
            metrics
              ? metricsSentence(quantity.label, readings.map((reading) => reading.text), metrics, wording, place.position)
              : text.sentence,
            readings.some((reading) => reading.own.approximate) && wording.calculationApproximateNote,
            worst !== undefined && wording.calculationWorstInside(verdictWord(worst, wording)),
          ]
            .filter(Boolean)
            .join(". ")
            // A part that is a sentence of its own would otherwise end in two full stops.
            .replaceAll(".. ", ". ")}
        </VisuallyHidden>
        <span className={styles.labelCell}>
          {foldable ? (
            <button
              type="button"
              className={styles.disclosure}
              aria-expanded={isOpen}
              aria-controls={listId}
              aria-describedby={`${listId}-sentence`}
              aria-label={(isOpen ? wording.calculationHideDerivation : wording.calculationShowDerivation)(quantity.label)}
            >
              <AngleGlyph data-open={isOpen ? "" : undefined} />
            </button>
          ) : (
            <span className={styles.disclosure} aria-hidden="true" />
          )}
          <span className={styles.label} aria-hidden="true">
            {quantity.label}
          </span>
        </span>
        <span className={styles.names} aria-hidden="true">
          {derived && !statement && !isOpen ? text.names : undefined}
        </span>
        <span className={styles.operator} aria-hidden="true">
          {operator}
        </span>
        {figures(readings, kind !== undefined)}
        <span className={styles.assessment} aria-hidden="true">
          {metrics ? (
            /* Short: which metric. The sentence carries the full reason. */
            metrics.map(
              (metric, i) =>
                readings[i]!.own.absence && <Badge key={metric.id} data-plain="">{wording.calculationMissing(metric.unit ?? metric.label)}</Badge>,
            )
          ) : text.reason !== undefined ? (
            <Badge data-plain="">{text.reason}</Badge>
          ) : (
            own.verdict !== undefined && <Badge tone={TONE[own.verdict]} data-plain={TONE[own.verdict] === "neutral" ? "" : undefined}>{verdictWord(own.verdict, wording)}</Badge>
          )}
          {text.target !== undefined && <span className={styles.target}>{text.target}</span>}
          {text.quality !== undefined && (
            <span className={styles.quality} data-quality={own.quality}>
              {text.quality}
            </span>
          )}
          {worst !== undefined && (
            <span className={styles.worst} data-verdict={worst}>
              {wording.calculationWorstInside(verdictWord(worst, wording))}
            </span>
          )}
        </span>
        {notes.length > 0 && (
          /* A click here - on a link in the aside, on a sparkline - is the
             caller's, not a fold. */
          <span className={styles.notes} onClick={(event) => event.stopPropagation()}>
            {notes}
          </span>
        )}
      </div>
    );

    if (statement) {
      return [
        ...beside,
        <li key={slot} className={styles.item}>
          <ul className={styles.list}>{operands}</ul>
          {line}
        </li>,
      ];
    }

    return [
      ...beside,
      <li key={slot} className={styles.item} data-open={isOpen ? "" : undefined} style={{ "--_calculation-depth": place.depth } as CSSProperties}>
        {line}
        {foldable && (
          <ul id={listId} className={styles.derivation} hidden={!isOpen}>
            {opening}
            {operands}
            {/* The derivation closes on the quantity it derives - by name, so
                that it says whose it is. Its sentence stands on the line above. */}
            <li className={styles.item} aria-hidden="true">
              <div
                className={styles.line}
                style={{ "--_calculation-depth": inner.depth } as CSSProperties}
                data-inner=""
                data-closing=""
                /* Only where its own quantity is meant: as an operand's, the
                   band would jump from the row to the end of its derivation. */
                data-mark={marked === key ? "use" : undefined}
              >
                <span className={styles.labelCell}>
                  <span className={styles.disclosure} />
                  <span className={styles.label}>= {quantity.label}</span>
                </span>
                <span className={styles.names} />
                <span className={styles.operator} />
                {figures(readings, true)}
              </div>
            </li>
          </ul>
        )}
      </li>,
    ];
  };

  const statement = items(model.result, false, { depth: 0, flat: true, parent: null }, "r");

  return (
    /* The frame is the surface and the container the layout measures itself
       against; the list inside it is the statement. */
    <div
      {...rest}
      ref={setFrame}
      className={cx(styles.frame, className)}
      style={
        metrics
          ? ({
              "--_calculation-figure-tracks": Array(count * 2).fill("auto").join(" "),
              "--_calculation-figures-end": amountLine(count),
              "--_calculation-assessment-column": amountLine(count),
              ...style,
            } as CSSProperties)
          : style
      }
      data-still={folds ? undefined : ""}
      data-metrics={metrics ? count : undefined}
      data-two-lines={twoLines ? "" : undefined}
      data-cramped={cramped ? "" : undefined}
      data-compact={compact ? "" : undefined}
    >
      <ul className={styles.calculation} aria-label={label} aria-labelledby={labelledBy} aria-describedby={describedBy}>
        {metrics && (
          /* The head names each metric and its unit above its column. Every
             row's sentence names them too, so the head is for the eye. */
          <li className={styles.item} aria-hidden="true">
            <div className={styles.head}>
              {metrics.map((metric, i) => (
                <span
                  key={metric.id}
                  className={styles.headCell}
                  data-unit={metric.unit === undefined ? undefined : ""}
                  style={{ "--_calculation-column": amountLine(i) } as CSSProperties}
                >
                  <span className={styles.headLabel}>{metric.label}</span>
                  {metric.unit !== undefined && <span className={styles.headUnit}>{metric.unit}</span>}
                </span>
              ))}
            </div>
          </li>
        )}
        {statement}
      </ul>
    </div>
  );
}
