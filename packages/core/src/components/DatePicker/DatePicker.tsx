import { announce } from "../../lib/announce";
import { fieldBlur } from "../../lib/fieldBlur";
import { activeIn } from "../../lib/activeIn";
import { useShapeWarning, isDate } from "../../lib/useShapeWarning";
import { useId, useRef, useState } from "react";
import type { HTMLAttributes } from "react";
import { Button } from "../Button";
import { Input } from "../Input";
import { readTypedDate, sampleDate } from "./typed";
import { Popover } from "../Popover";
import { useFormField } from "../FormField";
import { useFieldValue, withoutFieldProps } from "../../lib/useFieldValue";
import { FormPost, isoDay, posted, type FormPostProps } from "../../lib/FormPost";
import { Calendar, startOfMonth } from "./Calendar";
import { dayStart, dayShown, gridDay, zoneToday } from "./zoned";
import { clampDay, outside, useDayBounds } from "./bounds";
import { ZoneNote, useMidnightWarning } from "./ZoneNote";
import { RangeTrigger, usePicked, naturalChars } from "./RangeTrigger";
import type { RefProp } from "../../lib/refProp";
import styles from "./DatePicker.module.css";
import { useControlSize } from "../../lib/controlSize";
import { useFormats, useLanguage, useWording } from "../../lib/language";
import { CalendarGlyph } from "../../lib/glyphs";


/**
 * The value contract: every way - the grid, "Today", clearing - hands out
 * midnight in the formats' zone (the reader's, unless the application names
 * one; resolution "day"). There is no path that delivers a time of day along
 * with it.
 */
export interface DatePickerProps
  extends Omit<HTMLAttributes<HTMLButtonElement>, "onChange" | "defaultValue">, RefProp<HTMLButtonElement>, FormPostProps<Date> {
  /** The day, as a `Date` on midnight in the formats' zone (the reader's, unless the application names one); `null` means none. */
  value?: Date | null;
  /** Uncontrolled: the value to start at.
      @default null */
  defaultValue?: Date | null;
  /** Runs as soon as a day is settled - on a click in the grid, on "Today" and
      on clearing (`null`). Every one of these ways hands out
      midnight in the formats' zone; there is none that delivers a time along with it. */
  onValueChange?: (date: Date | null) => void;
  /** What stands in the empty field. */
  placeholder?: string;
  /** Locks the field and the panel. */
  disabled?: boolean;
  /** Marks the field as invalid. `FormField` sets it itself as soon as it
      carries an `error` - by hand only necessary without `FormField`. */
  invalid?: boolean;
  /** `sm` for a toolbar and dense forms, `md` otherwise.
      @default the size of a `ControlSizeProvider` around it, else `"md"` */
  size?: "sm" | "md";
  /** The width in characters - room for the value; the field adds its own
      padding, glyph and cross. Given, the field is that wide wherever it
      stands, and never wider than its place. Without it the field fills its
      place, and where the place asks - in a toolbar or a row - it is as wide
      as its longest value in the formats in use, so a date never truncates. */
  chars?: number;
  /** Shows a cross where a value is set, which fades in on hover/focus and
      clears the value, and the open panel offers Clear. Without it
      no way to empty the value is offered. */
  clearable?: boolean;
  /** The earliest day the picker offers, inclusive. Only its calendar day counts - in the formats' zone, when one is named - not its time of day. A value given outside is shown as given. */
  min?: Date;
  /** The latest day the picker offers, inclusive; read as `min` is. */
  max?: Date;
}

/** A date selection with a calendar panel; weeks begin on the formats' first day, Monday by default. The panel's
    foot takes a typed date, read in the order the formats in use write one. */
export function DatePicker(props: DatePickerProps) {
  const {
    ref,
    placeholder,
    disabled = false,
    invalid,
    size: ownSize,
    chars,
    clearable = false,
    min,
    max,
    className,
    name,
    formValue,
    ...fieldRest
  } = props;
  // The field's own props are read from `props` by `useFieldValue`; none of them reaches the element.
  const rest = withoutFieldProps(fieldRest);
  const [valueGiven, report, , formRef] = useFieldValue<Date | null>("DatePicker", props, null);
  const [picked, onChange] = usePicked(valueGiven, report);
  const value = isDate(valueGiven) ? valueGiven : null;
  useShapeWarning("DatePicker", "value", valueGiven != null && !isDate(valueGiven), "a Date or null");
  const size = useControlSize(ownSize);
  const field = useFormField();
  const wording = useWording();
  const formats = useFormats();
  // The width is measured with the real formats: it is the same on a server and in the browser, even while the instants are still empty.
  const measure = useLanguage().formats;
  const placeholderText = placeholder ?? wording.datePlaceholder;
  const isInvalid = invalid ?? field?.invalid ?? false;
  const { timeZone } = formats;
  const bounds = useDayBounds(min, max);
  useMidnightWarning([value]);
  // The grid works on the zone's calendar days; the value is one of them.
  const day = value && gridDay(value, timeZone);
  const today = zoneToday(timeZone);

  const [open, setOpen] = useState(false);
  // Disabled with its panel open: forgotten, or the panel would come back with the field.
  if (open && disabled) setOpen(false);
  const [view, setView] = useState<Date>(() => startOfMonth(day ?? today));
  const [active, setActive] = useState<Date>(() => day ?? today);
  const [typed, setTyped] = useState("");
  const [notADate, setNotADate] = useState(false);
  const typedRef = useRef<HTMLInputElement>(null);
  // The focus goes from the typed field to the month's or the year's list.
  const toList = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const panelId = useId();
  const typedDate = readTypedDate(typed, formats, today);
  /* The allowed date in the typed field that nothing has taken yet: leaving takes it, Escape drops it. */
  const pending = useRef<Date | null>(null);
  /* Whether typing has moved the calendar, which a text that turns out wrong then puts back. */
  const followed = useRef(false);

  /* What the typed text is refused with, and whether it is one no date can be taken from. */
  const refusal = typedDate
    ? wording.dateOutOfRange(
        bounds.min && formats.date(dayShown(bounds.min, timeZone)),
        bounds.max && formats.date(dayShown(bounds.max, timeZone)),
      )
    : wording.notADate;
  const unreadable = typed.trim() !== "" && (!typedDate || outside(typedDate, bounds));

  const openPanel = () => {
    pending.current = null;
    followed.current = false;
    // Asked now: the field may have stood since yesterday.
    const start = clampDay(day ?? zoneToday(timeZone), bounds);
    setView(startOfMonth(start));
    setActive(start);
    setTyped("");
    setNotADate(false);
    setOpen(true);
  };

  const closePanel = (refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus({ preventScroll: true });
  };

  const type = (text: string) => {
    setTyped(text);
    setNotADate(false);
    const date = readTypedDate(text, formats, zoneToday(timeZone));
    const allowed = date && !outside(date, bounds) ? date : null;
    pending.current = allowed;
    // The calendar follows a year of four digits only: "20" on the way to "2027" is not the year 2020.
    const shown = allowed && /\d{4}(\D|$)|^\d{8}$/.test(text.trim()) ? allowed : null;
    if (!shown && !followed.current) return;
    followed.current = !!shown;
    const target = shown ?? clampDay(day ?? zoneToday(timeZone), bounds);
    setView(startOfMonth(target));
    setActive(target);
  };

  const take = () => {
    const date = pending.current;
    pending.current = null;
    if (date) onChange(dayStart(date, timeZone));
  };

  const choose = (picked: Date) => {
    pending.current = null;
    onChange(dayStart(picked, timeZone));
    closePanel();
  };

  return (
    <>
      {/* `YYYY-MM-DD` of the day in the formats' zone. */}
      <FormPost entries={[[name, posted(value, (date) => isoDay(date, timeZone), formValue)]]} disabled={disabled} form={props.form} />
      <RangeTrigger
        rootRef={ref}
        formRef={formRef}
        root={rest}
        className={className}
        wrapRef={wrapRef}
        triggerRef={triggerRef}
        panel={{ id: panelId, open, picked, onToggle: () => (open ? setOpen(false) : openPanel()) }}
        field={field}
        state={{ disabled, invalid: isInvalid, clearable, size }}
        hasValue={!!value}
        display={value && formats.date(value)}
        icon={
          <CalendarGlyph className={styles.icon} />
        }
        placeholder={placeholderText}
        onClear={() => {
          pending.current = null;
          onChange(null);
          if (open) closePanel(false);
        }}
        ariaLabel={wording.dateClear}
        chars={chars}
        natural={naturalChars((sample) => measure.date(sample).length, placeholderText)}
      />
      <Popover
        onBlur={(event) => fieldBlur(event, rest.onBlur, wrapRef)}
        open={open}
        onOpenChange={(isOpen, reason) => {
          if (isOpen) return;
          if (reason === "escape") pending.current = null;
          else {
            take();
            // The panel takes the text with it: said, since nothing is left to mark.
            if (unreadable) announce(refusal, triggerRef.current);
          }
          setOpen(false);
        }}
        anchorRef={triggerRef}
        insideRefs={[wrapRef]}
        role="dialog"
        /* Named after its field; the wording's name where the field has none. */
        aria-label={rest["aria-label"] || field ? undefined : wording.datePanel}
        id={panelId}
        className={styles.panel}
        closeOnTabOut
      >
          <div
            /* A press on a day or "Today" leaves the focus in the typed field: taken on the way, the typed date
               would be reported before the chosen one, and the foot's keys would move under the pointer. */
            onMouseDownCapture={(event) => {
              const typedHasFocus = activeIn(event.currentTarget) === typedRef.current;
              if (!typedHasFocus) return;
              if ((event.target as Element).closest("button")) event.preventDefault();
              // The month and the year need the focus for their list, and take it on the press itself.
              else if ((event.target as Element).closest("select")) toList.current = true;
            }}
          >
            <Calendar
              autoFocus
              view={view}
              onView={setView}
              active={active}
              onActive={setActive}
              value={day}
              bounds={bounds}
              onPick={choose}
              onDigit={(digit) => {
                type(digit);
                typedRef.current?.focus();
              }}
            />
            <div className={styles.foot}>
              <Input
                ref={typedRef}
                size="sm"
                className={styles.typed}
                aria-label={wording.typeDate}
                placeholder={sampleDate(formats)}
                autoComplete="off"
                invalid={notADate}
                value={typed}
                onBlur={() => {
                  if (toList.current) toList.current = false;
                  else take();
                }}
                onChange={(event) => type(event.target.value)}
                onKeyDown={(event) => {
                  // Marked when the focus goes on, not on every blur: a click on a day must not move the day.
                  if (event.key === "Tab" && unreadable) setNotADate(true);
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  const date = readTypedDate(typed, formats, zoneToday(timeZone));
                  if (date && !outside(date, bounds)) choose(date);
                  else setNotADate(true);
                }}
              />
              {notADate && (
                <p role="alert" className={styles.typedError}>
                  {refusal}
                </p>
              )}
              <Button
                size="sm"
                variant="ghost"
                // Last in the foot, it ends on the inset, as Clear does.
                className={clearable && value ? undefined : styles.hangEnd}
                disabled={outside(today, bounds)}
                onClick={() => choose(zoneToday(timeZone))}
              >
                {wording.today}
              </Button>
              <ZoneNote />
              {clearable && value && (
                <Button size="sm" variant="ghost" className={styles.hangEnd} onClick={() => { pending.current = null; onChange(null); closePanel(); }}>
                  {wording.clear}
                </Button>
              )}
            </div>
          </div>
      </Popover>
    </>
  );
}
