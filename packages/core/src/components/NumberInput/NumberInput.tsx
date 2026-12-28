import { useShapeWarning } from "../../lib/useShapeWarning";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { InputHTMLAttributes, KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { useHold } from "../../lib/useHold";
import { cx } from "../../lib/cx";
import { useFormField } from "../FormField";
import { mergeRefs } from "../../lib/mergeRefs";
import { useFieldValue, withoutFieldProps } from "../../lib/useFieldValue";
import { FormPost, posted, type FormPostProps } from "../../lib/FormPost";
import {
  clampNumber,
  decimalsAllowed,
  filterInput,
  negativeAllowed,
  parseNumber,
  stepNumber,
} from "./number";
import type { NumberConstraints } from "./number";
import type { RefProp } from "../../lib/refProp";
import styles from "./NumberInput.module.css";
import { useControlSize } from "../../lib/controlSize";
import { extentStyle, textChars } from "../../lib/extent";
import { useFormats, useWording } from "../../lib/language";
import { separatorsOf } from "../../lib/language/formats";
import { announce } from "../../lib/announce";
import { MinusGlyph, PlusGlyph } from "../../lib/glyphs";

/* What an input method writes full-width (U+FF01 to U+FF5E) as the plain characters. */
const narrow = (text: string) => text.replace(/[\uff01-\uff5e]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

/** The props of `NumberInput`: a native input's attributes, with the value a
    number or `null`. */
export interface NumberInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "size" | "prefix" | "type" | "name" | "form">, RefProp<HTMLInputElement>, FormPostProps<number> {
  /** The number, or `null` (or `undefined`) for "not stated". An empty
      field is not zero: a quantity that was not measured is not a quantity
      of zero. With it the field is controlled; without it the field keeps
      the number itself, from `defaultValue`. */
  value?: number | null;
  /** Uncontrolled: the number to start at.
      @default null */
  defaultValue?: number | null;
  /** Runs on every valid input, with `null` for the emptied field – and
      always clamped: what goes out lies between `min` and `max`, by every
      route, while typing included. Only the text in the field may still
      stand outside while typing; on leaving it is set to the clamped
      value. */
  onValueChange?: (value: number | null) => void;
  /** Lower bound. Every reported value is clamped; the text in the field
      follows on leaving. */
  min?: number;
  /** Upper bound. Every reported value is clamped; the text in the field
      follows on leaving. */
  max?: number;
  /** Step size for the arrow keys; Shift multiplies it by ten. */
  step?: number;
  /** Fixed decimal places; 0 = whole numbers, undefined = free. */
  decimals?: number;
  /** Group separators in the text: `false` writes none ("2024"), and the
      field still reads what it writes.
      @default true */
  grouping?: boolean;
  /** Adornment before the number, e.g. "±". */
  prefix?: ReactNode;
  /** Adornment after the number, e.g. "€" or "%". */
  suffix?: ReactNode;
  /** `sm` for a toolbar and dense forms, `md` otherwise.
      @default the size of a `ControlSizeProvider` around it, else `"md"` */
  size?: "sm" | "md";
  /** The width in characters - room for the number; the field adds its own
      padding and steppers, and the room for a `prefix` and `suffix` given as
      text. Given, the field is that wide wherever it stands, and never wider
      than its place. Without it the field fills its place, and is 10
      characters wide where the place asks - in a toolbar or a row. */
  chars?: number;
  /** Marks the field as invalid. `FormField` sets it itself as soon as it
      carries an `error` – by hand only needed without `FormField`. */
  invalid?: boolean;
}

/**
 * Number input in the notation of the formats (`useFormats`): its decimal and
 * group separators are read and written, the group separators set on leaving
 * and tolerated while typing. The arrow keys count (Shift ×10), min/max clamp
 * on leaving, alignment right in Geist Mono.
 *
 * Stepper: quiet −/+ buttons without dividing lines, damped at rest, fully
 * present on hover or focus. Holding one down repeats the step (a short
 * run-up, then briskly); min/max disable the respective button.
 */
export function NumberInput(props: NumberInputProps) {
  const {
    ref,
    min,
    max,
    step = 1,
    decimals,
    grouping = true,
    prefix,
    suffix,
    size: ownSize,
    chars,
    invalid,
    disabled,
    className,
    style,
    id,
    onFocus,
    onBlur,
    onKeyDown,
    name,
    formValue,
    ...fieldRest
  } = props;
  // The field's own props are read from `props` by `useFieldValue`; none of them reaches the element.
  const rest = withoutFieldProps(fieldRest);
  const [valueGiven, onChange, , formRef] = useFieldValue<number | null>("NumberInput", props, null);
  // NaN and ±Infinity are no number a field can show: it stays empty.
  const value = typeof valueGiven === "number" && Number.isFinite(valueGiven) ? valueGiven : null;
  useShapeWarning("NumberInput", "value", valueGiven != null && value === null, "a number or null, and a finite one");
  const size = useControlSize(ownSize);
  const field = useFormField();
  const wording = useWording();
  /* Through the seam and not through `formatNumber`, so that an override of
     the notation by the application is followed. */
  const formats = useFormats();
  /* The field reads the notation it writes: an application that replaced the
     number format changed both halves at once (ADR-0024). */
  const separators = useMemo(
    // "12,34,567": the Indian grouping has a group of two before the last one.
    () => ({ ...separatorsOf(formats), indian: /\d\D\d\d\D/.test(formats.number(1234567)) }),
    [formats],
  );
  const write = (value: number) => {
    const text = formats.number(value, decimals);
    return grouping || separators.group === "" ? text : text.replaceAll(separators.group, "");
  };
  // A fraction is no whole number: with `decimals={0}` it is not read, and not rounded away unseen.
  /* `own`: the group signs in it are the field's. One digit more or less leaves "1,2345" or "1,23", which
     typed whole would be a decimal comma: the field's own sign never is one. */
  const read = (raw: string, own: boolean) => {
    const parsed = parseNumber(own ? raw.replaceAll(separators.group, "") : raw, separators);
    return parsed !== null && decimals === 0 && !Number.isInteger(parsed) ? null : parsed;
  };
  // A refused character shows the invalid look for a moment.
  const [refused, setRefused] = useState(false);
  const refusedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (refusedTimer.current !== null) clearTimeout(refusedTimer.current);
    },
    [],
  );
  // A paste that cannot be read stays in the field, marked, until the next valid input.
  const [unreadable, setUnreadable] = useState(false);
  const pasted = useRef<string | null>(null);
  const unitId = useId();
  const constraints = useMemo<NumberConstraints>(() => ({ min, max, decimals }), [min, max, decimals]);

  // In the notation of the formats from the first render on, not after the effect.
  const [entry, setEntry] = useState(() => ({ text: value === null ? "" : write(value), own: true }));
  const { text } = entry;
  /** What the field itself writes. */
  const written = useRef(text);
  const setText = (text: string) => {
    written.current = text;
    setEntry((entry) => (entry.own && entry.text === text ? entry : { text, own: true }));
  };
  // A minus where nothing below zero is allowed stays to be seen, marked, until leaving clamps it.
  const below = !negativeAllowed(min) && /^\s*[-\u2212]/.test(text);
  const isInvalid = (invalid ?? field?.invalid ?? false) || refused || unreadable || below;
  const [focused, setFocused] = useState(false);
  // The last number this field reported: a different `value` came from outside.
  const emitted = useRef<number | null>(value);

  // Adopt values set from outside; while typing only one that is not what the
  // field itself just reported.
  useEffect(() => {
    if ((focused || unreadable) && value === emitted.current) return;
    emitted.current = value;
    setUnreadable(false);
    setText(value === null ? "" : write(value));
    // `write` is created anew on every render and reads only `decimals`,
    // `grouping` and `formats` - all are in the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, focused, unreadable, decimals, grouping, formats]);

  const commit = (next: number | null) => {
    if (next === null) {
      setText("");
      emitted.current = null;
      onChange(null);
      return;
    }
    const clamped = clampNumber(next, constraints);
    setText(write(clamped));
    emitted.current = clamped;
    // At a bound there is nothing new to report.
    if (clamped !== valueRef.current) onChange(clamped);
  };

  // Mirror the current state in a ref so that the hold repetition (the
  // setTimeout loop) never computes on stale closures.
  const entryRef = useRef(entry);
  // eslint-disable-next-line react-hooks/refs
  entryRef.current = entry;
  const valueRef = useRef(value);
  // eslint-disable-next-line react-hooks/refs
  valueRef.current = value;

  // The field's text without its own unit, as a pasted amount may carry it.
  const withoutUnits = (raw: string) =>
    [prefix, suffix].reduce<string>((left, unit) => {
      if (typeof unit !== "string" || unit === "") return left;
      if (left.startsWith(unit)) return left.slice(unit.length).trim();
      return left.endsWith(unit) ? left.slice(0, -unit.length).trim() : left;
    }, raw.trim());

  /* The text as the user left it. A group sign they brought in themselves is
     theirs to mean something with, and then so are all of them. */
  const typed = (given: string, brought = "") => {
    const before = entryRef.current;
    let start = 0;
    while (start < given.length && given[start] === before.text[start]) start++;
    let end = 0;
    while (end < given.length - start && given[given.length - 1 - end] === before.text[before.text.length - 1 - end]) end++;
    const inserted = brought + given.slice(start, given.length - end);
    // What the field wrote, come back by an undo or a corrected slip, and a paste that reads as grouped: the signs only group.
    if (given === written.current || (brought && read(given, false) !== null && read(given, false) === read(given, true))) return { text: given, own: true };
    return { text: given, own: before.own && separators.group !== "" && !inserted.includes(separators.group) };
  };

  // The text as it stood before an input method began to compose.
  const uncomposed = useRef<typeof entry | null>(null);

  const take = (input: HTMLInputElement) => {
    const wasPasted = pasted.current !== null;
    const brought = pasted.current ?? "";
    pasted.current = null;
    const given = narrow(wasPasted ? withoutUnits(input.value) : input.value);
    // The minus stays whatever `min` says: struck, "-5" would be 5.
    // Only the alphabet is judged here; the text stays as typed, so that no sign is rewritten under later ones.
    const next = typed(given, brought);
    const kept = filterInput(given, { decimals }, separators).length === given.length;
    if (wasPasted && (!kept || (!["", "-"].includes(given.trim()) && read(given, next.own) === null))) {
      /* A paste is kept as it came, marked: dropping or emptying it would
         lose what the user brought. */
      announce(wording.numberRefused, input);
      setEntry({ ...next, text: input.value });
      setUnreadable(true);
      return;
    }
    if (!kept) {
      /* A character the field cannot read refuses the whole edit: the field
         keeps its text instead of reading the rest as another value. */
      announce(wording.numberRefused, input);
      if (uncomposed.current) setEntry(uncomposed.current);
      setRefused(true);
      if (refusedTimer.current !== null) clearTimeout(refusedTimer.current);
      refusedTimer.current = setTimeout(() => setRefused(false), 1200);
      return;
    }
    setUnreadable(false);
    setRefused(false);
    setEntry(next);
    /* One contract for every route: what goes out is clamped. The text stays
       local so that typing does not stutter over it. */
    const parsed = read(given, next.own);
    const out = parsed === null ? null : clampNumber(parsed, constraints);
    emitted.current = out;
    onChange(out);
  };

  const readOnly = rest.readOnly;
  /* False where there is nothing left to do, which ends a held stepper. `held` is a repetition: at
     the bound it reports nothing again. */
  const stepBy = (direction: 1 | -1, factor = 1, held = false) => {
    if (disabled || readOnly) return false;
    const base = read(entryRef.current.text, entryRef.current.own) ?? valueRef.current ?? 0;
    const next = stepNumber(base, direction, step, factor, min);
    if (held && clampNumber(next, constraints) === base) return false;
    commit(next);
    return true;
  };
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if ((event.key !== "ArrowUp" && event.key !== "ArrowDown") || readOnly) return;
    event.preventDefault();
    stepBy(event.key === "ArrowUp" ? 1 : -1, event.shiftKey ? 10 : 1);
  };

  const hold = useHold(stepBy, 40, disabled || !!readOnly);

  // A unit given as text is read with the field, as its description.
  const describedBy =
    [rest["aria-describedby"] ?? field?.describedBy, textChars(prefix) ? `${unitId}-prefix` : "", textChars(suffix) ? `${unitId}-suffix` : ""]
      .filter(Boolean)
      .join(" ") || undefined;

  const current = read(text, entry.own) ?? value;
  const canIncrease = !disabled && !readOnly && (max === undefined || current === null || current < max);
  const canDecrease = !disabled && !readOnly && (min === undefined || current === null || current > min);

  const stepperButton = (direction: 1 | -1, allowed: boolean, label: string, glyph: ReactNode) => (
    <button
      type="button"
      tabIndex={-1}
      disabled={disabled || !allowed}
      aria-label={label}
      onPointerDown={(event) => {
        // Focus stays in the input field, no text selection while holding.
        event.preventDefault();
        if (event.button !== 0) return;
        hold.start(direction, event.shiftKey ? 10 : 1);
      }}
      // A click without a pointer press: a screen reader's or a switch's activation.
      onClick={(event) => {
        if (event.detail === 0) stepBy(direction, event.shiftKey ? 10 : 1);
      }}
      onPointerUp={hold.stop}
      onPointerLeave={hold.stop}
      onPointerCancel={hold.stop}
      onContextMenu={(event) => event.preventDefault()}
    >
      {glyph}
    </button>
  );

  return (
    <span
      className={cx(
        styles.wrapper,
        size === "sm" && styles.sm,
        isInvalid && styles.invalid,
        className,
      )}
      style={{ ...extentStyle(chars, { extra: textChars(prefix) + textChars(suffix) }), ...(chars !== undefined && chars < 6 && { "--_keep": chars }), ...style }}
    >
      {prefix && <span className={styles.adornment} id={`${unitId}-prefix`}>{prefix}</span>}
      {/* The plain number is posted, not the text the field shows in the reader's notation. */}
      <FormPost entries={[[name, posted(value, String, formValue)]]} disabled={disabled} form={props.form} />
      <input
        ref={mergeRefs(ref, formRef)}
        type="text"
        /* A minus key only the text keyboard has, where a negative value is
           allowed; `min={0}` brings back the number pad. */
        inputMode={negativeAllowed(min) ? "text" : decimalsAllowed(decimals) ? "decimal" : "numeric"}
        id={id ?? field?.id}
        disabled={disabled}
        aria-required={field?.required || undefined}
        aria-invalid={isInvalid || undefined}
        className={styles.input}
        value={text}
        onChange={(event) => {
          // An input method's text is read once it is composed; rewritten in between it would be typed twice.
          if ((event.nativeEvent as InputEvent).isComposing) setEntry(typed(event.target.value));
          else take(event.target);
        }}
        {...rest}
        onPaste={(event) => {
          rest.onPaste?.(event);
          pasted.current = event.defaultPrevented ? null : (event.clipboardData?.getData("text") ?? "");
          // The same text pasted over itself changes nothing, and must not count for the next key.
          setTimeout(() => (pasted.current = null));
        }}
        onCompositionStart={(event) => {
          rest.onCompositionStart?.(event);
          uncomposed.current = entryRef.current;
        }}
        onCompositionEnd={(event) => {
          rest.onCompositionEnd?.(event);
          take(event.currentTarget);
          uncomposed.current = null;
        }}
        /* After `rest`: `describedBy` already holds the caller's ids with the unit's. */
        aria-describedby={describedBy}
        /* After `rest` and composed with the caller's: replacing the commit on
           leaving would leave the field counting as focused for good. */
        onKeyDown={handleKeyDown}
        onFocus={(event) => {
          onFocus?.(event);
          setFocused(true);
        }}
        onBlur={(event) => {
          onBlur?.(event);
          setFocused(false);
          // Adopt the actual field content, not the state (which may be one render stale).
          const shown = event.currentTarget.value;
          // Passed through: a text that only writes the value is no edit, and must not round or clamp it.
          if (shown === (value === null ? "" : write(value))) return;
          // An unreadable paste or a dangling exponent stays to be corrected, not emptied.
          const next = read(shown, entryRef.current.own);
          if (shown.trim() !== "" && shown.trim() !== "-" && next === null) {
            setUnreadable(true);
            return;
          }
          setUnreadable(false);
          // What was last reported is only written out, not reported again.
          if ((next === null ? null : clampNumber(next, constraints)) === emitted.current) {
            setText(emitted.current === null ? "" : write(emitted.current));
            return;
          }
          commit(next);
        }}
      />
      {suffix && <span className={styles.adornment} id={`${unitId}-suffix`}>{suffix}</span>}
      <span className={styles.stepper}>
        {stepperButton(-1, canDecrease, wording.decreaseValue, <MinusGlyph />)}
        {stepperButton(1, canIncrease, wording.increaseValue, <PlusGlyph />)}
      </span>
    </span>
  );
}
