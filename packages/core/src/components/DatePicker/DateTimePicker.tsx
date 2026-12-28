import { fieldBlur } from "../../lib/fieldBlur";
import { useShapeWarning, isDate } from "../../lib/useShapeWarning";
import { flushSync } from "react-dom";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { HTMLAttributes } from "react";
import { Button } from "../Button";
import { Popover } from "../Popover";
import { useFormField } from "../FormField";
import { useFieldValue, withoutFieldProps } from "../../lib/useFieldValue";
import { FormPost, isoWithOffset, posted, type FormPostProps } from "../../lib/FormPost";
import { Calendar, startOfMonth } from "./Calendar";
import { dstChoiceFor, resolveFields, pad2, truncateInstant } from "./time";
import type { DstStatus, DstChoice } from "./time";
import { RangeTrigger, usePicked, naturalChars } from "./RangeTrigger";
import { TimeField } from "./TimeField";
import { gridDay, zoneToday } from "./zoned";
import { clampDay, outside, useDayBounds } from "./bounds";
import { ZoneNote } from "./ZoneNote";
import { zoneFields } from "../../lib/zone";
import type { RefProp } from "../../lib/refProp";
import styles from "./DatePicker.module.css";
import { useControlSize } from "../../lib/controlSize";
import { useFormats, useLanguage, useWording } from "../../lib/language";
import { ClockGlyph } from "../../lib/glyphs";

/* ------------------------------------------------------------------ */
/* DateTimePicker                                                      */
/* ------------------------------------------------------------------ */

/**
 * The value contract: an exact instant (resolution "instant"), with seconds
 * depending on `withSeconds`. If the entered wall-clock time falls into a
 * change of daylight saving time, the instant handed out can deviate from it: a
 * skipped hour is pushed forward, and for a doubled hour the choice made in the
 * panel applies (the default being the earlier one). A value is reported only
 * with "Apply", "Now" or "Clear", not already on the click on a day.
 */
export interface DateTimePickerProps
  extends Omit<HTMLAttributes<HTMLButtonElement>, "onChange" | "defaultValue">, RefProp<HTMLButtonElement>, FormPostProps<Date> {
  /** The instant; `null` means none. The panel reads and sets its day and
      wall clock in the formats' zone (the reader's, unless the application names one). */
  value?: Date | null;
  /** Uncontrolled: the value to start at.
      @default null */
  defaultValue?: Date | null;
  /** Runs only on completion - "Apply", "Now" or "Clear" - and not already on
      the click on a day: a day without a time would be a half-set value here,
      and a half value is no value. */
  onValueChange?: (date: Date | null) => void;
  /** Runs on every complete change made in the open panel before it is applied -
      a day picked, a time typed - with `null` where there is none. Escape hands
      back what the panel opened with. For a caller that keeps a draft. */
  onDraftChange?: (date: Date | null) => void;
  /** Show the seconds field. */
  withSeconds?: boolean;
  /** What stands in the empty field. */
  placeholder?: string;
  /** Locks the field and the panel. */
  disabled?: boolean;
  /** `sm` for a toolbar and dense forms, `md` otherwise.
      @default the size of a `ControlSizeProvider` around it, else `"md"` */
  size?: "sm" | "md";
  /** The width in characters - room for the value; the field adds its own
      padding, glyph and cross. Given, the field is that wide wherever it
      stands, and never wider than its place. Without it the field fills its
      place, and where the place asks - in a toolbar or a row - it is as wide
      as its longest value in the formats in use, so a date never truncates. */
  chars?: number;
  /** Marks the field as invalid. `FormField` sets it itself as soon as it
      carries an `error` - by hand only necessary without `FormField`. */
  invalid?: boolean;
  /** Shows a cross where a value is set, which fades in on hover/focus and
      clears the value, and the open panel offers Clear. Without it
      no way to empty the value is offered. */
  clearable?: boolean;
  /** The earliest day the picker offers, inclusive. Only its calendar day counts - in the formats' zone, when one is named - not its time of day. A value given outside is shown as given. */
  min?: Date;
  /** The latest day the picker offers, inclusive; read as `min` is. */
  max?: Date;
}

/** A date and a time of day in one field, with a calendar panel. The value is
    an exact instant and is reported only on "Apply", "Now" or "Clear"; the
    missing and doubled hours of a daylight-saving change are asked about, not
    guessed. */
export function DateTimePicker(props: DateTimePickerProps) {
  const {
    ref,
    withSeconds = false,
    placeholder,
    disabled = false,
    size: ownSize,
    chars,
    invalid,
    clearable = false,
    min,
    max,
    className,
    name,
    formValue,
    onDraftChange,
    ...fieldRest
  } = props;
  // The field's own props are read from `props` by `useFieldValue`; none of them reaches the element.
  const rest = withoutFieldProps(fieldRest);
  const [valueGiven, report, , formRef] = useFieldValue<Date | null>("DateTimePicker", props, null);
  const [picked, onChange] = usePicked(valueGiven, report);
  const value = isDate(valueGiven) ? valueGiven : null;
  useShapeWarning("DateTimePicker", "value", valueGiven != null && !isDate(valueGiven), "a Date or null");
  const size = useControlSize(ownSize);
  const field = useFormField();
  const wording = useWording();
  const formats = useFormats();
  // The width is measured with the real formats: it is the same on a server and in the browser, even while the instants are still empty.
  const measure = useLanguage().formats;
  const placeholderText = placeholder ?? wording.dateTimePlaceholder;
  const isInvalid = invalid ?? field?.invalid ?? false;
  const { timeZone } = formats;
  const bounds = useDayBounds(min, max);

  const [open, setOpen] = useState(false);
  // Disabled with its panel open: forgotten, or the panel would come back with the field.
  if (open && disabled) setOpen(false);
  const [view, setView] = useState<Date>(() => startOfMonth(value ? gridDay(value, timeZone) : zoneToday(timeZone)));
  const [active, setActive] = useState<Date>(() => (value ? gridDay(value, timeZone) : zoneToday(timeZone)));
  const [day, setDay] = useState<Date | null>(() => (value ? gridDay(value, timeZone) : null));
  const [hour, setHour] = useState("00");
  const [minute, setMinute] = useState("00");
  const [second, setSecond] = useState("00");
  const [dstChoice, setDstChoice] = useState<DstChoice>("earlier");

  const triggerRef = useRef<HTMLButtonElement>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const hourRef = useRef<HTMLInputElement>(null);
  const minuteRef = useRef<HTMLInputElement>(null);
  const secondRef = useRef<HTMLInputElement>(null);
  const panelId = useId();

  /* Whether the panel's day or time was changed, and the value it opened with. */
  const changed = useRef(false);
  const openedWith = useRef(value);

  const openPanel = () => {
    changed.current = false;
    openedWith.current = value;
    const start = value ? gridDay(value, timeZone) : zoneToday(timeZone);
    const shownDay = clampDay(start, bounds);
    const clock = value ? zoneFields(value, timeZone) : null;
    setView(startOfMonth(shownDay));
    setActive(shownDay);
    setDay(value ? start : null);
    setHour(pad2(clock?.hours ?? 0));
    setMinute(pad2(clock?.minutes ?? 0));
    setSecond(pad2(withSeconds ? (clock?.seconds ?? 0) : 0));
    /* Not simply "earlier": a value that is the later occurrence of a doubled
       hour must remain so on reopening, otherwise the next "Apply" shifts it by
       an hour. */
    setDstChoice(value ? dstChoiceFor(value, timeZone) : "earlier");
    setOpen(true);
  };

  const closePanel = (refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus({ preventScroll: true });
  };

  const status: DstStatus | null = useMemo(() => {
    if (!day) return null;
    return resolveFields(day, { hour, minute, second }, withSeconds, timeZone);
  }, [day, hour, minute, second, withSeconds, timeZone]);

  const result: Date | null = useMemo(() => {
    if (!status) return null;
    if (status.kind === "ambiguous") return dstChoice === "earlier" ? status.earlier : status.later;
    return status.date;
  }, [status, dstChoice]);

  const fillTime = (h: string, m: string, s: string) => {
    changed.current = true;
    setHour(h);
    setMinute(m);
    setSecond(withSeconds ? s : "00");
  };

  const draft = useRef(onDraftChange);
  useLayoutEffect(() => {
    draft.current = onDraftChange;
  });
  useLayoutEffect(() => {
    if (changed.current) draft.current?.(result);
  }, [result]);

  const apply = () => {
    if (!result) return;
    onChange(result);
    closePanel();
  };

  /* "Now" is an exact instant and has nothing to resolve: it must not run
     through the wall-clock fields, or the second 02:30 of a daylight-saving
     change would come out as the first. */
  const now = () => {
    onChange(truncateInstant(new Date(), withSeconds));
    closePanel();
  };

  return (
    <>
      {/* ISO 8601 with the offset the formats' zone has at that instant. */}
      <FormPost entries={[[name, posted(value, (date) => isoWithOffset(date, timeZone), formValue)]]} disabled={disabled} form={props.form} />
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
        display={value && formats.dateTime(value, withSeconds)}
        icon={
          <ClockGlyph className={styles.icon} />
        }
        placeholder={placeholderText}
        onClear={() => {
          onChange(null);
          if (open) closePanel(false);
        }}
        ariaLabel={wording.dateTimeClear}
        chars={chars}
        natural={naturalChars((sample) => measure.dateTime(sample, withSeconds).length, placeholderText)}
      />
      <Popover
        onBlur={(event) => fieldBlur(event, rest.onBlur, wrapRef)}
        open={open}
        onOpenChange={(isOpen, reason) => {
          if (isOpen) return;
          if (reason === "escape" && changed.current) onDraftChange?.(openedWith.current);
          setOpen(false);
        }}
        anchorRef={triggerRef}
        insideRefs={[wrapRef]}
        role="dialog"
        /* Named after its field; the wording's name where the field has none. */
        aria-label={rest["aria-label"] || field ? undefined : wording.dateTimePanel}
        id={panelId}
        className={styles.panel}
        closeOnTabOut
      >
          <div>
            <Calendar
              autoFocus
              view={view}
              onView={setView}
              active={active}
              onActive={setActive}
              value={day}
              bounds={bounds}
              onPick={(chosen) => {
                changed.current = true;
                flushSync(() => {
                  setDay(chosen);
                  setActive(chosen);
                // The choice between two identical wall-clock times holds for
                // exactly one day; another day must be asked afresh.
                  setDstChoice("earlier");
                });
                // After choosing the day, straight on to the time - at once, so that no typed key is lost.
                hourRef.current?.focus();
              }}
            />

            {/* Enter applies, as in the DateTimeRangePicker: four pickers, one
                way of operating. */}
            <div
              className={styles.timeRow}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  apply();
                }
              }}
            >
              <span className={styles.timeLabel}>{wording.timeOfDay}</span>
              <div className={styles.timeGroup}>
                <TimeField onTime={fillTime} own={hourRef} value={hour} onValue={(next) => { changed.current = true; setHour(next); }} max={23} label={wording.hour} next={minuteRef} />
                <span className={styles.timeSeparator}>:</span>
                <TimeField onTime={fillTime} own={minuteRef} value={minute} onValue={(next) => { changed.current = true; setMinute(next); }} max={59} label={wording.minute} next={withSeconds ? secondRef : undefined} />
                {withSeconds && (
                  <>
                    <span className={styles.timeSeparator}>:</span>
                    <TimeField onTime={fillTime} own={secondRef} value={second} onValue={(next) => { changed.current = true; setSecond(next); }} max={59} label={wording.second} />
                  </>
                )}
              </div>
            </div>

            {status?.kind === "missing" && (
              <p className={styles.dstHint}>
                {wording.timeMissingHint(formats.time(status.date, withSeconds))}
              </p>
            )}

            {status?.kind === "ambiguous" && (
              <div className={styles.dstChoice}>
                <p role="status" className={styles.dstHint}>
                  {wording.timeAmbiguousHint}
                </p>
                <div className={styles.dstButtons}>
                  <Button
                    size="sm"
                    variant={dstChoice === "earlier" ? "primary" : "secondary"}
                    aria-pressed={dstChoice === "earlier"}
                    onClick={() => { changed.current = true; setDstChoice("earlier"); }}
                  >
                    {wording.timeEarlier(formats.offset(status.earlier))}
                  </Button>
                  <Button
                    size="sm"
                    variant={dstChoice === "later" ? "primary" : "secondary"}
                    aria-pressed={dstChoice === "later"}
                    onClick={() => { changed.current = true; setDstChoice("later"); }}
                  >
                    {wording.timeLater(formats.offset(status.later))}
                  </Button>
                </div>
              </div>
            )}

            <div className={styles.foot}>
              <div className={styles.footLeft}>
                <Button size="sm" variant="ghost" className={styles.hangStart} disabled={outside(zoneToday(timeZone), bounds)} onClick={now}>
                  {wording.now}
                </Button>
                {clearable && value && (
                  <Button size="sm" variant="ghost" onClick={() => { onChange(null); closePanel(); }}>
                    {wording.clear}
                  </Button>
                )}
              </div>
              <ZoneNote />
              <Button size="sm" variant="primary" disabled={!result} onClick={apply}>
                {wording.apply}
              </Button>
            </div>
          </div>
      </Popover>
    </>
  );
}
