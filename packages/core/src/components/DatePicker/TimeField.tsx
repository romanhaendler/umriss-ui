import { useRef, useState } from "react";
import type { InputHTMLAttributes, KeyboardEvent as ReactKeyboardEvent } from "react";
import { useHold } from "../../lib/useHold";
import { pad2 } from "./time";
import styles from "./DatePicker.module.css";
import { useWording } from "../../lib/language";

/* ------------------------------------------------------------------ */
/* The time field: two digits, types itself onwards, the arrows count  */
/* ------------------------------------------------------------------ */

export interface TimeFieldProps {
  value: string;
  onValue: (value: string) => void;
  max: number;
  label: string;
  next?: React.RefObject<HTMLInputElement | null>;
  own?: React.RefObject<HTMLInputElement | null>;
  disabled?: boolean;
  /** The number stays: no typing, counting or pasting. */
  readOnly?: boolean;
  /** For each spinbutton of a field that is invalid or required. */
  invalid?: boolean;
  required?: boolean;
  /** Which number of a pasted "14:30" the field takes: the hour's is the first, the minute's and second's the last. */
  pasteTakes?: "first" | "last";
  /** Shown while the value is empty; an empty field then stays empty when focus passes through it. */
  placeholder?: string;
  /** The caller takes the empty text of an erased number and decides on leaving. Without it the field keeps the
      number to itself while erased, and it comes back when the field is left. */
  takesEmpty?: boolean;
  /** Attributes for the input element itself, under the field's own. */
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
}

export function TimeField({ value, onValue, max, label, next, own, disabled = false, readOnly = false, invalid, required, pasteTakes = "last", placeholder, takesEmpty = false, inputProps }: TimeFieldProps) {
  const wording = useWording();
  const [erased, setErased] = useState(false);
  const shown = erased ? "" : value;
  const give = (next: string) => {
    const kept = next === "" && !takesEmpty;
    setErased(kept);
    if (!kept) onValue(next);
  };
  // The ref mirrors the current value, so that the hold repetition never
  // calculates on stale closures.
  const valueRef = useRef(shown);
  /* Intentional: the mirror must already stand during the render, so that the
     hold repetition never calculates on a stale closure. */
  // eslint-disable-next-line react-hooks/refs
  valueRef.current = shown;

  // True until the first digit after the field gained focus has been typed.
  const fresh = useRef(true);

  const step = (direction: 1 | -1) => {
    if (disabled || readOnly) return false;
    const current = Number.parseInt(valueRef.current, 10) || 0;
    give(pad2((current + direction + max + 1) % (max + 1)));
    return true;
  };
  const hold = useHold(step, 60, disabled || readOnly);
  const startHolding = (direction: 1 | -1) => {
    hold.start(direction);
    own?.current?.focus();
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if ((event.key !== "ArrowUp" && event.key !== "ArrowDown") || readOnly) return;
    event.preventDefault();
    step(event.key === "ArrowUp" ? 1 : -1);
  };

  return (
    <span className={styles.timeFieldWrap}>
      <input
        {...inputProps}
        ref={own}
        placeholder={placeholder}
        type="text"
        inputMode="numeric"
        role="spinbutton"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        // An empty field has no number; 0 would be read as midnight.
        aria-valuenow={shown === "" ? undefined : Number.parseInt(shown, 10) || 0}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        disabled={disabled}
        readOnly={readOnly}
        className={styles.timeField}
        value={shown}
        onChange={(event) => {
          // The typed digit is taken by itself, never by the caret or the
          // selection: a touch undoes the selection, and the field would
          // otherwise hold three digits or swallow the new one.
          const native = event.nativeEvent as InputEvent;
          const typed = (native.data ?? event.target.value).replace(/\D/g, "").slice(-1);
          const deleting = native.inputType?.startsWith("delete") ?? typed === "";
          let digits: string;
          if (deleting || typed === "") digits = event.target.value.replace(/\D/g, "").slice(0, 2);
          else if (fresh.current || valueRef.current.length !== 1) digits = typed;
          else digits = valueRef.current + typed;
          fresh.current = digits.length === 2;
          give(digits);
          // On to the next field only after the commit - a synchronous change of
          // focus would fire onBlur with a stale value.
          if (digits.length === 2 && next?.current) {
            const target = next.current;
            requestAnimationFrame(() => target.focus());
          }
        }}
        onKeyDown={handleKeyDown}
        onPaste={(event) => {
          /* "30", "14" or "14:30": the field takes its own number of what was pasted, clamped. */
          const numbers = event.clipboardData.getData("text").match(/\d+/g);
          if (!numbers || readOnly) return;
          event.preventDefault();
          fresh.current = true;
          give(pad2(Math.min(max, Number.parseInt((pasteTakes === "first" ? numbers[0] : numbers.at(-1))!, 10))));
        }}
        onFocus={(event) => {
          fresh.current = true;
          event.target.select();
        }}
        onBlur={(event) => {
          // Always clamp the actual content of the field, never the (possibly
          // not yet re-rendered) prop.
          setErased(false);
          // An erased number is not zero: it stays as it is, for the caller to decide.
          if (readOnly || event.currentTarget.value === "") return;
          give(pad2(Math.min(max, Number.parseInt(event.currentTarget.value, 10) || 0)));
        }}
      />
      <span className={styles.timeStepper}>
        <button
          type="button"
          tabIndex={-1}
          aria-label={wording.timeFieldIncrease(label)}
          disabled={disabled || readOnly}
          onPointerDown={(event) => {
            event.preventDefault();
            if (event.button !== 0) return;
            startHolding(1);
          }}
          // A click without a pointer press: a screen reader's or a switch's activation.
          onClick={(event) => {
            if (event.detail === 0) step(1);
          }}
          onPointerUp={hold.stop}
          onPointerLeave={hold.stop}
          onPointerCancel={hold.stop}
          onContextMenu={(event) => event.preventDefault()}
        >
          <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true">
            <path d="M1 5l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label={wording.timeFieldDecrease(label)}
          disabled={disabled || readOnly}
          onPointerDown={(event) => {
            event.preventDefault();
            if (event.button !== 0) return;
            startHolding(-1);
          }}
          // A click without a pointer press: a screen reader's or a switch's activation.
          onClick={(event) => {
            if (event.detail === 0) step(-1);
          }}
          onPointerUp={hold.stop}
          onPointerLeave={hold.stop}
          onPointerCancel={hold.stop}
          onContextMenu={(event) => event.preventDefault()}
        >
          <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true">
            <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </span>
    </span>
  );
}
