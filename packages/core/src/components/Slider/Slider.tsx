import { useLayoutEffect, useRef } from "react";
import { warnOnce } from "../../lib/dev";
import type { CSSProperties, InputHTMLAttributes, KeyboardEvent, ReactNode } from "react";
import { cx } from "../../lib/cx";
import { useFormats } from "../../lib/language";
import { useFormField } from "../FormField";
import { useFieldValue, useFormReset, withoutFieldProps } from "../../lib/useFieldValue";
import { mergeRefs } from "../../lib/mergeRefs";
import { useShapeWarning } from "../../lib/useShapeWarning";
import { useControlSize } from "../../lib/controlSize";
import type { RefProp } from "../../lib/refProp";
import styles from "./Slider.module.css";

/** A mark on the track: a value, or a value with the word beneath it. */
export type SliderMark = number | { value: number; label?: ReactNode };

/** The props of `Slider`. */
export interface SliderProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue" | "min" | "max" | "step" | "readOnly">, RefProp<HTMLInputElement> {
  /** Controlled: the value; `undefined` reads as `min`. */
  value?: number;
  /** Uncontrolled: the value to start at.
      @default min */
  defaultValue?: number;
  /** Reports every change, by pointer or key, as a number on the step; `onChange` is the input's native event. */
  onValueChange?: (value: number) => void;
  /** The smallest value. */
  min?: number;
  /** The largest value. */
  max?: number;
  /** The step the value moves by, by pointer or key. */
  step?: number;
  /** Values marked on the track; an object with a `label` writes the word
      beneath its mark. A mark shows a value, it does not catch the thumb. */
  marks?: readonly SliderMark[];
  /** The value as text: for the readout and for the screen reader
      (`aria-valuetext`).
      @default the number in the formats' notation, with as many decimals as
      the step has */
  format?: (value: number) => string;
  /** The value in mono beside the track. */
  showValue?: boolean;
}

/** Decimals of a number, exponent notation included (1e-7 has seven). */
const decimalsIn = (x: number) => {
  const [mantissa = "", exponent = "0"] = String(x).split("e");
  return Math.max(0, (mantissa.split(".")[1] ?? "").length - Number(exponent));
};

/** Decimals of the grid - those of `min` and of `step` - so that 0.1 + 0.2
    stays 0.3 on the track and 0.5 + 1 stays 1.5. */
export const decimalsOf = (step: number, min = 0) => Math.min(100, Math.max(decimalsIn(step), decimalsIn(min)));

/** The last value on the step grid - `max` itself only where it lies on the
    grid; the browser would otherwise show the thumb a step below the value. */
const topOf = (min: number, max: number, step: number) =>
  Number((min + Math.floor((max - min) / step + 1e-9) * step).toFixed(decimalsOf(step, min)));

/** A value moved onto the step grid from `min`, and inside the bounds. */
export function snap(value: number, min: number, max: number, step: number): number {
  const onGrid = Number((min + Math.round((value - min) / step) * step).toFixed(decimalsOf(step, min)));
  return Math.min(topOf(min, max, step), Math.max(min, onGrid));
}

/** Where a key takes the value, per the APG slider pattern; `undefined` for
    a key that is not the slider's. PageUp moves by a tenth of the range on
    the step, and never by less than one step. */
export function keyed(key: string, value: number, min: number, max: number, step: number): number | undefined {
  const page = Math.max(step, Math.round((max - min) / 10 / step) * step);
  switch (key) {
    case "ArrowRight":
    case "ArrowUp":
      return snap(value + step, min, max, step);
    case "ArrowLeft":
    case "ArrowDown":
      return snap(value - step, min, max, step);
    case "PageUp":
      return snap(value + page, min, max, step);
    case "PageDown":
      return snap(value - page, min, max, step);
    case "Home":
      return min;
    case "End":
      return topOf(min, max, step);
    default:
      return undefined;
  }
}

/* A label that would lie on its neighbour goes to a second line; one that
   fits on neither is left out, its mark stays. Only the drawn boxes say so. */
function placeLabels(element: HTMLElement) {
  const labels = Array.from(element.querySelectorAll<HTMLElement>("[data-label]"));
  for (const label of labels) delete label.dataset.row;
  const ends = [-Infinity, -Infinity];
  let second = false;
  for (const { label, box } of labels.map((label) => ({ label, box: label.getBoundingClientRect() })).sort((a, b) => a.box.left - b.box.left)) {
    const row = ends.findIndex((end) => box.left >= end + 4 || end === -Infinity);
    label.dataset.row = row === -1 ? "none" : String(row);
    if (row !== -1) ends[row] = box.right;
    second ||= row === 1;
  }
  element.toggleAttribute("data-rows", second);
}

/* One value on the native range input: the pointer, the focus, a form's
   `name` and the role come from the platform, and the drawing comes from the
   tokens. The keys are the component's own - PageUp and PageDown step
   differently from engine to engine. Class on the wrapper, ref and rest on
   the input. */
/** One value on a track between `min` and `max`, on the native range input;
    `marks` set labelled points on the track. */
export function Slider(props: SliderProps) {
  const {
    ref,
    min = 0,
    max = 100,
    step = 1,
    marks,
    format,
    showValue = true,
    className,
    style,
    id,
    disabled,
    onKeyDown,
    onChange,
    ...fieldRest
  } = props;
  // The field's own props are read from `props` by `useFieldValue`; none of them reaches the element.
  const rest = withoutFieldProps(fieldRest);
  const input = useRef<HTMLInputElement>(null);
  const formats = useFormats();
  const field = useFormField();
  // The slider has one look; the size of its place says only how tall a field it stands in is.
  const size = useControlSize(undefined);
  const [given, report, controlled] = useFieldValue<number>("Slider", props, min);
  // Uncontrolled, the start is put on the step grid; a controlled value is the caller's.
  // NaN and ±Infinity are no place on a track: they read as `min`, as `undefined` does.
  const finite = Number.isFinite(given) ? given : min;
  useShapeWarning("Slider", "value", !Number.isFinite(given), "a finite number");
  // A controlled value beyond the ends reads as the end the thumb stands at.
  const value = controlled ? Math.min(max, Math.max(min, finite)) : snap(finite, min, max, step);
  const show = (x: number) => (format ? format(x) : formats.number(x, decimalsOf(step, min)));
  const text = show(value);
  // The readout's room is its longest value's: the track keeps its length as the figure changes.
  const room = Math.max(show(min).length, show(max).length);
  const share = (x: number) => (max > min ? ((x - min) / (max - min)) * 100 : 0);

  const at = (mark: SliderMark) => (typeof mark === "number" ? mark : mark.value);
  // A mark outside the ends has no place on the track.
  const placed = marks?.filter((mark) => at(mark) >= min && at(mark) <= max);
  if (marks && placed && placed.length < marks.length) {
    warnOnce("@umriss-ui/core", "slider:marks", "Slider marks outside `min` and `max` are left out.");
  }

  const strip = useRef<HTMLDivElement>(null);
  const hasStrip = !!placed && placed.length > 0;
  const watch = useRef<ResizeObserver | null>(null);
  const measured = useRef("");
  useLayoutEffect(() => {
    const element = strip.current;
    if (!element || typeof ResizeObserver !== "function") return;
    const place = () => placeLabels(element);
    const observer = new ResizeObserver(place);
    observer.observe(element);
    watch.current = observer;
    measured.current = "";
    // The web font arrives after the first layout and widens the words.
    void document.fonts?.ready.then(place);
    return () => observer.disconnect();
  }, [hasStrip]);
  // Measured again only when the marks drawn differ: a drag renders at every step.
  useLayoutEffect(() => {
    const element = strip.current;
    if (!element || element.innerHTML === measured.current) return;
    placeLabels(element);
    measured.current = element.innerHTML;
    // Another type size changes the labels and not the strip.
    for (const label of element.querySelectorAll("[data-label]")) watch.current?.observe(label);
  });

  const commit = (next: number) => {
    if (next === value) return;
    report(next);
  };

  // A reset puts the value back to where the field started; a native range input would only move its thumb.
  useFormReset(input, () => commit(snap(props.defaultValue ?? min, min, max, step)));

  const handleKeyDown =(event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || disabled) return;
    const next = keyed(event.key, value, min, max, step);
    if (next === undefined) return;
    event.preventDefault();
    commit(next);
  };

  return (
    <div className={cx(styles.slider, field && styles.field, field && size === "sm" && styles.sm, className)} style={style}>
      <div className={styles.control}>
        <input
          ref={mergeRefs(ref, input)}
          type="range"
          id={id ?? field?.id}
          aria-describedby={rest["aria-describedby"] ?? field?.describedBy}
          aria-invalid={field?.invalid || undefined}
          aria-required={field?.required || undefined}
          aria-valuetext={text}
          disabled={disabled}
          className={styles.range}
          {...rest}
          /* The share of the track that is filled, read by the track's
             pseudo-elements - they inherit it from the input. */
          style={{ "--_fill": `${share(value)}%` } as CSSProperties}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => {
            commit(snap(Number(event.target.value), min, max, step));
            onChange?.(event);
          }}
          onKeyDown={handleKeyDown}
        />
        {hasStrip && (
          <div ref={strip} className={styles.marks} aria-hidden="true">
            {placed!.map((mark, index) => {
              const value = at(mark);
              const label = typeof mark === "number" ? undefined : mark.label;
              return (
                <span key={index} data-mark="" className={styles.mark} style={{ left: `${share(value)}%`, "--_at": share(value) } as CSSProperties}>
                  {label !== undefined && <span className={styles.markLabel} data-label="" data-end={value <= min ? "min" : value >= max ? "max" : undefined}>{label}</span>}
                </span>
              );
            })}
          </div>
        )}
      </div>
      {showValue && (
        <span className={styles.readout} style={{ "--_room": room } as CSSProperties} aria-hidden="true">
          {text}
        </span>
      )}
    </div>
  );
}
