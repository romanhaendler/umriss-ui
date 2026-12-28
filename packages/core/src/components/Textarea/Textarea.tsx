/* Multi-line input.

   Operation: like a text field. With `autoGrow` it grows with its content
   until `maxRows` is reached, and scrolls from then on. With `showCount`
   the number of characters that still fit stands at the bottom right; once
   the limit is undercut it turns red.

   No clearing cross: that is a gesture for single-line fields and would sit
   against a surface that changes its height. */

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { TextareaHTMLAttributes } from "react";
import { cx } from "../../lib/cx";
import { useFormField } from "../FormField";
import { clampedHeight, remainingChars } from "./measure";
import type { RefProp } from "../../lib/refProp";
import styles from "./Textarea.module.css";
import { useControlSize } from "../../lib/controlSize";
import { extentStyle } from "../../lib/extent";
import { isControlled, useFormReset } from "../../lib/useFieldValue";

/* The native `cols` is left out: the field's width is `chars`. */
/** The props of `Textarea`: a native textarea's attributes, with `chars` in
    place of `cols`. */
export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "cols" | "value">, RefProp<HTMLTextAreaElement> {
  /** The text; `null` and `undefined` mean empty. With it the field is
      controlled; `defaultValue` starts an uncontrolled one. */
  value?: string | null;
  /** Runs with the new text on every edit. `onChange` stays for the event -
      what `register` and Formik read. */
  onValueChange?: (value: string) => void;
  /** `sm` for a toolbar and dense forms, `md` otherwise.
      @default the size of a `ControlSizeProvider` around it, else `"md"` */
  size?: "sm" | "md";
  /** The width in characters - the length of a line; the field adds its own
      padding. Given, the field is that wide wherever it stands, and never
      wider than its place. Without it the field fills its place, and is 40
      characters wide where the place asks - in a row. */
  chars?: number;
  /** Marks the field as invalid. `FormField` sets it itself as soon as it
      carries an `error` – by hand only needed without `FormField`. */
  invalid?: boolean;
  /** Grows with its content instead of scrolling. */
  autoGrow?: boolean;
  /** Upper bound for `autoGrow` in rows of text, the padding on top; beyond it the field scrolls. */
  maxRows?: number;
  /** Shows at the bottom right how many characters still fit.
      Needs `maxLength`. */
  showCount?: boolean;
  /** Whether the browser's handle for dragging is offered.
      @default `"none"` while the field grows by itself, else `"vertical"` */
  resize?: "none" | "vertical";
}

/** A text field for several lines. `chars` sets the length of a line,
    `autoGrow` lets it grow with its content up to `maxRows`, `showCount` counts
    against `maxLength`. Inside a `FormField` it takes the field's id,
    description and invalid state. */
export function Textarea(props: TextareaProps) {
  const {
    ref,
    size: ownSize,
    chars,
    invalid,
    autoGrow = false,
    maxRows,
    showCount = false,
    resize,
    className,
    style,
    id,
    disabled,
    rows: rowsGiven,
    onInput,
    onChange,
    onValueChange,
    value: valueGiven,
    ...rest
  } = props;
  /* `undefined` and `null` read as empty: the field stays controlled once it was given a `value`. */
  const valueProps = isControlled(props) ? { value: valueGiven ?? "" } : {};
  const size = useControlSize(ownSize);
  const field = useFormField();
  const isInvalid = invalid ?? field?.invalid ?? false;

  const innerRef = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => innerRef.current as HTMLTextAreaElement);

  /* Measuring means: reset the height, read off the content height, clamp.
     Without the reset, scrollHeight knows only the height so far and the
     field never shrinks again. */
  const measure = useCallback(() => {
    const el = innerRef.current;
    if (!el || !autoGrow) return;
    el.style.height = "auto";
    const { lineHeight, paddingTop, paddingBottom } = getComputedStyle(el);
    const padding = (parseFloat(paddingTop) || 0) + (parseFloat(paddingBottom) || 0);
    el.style.height = `${clampedHeight(el.scrollHeight, parseFloat(lineHeight) || 0, maxRows, padding)}px`;
    el.style.overflowY = maxRows && el.scrollHeight > el.clientHeight ? "auto" : "hidden";
  }, [autoGrow, maxRows]);

  /* Before painting, so that no intermediate state flashes up. Hangs on the
     value so that a text set from outside also carries the height along -
     not only typing. */
  useLayoutEffect(measure, [measure, valueGiven, rest.defaultValue]);

  /* The font arrives later than the first layout; until then the line
     height measures itself wrongly. One re-measurement once it is there. */
  useEffect(() => {
    if (!autoGrow) return;
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) measure();
    });
    return () => {
      cancelled = true;
    };
  }, [autoGrow, measure]);

  /* Uncontrolled, the browser holds the value and nothing re-renders while
     typing: a mirror of its own keeps the count current. */
  const [ownValue, setOwnValue] = useState(() => String(rest.defaultValue ?? ""));
  const controlled = isControlled(props);
  const value = controlled ? String(valueGiven ?? "") : ownValue;
  // The browser puts the text back on a reset; the mirror that counts follows, and the height once the text is back.
  useFormReset(innerRef, () => {
    setOwnValue(String(rest.defaultValue ?? ""));
    setTimeout(measure);
  });

  /* Another width wraps the text into other lines, and a field mounted hidden gets its first width
     later. Only the width counts: the height is what the measuring itself sets, and it is set a frame
     later, outside the observer's own round. */
  useEffect(() => {
    const wrapper = innerRef.current?.parentElement;
    if (!autoGrow || !wrapper || typeof ResizeObserver !== "function") return;
    let width = wrapper.offsetWidth;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (wrapper.offsetWidth === width) return;
      width = wrapper.offsetWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(wrapper);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [autoGrow, measure]);
  const remaining = remainingChars(value, rest.maxLength);
  const countVisible = showCount && remaining !== undefined;

  /* The field always wears its wrapper (ADR-0041): the wrapper is what a place
     lays out and what carries the width - Firefox applies no size containment
     to a bare textarea element. */
  return (
    <span
      className={cx(styles.wrapper, size === "sm" && styles.wrapperSm, countVisible && styles.counted, className)}
      style={{ ...extentStyle(chars), ...style }}
    >
      <textarea
        ref={innerRef}
        id={id ?? field?.id}
        rows={rowsGiven ?? 3}
        disabled={disabled}
        aria-describedby={rest["aria-describedby"] ?? field?.describedBy}
        aria-required={field?.required || undefined}
        aria-invalid={isInvalid || undefined}
        className={cx(styles.textarea, size === "sm" && styles.sm, rowsGiven === 1 && styles.single, isInvalid && styles.invalid)}
        /* Rows asked for are rows shown: the stylesheet's least height would make one row two and a half. */
        style={{ resize: resize ?? (autoGrow ? "none" : "vertical"), minHeight: rowsGiven === undefined && !maxRows ? undefined : 0 }}
        /* Composed, not overridden by `...rest`: first the caller, then the
           count and the measuring. */
        onInput={(event) => {
          onInput?.(event);
          if (!controlled) setOwnValue(event.currentTarget.value);
          measure();
        }}
        {...valueProps}
        {...rest}
        /* Without a handler there is none to give React: its own warning for a controlled field with none stands. */
        onChange={
          onChange || onValueChange
            ? (event) => {
                onChange?.(event);
                onValueChange?.(event.target.value);
              }
            : undefined
        }
      />
      {countVisible && (
        // Announced politely: the count changes on every keystroke.
        <span aria-live="polite" className={cx(styles.count, remaining < 0 && styles.countOver)}>
          {remaining}
        </span>
      )}
    </span>
  );
}
