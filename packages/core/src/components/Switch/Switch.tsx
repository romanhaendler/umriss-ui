import { useId } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { cx } from "../../lib/cx";
import { useFormField } from "../FormField";
import type { RefProp } from "../../lib/refProp";
import styles from "./Switch.module.css";
import { useControlSize } from "../../lib/controlSize";

/** The props of `Switch`: a native checkbox's attributes and its label. */
export interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size" | "role" | "readOnly">, RefProp<HTMLInputElement> {
  /** Label to the right of the switch. */
  label?: ReactNode;
  /** `sm` for a toolbar and dense forms, `md` otherwise.
      @default the size of a `ControlSizeProvider` around it, else `"md"` */
  size?: "sm" | "md";
  /** Marks the switch as invalid. `FormField` sets it itself as soon as it
      carries an `error` - by hand only necessary without `FormField`. */
  invalid?: boolean;
  /** Runs with the new state on every click. `onChange` stays for the
      event - what `register` and Formik read. */
  onCheckedChange?: (checked: boolean) => void;
}

/* A switch is a checkbox that says "on" instead of "ticked": the same native
   input element, so Space, the label, a form and `register()` come from the
   platform, and `role="switch"` tells a screen reader which of the two it is.
   It takes effect at once - where a choice waits for a Save button, the
   checkbox is the honest control. The construction is the checkbox's, and so
   is the pass-through: the class on the label, ref and rest on the input. */
/** An on/off switch that takes effect at once - a native checkbox with
    `role="switch"`. Where the choice waits for a Save button, use `Checkbox`. */
export function Switch({ ref, label, size: ownSize, invalid, className, style, id, onChange, onCheckedChange, ...rest }: SwitchProps) {
  const size = useControlSize(ownSize);
  const field = useFormField();
  const inputId = id ?? field?.id;
  const isInvalid = invalid ?? field?.invalid ?? false;
  /* Inside a FormField the input has two labels, its own and the field's, and
     a screen reader would read both joined. The switch's own words name it. */
  const labelId = useId();
  const ownName = field && label && !rest["aria-label"] && !rest["aria-labelledby"] ? labelId : undefined;

  return (
    <label className={cx(styles.wrapper, size === "sm" && styles.sm, field && styles.field, className)} style={style} htmlFor={inputId}>
      <input
        ref={ref}
        type="checkbox"
        id={inputId}
        aria-describedby={rest["aria-describedby"] ?? field?.describedBy}
        aria-required={field?.required || undefined}
        aria-invalid={isInvalid || undefined}
        aria-labelledby={ownName}
        className={cx(styles.input, isInvalid && styles.invalid)}
        {...rest}
        /* Without a handler there is none to give React: its own warning for a controlled field with none stands. */
        onChange={
          onChange || onCheckedChange
            ? (event) => {
                onChange?.(event);
                onCheckedChange?.(event.target.checked);
              }
            : undefined
        }
        /* After `rest`: the role is what the control is. */
        role="switch"
      />
      <span className={styles.track} aria-hidden="true">
        <span className={styles.thumb} />
      </span>
      {label && (
        <span id={labelId} className={styles.label}>
          {label}
        </span>
      )}
    </label>
  );
}
