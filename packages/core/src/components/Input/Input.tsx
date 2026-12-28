import { useId, useRef, useState } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { cx } from "../../lib/cx";
import { activeIn } from "../../lib/activeIn";
import { isControlled, useFormReset } from "../../lib/useFieldValue";
import { mergeRefs } from "../../lib/mergeRefs";
import { warnDeprecated } from "../../lib/dev";
import { useFormField } from "../FormField";
import type { RefProp } from "../../lib/refProp";
import styles from "./Input.module.css";
import { useControlSize } from "../../lib/controlSize";
import { extentStyle, textChars } from "../../lib/extent";
import { useWording } from "../../lib/language";
import { CrossGlyph } from "../../lib/glyphs";

/** The props of `Input`: a native input's attributes, with `size` meaning the
    control's height. */
export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "value">, RefProp<HTMLInputElement> {
  /** The text; `null` and `undefined` mean empty. With it the field is
      controlled; `defaultValue` starts an uncontrolled one. */
  value?: string | null;
  /** Runs with the new text on every edit. `onChange` stays for the event -
      what `register` and Formik read. */
  onValueChange?: (value: string) => void;
  /** `sm` for a toolbar and dense forms, `md` otherwise.
      @default the size of a `ControlSizeProvider` around it, else `"md"` */
  size?: "sm" | "md";
  /** The width in characters - room for the value; the field adds its own
      padding, cross and a text `start` or `end` (an icon is not counted:
      `chars` makes room for it). Given, the field is that wide wherever it
      stands, and never wider than its place. Without it the field fills its
      place, and is 20 characters wide where the place asks - in a toolbar or a row. */
  chars?: number;
  /** Inside the frame before the value: a unit as text ("kg"), or an icon.
      Text is read with the field, as its description. */
  start?: ReactNode;
  /** Inside the frame after the value, after the cross: a unit as text ("%"),
      or an icon or an `IconButton`. Text is read with the field, as its
      description. */
  end?: ReactNode;
  /** Marks the field as invalid. `FormField` sets it itself as soon as it
      carries an `error` - by hand only necessary without `FormField`. */
  invalid?: boolean;
  /** Right-aligned tabular figures in Geist Mono, e.g. for key figures. */
  numeric?: boolean;
  /**
   * Shows a gently appearing cross where there is content, which clears the
   * field, controlled or not, and reports the empty text through
   * `onValueChange` and `onChange`.
   */
  clearable?: boolean;
  /** The old way to clear: called after the cross has cleared the field.
      @deprecated since 0.58 - use onValueChange. */
  onClear?: () => void;
}

/* The field always wears its wrapper (ADR-0041): the wrapper is what a place
   lays out and what carries the natural width - Firefox applies no size
   containment to the native input element itself. The class and the style go
   to the wrapper, ref and rest to the input. */
/** A one-line text field. `chars` sets its width in characters, `numeric`
    sets figures right-aligned and tabular, `clearable` offers a cross. Inside
    a `FormField` it takes the field's id, description and invalid state. */
export function Input(props: InputProps) {
  const { ref, size: ownSize, chars, invalid, numeric = false, clearable = false, onClear, start, end, className, style, id, disabled, onChange, onValueChange, value, "aria-describedby": callerDescribedBy, ...rest } = props;
  const size = useControlSize(ownSize);
  const field = useFormField();
  const wording = useWording();
  const slotId = useId();
  const isInvalid = invalid ?? field?.invalid ?? false;
  /* `undefined` and `null` read as empty: the field stays controlled once it was given a `value`. */
  const controlled = isControlled(props);
  const valueProps = controlled ? { value: value ?? "" } : {};
  /* An uncontrolled field's text lives in the input: the cross follows it through what the edits report. */
  const [typed, setTyped] = useState(String(rest.defaultValue ?? ""));
  const hasContent = (controlled ? String(value ?? "") : typed).length > 0;
  const inputRef = useRef<HTMLInputElement>(null);
  useFormReset(inputRef, () => setTyped(String(rest.defaultValue ?? "")));
  /* The cross does what typing the empty text would: the native value is set and `input` is dispatched, so that
     `onChange`, `onValueChange` and a form's listeners see it, and a controlled field is put back by React unless its owner follows. */
  const clear = () => {
    const input = inputRef.current;
    if (!input) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, "");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    if (onClear) {
      warnDeprecated("Input onClear", "onValueChange");
      onClear();
    }
  };
  const hasStart = start !== undefined && start !== null && start !== false && start !== "";
  const hasEnd = end !== undefined && end !== null && end !== false && end !== "";

  /* A hidden input is no field: it carries a value and nothing to see, and a
     wrapper around it would draw an empty frame. */
  if (rest.type === "hidden") return <input ref={ref} id={id} className={className} style={style} {...valueProps} {...rest} onChange={onChange} />;

  /* A text slot is read with the field, after what the caller and FormField say. */
  const describedBy =
    [callerDescribedBy ?? field?.describedBy, textChars(start) ? `${slotId}-start` : "", textChars(end) ? `${slotId}-end` : ""]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <span
      className={cx(
        styles.wrapper,
        size === "sm" && styles.wrapperSm,
        clearable && styles.wrapperClearable,
        hasStart && styles.wrapperStart,
        hasEnd && styles.wrapperEnd,
        isInvalid && styles.wrapperInvalid,
        className,
      )}
      style={{ ...extentStyle(chars, { extra: textChars(start) + textChars(end) }), ...(chars !== undefined && chars < 6 && { "--_keep": chars }), ...style }}
    >
      {hasStart && (
        <span className={cx(styles.slot, styles.slotStart)} id={`${slotId}-start`}>
          {start}
        </span>
      )}
      <input
        ref={mergeRefs(inputRef, ref)}
        id={id ?? field?.id}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-required={field?.required || undefined}
        aria-invalid={isInvalid || undefined}
        className={cx(styles.inner, numeric && styles.numeric)}
        {...valueProps}
        {...rest}
        /* Without a handler there is none to give React: its own warning for a controlled field with none stands. */
        onChange={
          onChange || onValueChange || (clearable && !controlled)
            ? (event) => {
                if (!controlled) setTyped(event.target.value);
                onChange?.(event);
                onValueChange?.(event.target.value);
              }
            : undefined
        }
      />
      {clearable && hasContent && !disabled && !rest.readOnly && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={wording.clearInput}
          className={styles.clear}
          onMouseDown={(event) => event.preventDefault() /* focus stays in the field */}
          onClick={(event) => {
            /* Pressed with the focus on it, the cross goes and would leave the focus on the body. */
            if (activeIn(event.currentTarget) === event.currentTarget) inputRef.current?.focus();
            clear();
          }}
        >
          <CrossGlyph />
        </button>
      )}
      {hasEnd && (
        <span className={cx(styles.slot, styles.slotEnd)} id={`${slotId}-end`}>
          {end}
        </span>
      )}
    </span>
  );
}
