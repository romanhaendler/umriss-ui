import { useLayoutEffect, useRef, useState } from "react";
import type { InputHTMLAttributes, KeyboardEvent as ReactKeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { announce } from "../../lib/announce";
import { useHold } from "../../lib/useHold";
import { pad2, readTime, typedText } from "./time";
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
  /** A whole time was pasted: the caller fills every part. */
  onTime: (hour: string, minute: string, second: string) => void;
  /** Shown while the value is empty; an empty field then stays empty when focus passes through it. */
  placeholder?: string;
  /** The caller takes the empty text of an erased number and decides on leaving. Without it the field keeps the
      number to itself while erased, and it comes back when the field is left. */
  takesEmpty?: boolean;
  /** Attributes for the input element itself, under the field's own. */
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
}

/* How a field takes a digit, so that one typed in the hour can be handed on to the minute. */
const takers = new WeakMap<HTMLInputElement, (digit: string) => void>();

export function TimeField({ value, onValue, max, label, next, own, disabled = false, readOnly = false, invalid, required, onTime, placeholder, takesEmpty = false, inputProps }: TimeFieldProps) {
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

  /* What has been typed since the field gained focus: nothing, one digit that waits for a second, one that could
     only stand alone ("7" for minutes), or both. */
  const typed = useRef<"none" | "first" | "alone" | "both">("none");
  const before = useRef(shown);
  /* What was typed or pasted and is no time: the field is marked and the value is the one from before. A `text` stands
     in the field as it was typed; `open` while the next digit can still make "24" an hour 2 and a minute 4. */
  const [refusal, setRefusal] = useState<{ text: string | null; open: boolean; at: string } | null>(null);
  const refused = refusal && refusal.at === shown ? refusal : null;
  const text = refused?.text ?? shown;

  const refuse = (what: string | null, open = false) => {
    if (what !== null) give(before.current);
    setRefusal({ text: what, open, at: what !== null ? before.current : valueRef.current });
    if (!open) announce(wording.notATime, own?.current ?? null);
  };

  // On at once, not in a later frame: the next key may arrive before it.
  const moveOn = (value: string) => {
    flushSync(() => give(value));
    next?.current?.focus();
  };

  const digit = (key: string) => {
    if (refused?.text != null) {
      if (!refused.open || !next?.current) return;
      const [hour, minute] = refused.text;
      flushSync(() => setRefusal(null));
      moveOn(pad2(Number(hour)));
      // Each digit is committed before the next is read.
      flushSync(() => takers.get(next.current!)?.(minute!));
      takers.get(next.current)?.(key);
      return;
    }
    if (refused) setRefusal(null);
    switch (typed.current) {
      case "none":
        before.current = valueRef.current;
        if (Number(key) * 10 <= max) {
          typed.current = "first";
          give(key);
        } else {
          typed.current = "alone";
          moveOn(pad2(Number(key)));
        }
        break;
      case "first": {
        const both = valueRef.current.slice(-1) + key;
        typed.current = "both";
        if (Number(both) <= max) moveOn(both);
        else refuse(both, true);
        break;
      }
      // Only the last part is still here: "7" then "5" is 75, a digit after two is one too many.
      case "alone":
        refuse(valueRef.current.slice(-1) + key);
        break;
    }
  };

  const take = (char: string) => {
    if (/\d/.test(char)) digit(char);
    // A separator ends the number being typed; "24:" is no hour, and what follows it is not one either.
    else if (/[:.,h ]/i.test(char)) {
      if (refused?.open) refuse(refused.text);
      else if (typed.current === "first") {
        typed.current = "both";
        moveOn(pad2(Number(valueRef.current)));
      }
    }
  };

  useLayoutEffect(() => {
    if (own?.current) takers.set(own.current, take);
  });

  /* What an input method is still composing stands in the field, and is read once it is committed. */
  const [composing, setComposing] = useState<string | null>(null);
  const compose = (committed: string) => {
    let field = own?.current;
    for (const char of typedText(committed)) {
      flushSync(() => field && takers.get(field)?.(char));
      // The digits that follow a move belong to the field moved to.
      const at = field?.ownerDocument.activeElement;
      if (at instanceof HTMLInputElement && takers.has(at)) field = at;
    }
  };

  const step = (direction: 1 | -1) => {
    if (disabled || readOnly) return false;
    const current = Number.parseInt(valueRef.current, 10) || 0;
    typed.current = "none";
    setRefusal(null);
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
        aria-invalid={invalid || refused ? true : undefined}
        aria-required={required || undefined}
        disabled={disabled}
        readOnly={readOnly}
        className={styles.timeField}
        value={composing ?? text}
        onChange={(event) => {
          // The typed key is taken by itself, never by the caret or the
          // selection: a touch undoes the selection, and the field would
          // otherwise hold three digits or swallow the new one.
          const native = event.nativeEvent as InputEvent;
          if (native.isComposing) return setComposing(event.target.value);
          const data = typedText(native.data ?? event.target.value);
          const key = data.replace(/\D/g, "").slice(-1);
          if (native.inputType?.startsWith("delete") ?? data === "") {
            typed.current = "none";
            setRefusal(null);
            give(typedText(event.target.value).replace(/\D/g, "").slice(0, 2));
          } else take(key || data.slice(-1));
        }}
        onCompositionEnd={(event) => {
          setComposing(null);
          compose(event.data);
        }}
        onKeyDown={handleKeyDown}
        onPaste={(event) => {
          const pasted = event.clipboardData.getData("text");
          if (readOnly || pasted.trim() === "") return;
          event.preventDefault();
          typed.current = "none";
          setRefusal(null);
          const own = typedText(pasted).trim();
          if (/^\d{1,2}$/.test(own) && Number(own) <= max) return give(pad2(Number(own)));
          const time = readTime(pasted);
          if (time) onTime(pad2(time[0]), pad2(time[1]), pad2(time[2]));
          else refuse(null);
        }}
        onFocus={(event) => {
          typed.current = "none";
          setRefusal(null);
          event.target.select();
        }}
        // Pressed again in the field it stands in: typing starts over.
        onClick={() => {
          typed.current = "none";
        }}
        onBlur={(event) => {
          // Always clamp the actual content of the field, never the (possibly
          // not yet re-rendered) prop.
          setErased(false);
          // An erased number is not zero: it stays as it is, for the caller to decide.
          if (refused) {
            if (refused.open) refuse(refused.text);
            return;
          }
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
          <svg viewBox="0 0 10 6" width="0.625rem" height="0.375rem" aria-hidden="true">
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
          <svg viewBox="0 0 10 6" width="0.625rem" height="0.375rem" aria-hidden="true">
            <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </span>
    </span>
  );
}
