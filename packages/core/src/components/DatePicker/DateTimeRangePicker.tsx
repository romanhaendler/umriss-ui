import { fieldBlur } from "../../lib/fieldBlur";
import { activeIn } from "../../lib/activeIn";
import { useShapeWarning, isDate } from "../../lib/useShapeWarning";
import { flushSync } from "react-dom";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { HTMLAttributes } from "react";
import { cx } from "../../lib/cx";
import { Button } from "../Button";
import { Popover } from "../Popover";
import { Checkbox } from "../Checkbox";
import { useFormField } from "../FormField";
import { useFieldValue, withoutFieldProps } from "../../lib/useFieldValue";
import { FormPost, isoWithOffset, rangeEntries, type FormPostRangeProps } from "../../lib/FormPost";
import { startOfMonth, sameDay, dayOnly } from "./Calendar";
import { rangeDays, defaultPresets } from "./range";
import { useNarrow } from "./useNarrow";
import { MonthPair, PresetColumn } from "./RangePanel";
import { RangeTrigger, usePicked, naturalChars } from "./RangeTrigger";
import type { DateRange, RangePreset } from "./range";
import { dstChoiceFor, resolveFields, pad2 } from "./time";
import type { DstStatus, DstChoice } from "./time";
import { TimeField } from "./TimeField";
import { dayShown, gridDay, spanDate, zoneToday } from "./zoned";
import { clampDay, presetDays, useDayBounds } from "./bounds";
import { ZoneNote } from "./ZoneNote";
import { zoneFields } from "../../lib/zone";
import { formatDuration } from "../../lib/duration";
import { rangeFromDays, order, orderByDay } from "./contract";
import type { RefProp } from "../../lib/refProp";
import styles from "./DatePicker.module.css";
import { useControlSize } from "../../lib/controlSize";
import { useFormats, useLanguage, useWording } from "../../lib/language";
import { ClockGlyph } from "../../lib/glyphs";

interface TimeValues {
  hour: string;
  minute: string;
  second: string;
}

const ALL_DAY_START: TimeValues = { hour: "00", minute: "00", second: "00" };
const allDayEnd = (withSeconds: boolean): TimeValues => ({
  hour: "23",
  minute: "59",
  second: withSeconds ? "59" : "00",
});

const isAllDay = (from: Date, to: Date, withSeconds: boolean, timeZone: string | undefined): boolean => {
  const a = zoneFields(from, timeZone);
  const b = zoneFields(to, timeZone);
  return (
    a.hours === 0 &&
    a.minutes === 0 &&
    a.seconds === 0 &&
    b.hours === 23 &&
    b.minutes === 59 &&
    (withSeconds ? b.seconds === 59 : b.seconds === 0)
  );
};

const timeValuesOf = (d: Date, withSeconds: boolean, timeZone: string | undefined): TimeValues => {
  const f = zoneFields(d, timeZone);
  return { hour: pad2(f.hours), minute: pad2(f.minutes), second: pad2(withSeconds ? f.seconds : 0) };
};

const resolveChoice = (status: DstStatus | null, choice: DstChoice): Date | null => {
  if (!status) return null;
  if (status.kind === "ambiguous") return choice === "earlier" ? status.earlier : status.later;
  return status.date;
};

/**
 * The props resemble the union of DateRangePickerProps and DateTimePickerProps -
 * the promises expressly do NOT.
 *
 * The value contract: exact instants (resolution "instant"), not midnight.
 * `from` never lies after `to`. Presets mean the same days as in the
 * DateRangePicker, but express the end as the last representable moment of the
 * day (23:59 or 23:59:59 depending on `withSeconds`) instead of as midnight. For
 * the daylight-saving change the same reservation holds as for the
 * DateTimePicker, separately per end of the range.
 */
export interface DateTimeRangePickerProps
  extends Omit<HTMLAttributes<HTMLButtonElement>, "onChange" | "defaultValue">, RefProp<HTMLButtonElement>, FormPostRangeProps {
  /** The time span with times at both ends; `null` means none. The panel reads
      and sets days and wall clocks in the formats' zone (the reader's, unless
      the application names one). */
  value?: DateRange | null;
  /** Uncontrolled: the value to start at.
      @default null */
  defaultValue?: DateRange | null;
  /** Runs only on "Apply" and on clearing (`null`), never between the two
      clicks. If the end lies before the start, both swap on applying - there is
      no error state. */
  onValueChange?: (range: DateRange | null) => void;
  /** Show the seconds fields. */
  withSeconds?: boolean;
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
  /**
   * The quick-select column in the panel; presets apply for the whole day and
   * close immediately. An empty array hides the column.
   *
   * @default `DEFAULT_PRESETS`, in the wording's labels
   */
  presets?: readonly RangePreset[];
  /** The earliest day the picker offers, inclusive. Only its calendar day counts - in the formats' zone, when one is named - not its time of day. A value given outside is shown as given. */
  min?: Date;
  /** The latest day the picker offers, inclusive; read as `min` is. */
  max?: Date;
}

/**
 * A time span with times at both ends - the same interaction logic as the
 * DateRangePicker, extended by times, without sacrificing the lightness:
 * - Two clicks set the days (backwards allowed, the ends swap silently), after
 *   which the focus jumps straight into the first time field: type 0800, slide
 *   on, type 1700, Enter - done.
 * - "All day" (the default with an empty value) sets 00:00-23:59 and turns the
 *   whole thing back into the two-click selection: after the second click the
 *   focus lies on "Apply", and Enter completes it.
 * - The foot line counts along live: days during the selection of days, the
 *   exact duration as soon as both times are settled.
 * - If the end lies in time before the start, both swap on applying - there is
 *   no error state.
 * - Missing and doubled hours of the daylight-saving change are recognised per
 *   end and treated honestly, as in the DateTimePicker.
 */
export function DateTimeRangePicker(props: DateTimeRangePickerProps) {
  const {
    ref,
    withSeconds = false,
    placeholder,
    disabled = false,
    invalid,
    size: ownSize,
    chars,
    clearable = false,
    presets,
    min,
    max,
    className,
    name,
    startName,
    endName,
    formValue,
    ...fieldRest
  } = props;
  // The field's own props are read from `props` by `useFieldValue`; none of them reaches the element.
  const rest = withoutFieldProps(fieldRest);
  const [valueGiven, report, , formRef] = useFieldValue<DateRange | null>("DateTimeRangePicker", props, null);
  const [picked, onChange] = usePicked(valueGiven, report);
  const rangeOk = valueGiven != null && isDate(valueGiven.from) && isDate(valueGiven.to);
  const value = rangeOk ? valueGiven : null;
  useShapeWarning("DateTimeRangePicker", "value", valueGiven != null && !rangeOk, "{ from: Date, to: Date } or null");
  const size = useControlSize(ownSize);
  const field = useFormField();
  const wording = useWording();
  const formats = useFormats();
  // The width is measured with the real formats: it is the same on a server and in the browser, even while the instants are still empty.
  const measure = useLanguage().formats;
  const placeholderText = placeholder ?? wording.dateRangePlaceholder;
  const isInvalid = invalid ?? field?.invalid ?? false;
  /* Out of the wording as in the DateRangePicker - the constant knew only
     German, and an overridden label reached only one of the two pickers. */
  const { timeZone } = formats;
  const bounds = useDayBounds(min, max);
  const presetList = useMemo(() => presets ?? defaultPresets(wording, formats.timeZone), [presets, wording, formats.timeZone]);

  const [open, setOpen] = useState(false);
  // Disabled with its panel open: forgotten, or the panel would come back with the field.
  if (open && disabled) setOpen(false);
  const narrow = useNarrow(open);
  const [view, setView] = useState<Date>(() => startOfMonth(value ? gridDay(value.from, timeZone) : zoneToday(timeZone)));
  const [active, setActive] = useState<Date>(() => (value ? gridDay(value.from, timeZone) : zoneToday(timeZone)));
  const [dateFrom, setDateFrom] = useState<Date | null>(null);
  const [dateTo, setDateTo] = useState<Date | null>(null);
  const [hoverDay, setHoverDay] = useState<Date | null>(null);
  const [timeFrom, setTimeFrom] = useState<TimeValues>(ALL_DAY_START);
  const [timeTo, setTimeTo] = useState<TimeValues>(() => allDayEnd(withSeconds));
  const [allDay, setAllDay] = useState(true);
  const [choiceFrom, setChoiceFrom] = useState<DstChoice>("earlier");
  const [choiceTo, setChoiceTo] = useState<DstChoice>("earlier");

  const triggerRef = useRef<HTMLButtonElement>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const fromHourRef = useRef<HTMLInputElement>(null);
  const fromMinuteRef = useRef<HTMLInputElement>(null);
  const fromSecondRef = useRef<HTMLInputElement>(null);
  const toHourRef = useRef<HTMLInputElement>(null);
  const toMinuteRef = useRef<HTMLInputElement>(null);
  const toSecondRef = useRef<HTMLInputElement>(null);
  const applyRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const openPanel = () => {
    const start = clampDay(value ? gridDay(value.from, timeZone) : zoneToday(timeZone), bounds);
    setView(startOfMonth(start));
    setActive(start);
    setDateFrom(value ? gridDay(value.from, timeZone) : null);
    setDateTo(value ? gridDay(value.to, timeZone) : null);
    setTimeFrom(value ? timeValuesOf(value.from, withSeconds, timeZone) : ALL_DAY_START);
    setTimeTo(value ? timeValuesOf(value.to, withSeconds, timeZone) : allDayEnd(withSeconds));
    setAllDay(value ? isAllDay(value.from, value.to, withSeconds, timeZone) : true);
    // A value keeps its occurrence on reopening, per end.
    setChoiceFrom(value ? dstChoiceFor(value.from, timeZone) : "earlier");
    setChoiceTo(value ? dstChoiceFor(value.to, timeZone) : "earlier");
    setHoverDay(null);
    setOpen(true);
  };

  const closePanel = (refocus = true) => {
    setOpen(false);
    setHoverDay(null);
    if (refocus) triggerRef.current?.focus({ preventScroll: true });
  };

  const choose = (day: Date) => {
    if (!dateFrom || dateTo) {
      // Begin a new selection (even if a complete range already stands).
      setDateFrom(day);
      setDateTo(null);
      setActive(day);
      return;
    }
    // The second click: apply in order, then straight on to the time or - for
    // the whole day - to the Apply button.
    const [from, to] = orderByDay(dateFrom, day);
    flushSync(() => {
      setDateFrom(dayOnly(from));
      setDateTo(dayOnly(to));
      setActive(day);
      // The choice between two identical wall-clock times holds per day.
      setChoiceFrom("earlier");
      setChoiceTo("earlier");
    });
    // At once, so that no typed key is lost.
    (allDay ? applyRef : fromHourRef).current?.focus();
  };

  // The keyboard: the focus follows the active day across both months - but only
  // as long as the focus lies on a day (not in time fields, not on the paging
  // arrows).
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const focus = activeIn(panel);
    if (!focus || !panel.contains(focus)) return;
    if (!focus.closest(`.${styles.grid}`)) return;
    panel.querySelector<HTMLButtonElement>('[data-active="true"]')?.focus();
  }, [active, open]);

  const effectiveFrom: TimeValues = allDay ? ALL_DAY_START : timeFrom;
  /* Memoised: `allDayEnd` builds a new object on every call, and the memo below
     it would therefore run anew on every render. */
  const effectiveToTime = useMemo(
    () => (allDay ? allDayEnd(withSeconds) : timeTo),
    [allDay, withSeconds, timeTo],
  );

  const statusFrom = useMemo(() => resolveFields(dateFrom, effectiveFrom, withSeconds, timeZone), [dateFrom, effectiveFrom, withSeconds, timeZone]);
  const statusTo = useMemo(() => resolveFields(dateTo, effectiveToTime, withSeconds, timeZone), [dateTo, effectiveToTime, withSeconds, timeZone]);

  const resultFrom = useMemo(() => resolveChoice(statusFrom, choiceFrom), [statusFrom, choiceFrom]);
  const resultTo = useMemo(() => resolveChoice(statusTo, choiceTo), [statusTo, choiceTo]);

  const apply = () => {
    if (!resultFrom || !resultTo) return;
    // Never "the wrong way round": if the end lies before the start, both swap.
    const [from, to] = order(resultFrom, resultTo);
    onChange({ from, to });
    closePanel();
  };

  // The range presentation in the calendar
  const bandFrom = dateFrom;
  const bandTo = dateTo;
  const previewTo = dateFrom && !dateTo ? hoverDay : null;

  const durationText = (): string => {
    if (!resultFrom || !resultTo) return "";
    if (allDay && dateFrom && dateTo) {
      const days = rangeDays(dateFrom, dateTo);
      return wording.daysAllDay(days, formats.count(days));
    }
    const ms = Math.abs(resultTo.getTime() - resultFrom.getTime());
    return wording.duration([formatDuration(ms, wording, { days: true, count: formats.count })]);
  };

  const footText = (() => {
    if (!dateFrom) return wording.chooseStartDate;
    if (!dateTo) {
      if (hoverDay) {
        const [a, b] =
          dayOnly(hoverDay).getTime() < dayOnly(dateFrom).getTime() ? [hoverDay, dateFrom] : [dateFrom, hoverDay];
        const written = spanDate(formats, a, b);
        return wording.rangePreview(written(dayShown(a, timeZone)), written(dayShown(b, timeZone)), rangeDays(a, b), formats.count(rangeDays(a, b)));
      }
      return wording.chooseEndDate;
    }
    return durationText();
  })();

  const presetIsActive = (preset: RangePreset): boolean => {
    if (!dateFrom || !dateTo || !allDay) return false;
    const cut = presetDays(preset, bounds, timeZone);
    return !!cut && sameDay(cut[0], dateFrom) && sameDay(cut[1], dateTo);
  };


  const timeRow = (
    side: "from" | "to",
    date: Date | null,
    time: TimeValues,
    setTime: (t: TimeValues) => void,
    refs: [React.RefObject<HTMLInputElement | null>, React.RefObject<HTMLInputElement | null>, React.RefObject<HTMLInputElement | null>],
    nextRow?: React.RefObject<HTMLInputElement | null>,
  ) => {
    const [hourRef, minuteRef, secondRef] = refs;
    const fill = (hour: string, minute: string, second: string) => setTime({ hour, minute, second: withSeconds ? second : "00" });
    return (
      <div className={styles.timeHalf}>
        <span className={styles.timeHalfHead}>
          <span className={styles.timeLabel}>{side === "from" ? wording.sideFrom : wording.sideTo}</span>
          <span className={cx(styles.timeDate, !date && styles.placeholder)}>
            {date ? spanDate(formats, dateFrom, dateTo)(dayShown(date, timeZone)) : "–"}
          </span>
        </span>
        <div className={styles.timeGroup}>
          <TimeField
            onTime={fill}
            own={hourRef}
            value={time.hour}
            onValue={(v) => setTime({ ...time, hour: v })}
            max={23}
            label={side === "from" ? wording.startHour : wording.endHour}
            next={minuteRef}
            disabled={allDay}
          />
          <span className={styles.timeSeparator}>:</span>
          <TimeField
            onTime={fill}
            own={minuteRef}
            value={time.minute}
            onValue={(v) => setTime({ ...time, minute: v })}
            max={59}
            label={side === "from" ? wording.startMinute : wording.endMinute}
            next={withSeconds ? secondRef : nextRow}
            disabled={allDay}
          />
          {withSeconds && (
            <>
              <span className={styles.timeSeparator}>:</span>
              <TimeField
                onTime={fill}
                own={secondRef}
                value={time.second}
                onValue={(v) => setTime({ ...time, second: v })}
                max={59}
                label={side === "from" ? wording.startSecond : wording.endSecond}
                next={nextRow}
                disabled={allDay}
              />
            </>
          )}
        </div>
      </div>
    );
  };

  const dstHint = (side: string, status: DstStatus | null, choice: DstChoice, setChoice: (c: DstChoice) => void) => {
    if (!status || status.kind === "ok") return null;
    if (status.kind === "missing") {
      return (
        <p className={styles.dstHint}>
          {wording.timeMissingHintSide(side, formats.time(status.date, withSeconds))}
        </p>
      );
    }
    return (
      <div className={styles.dstChoice}>
        <p role="status" className={styles.dstHint}>
          {wording.timeAmbiguousHintSide(side)}
        </p>
        <div className={styles.dstButtons}>
          <Button size="sm" variant={choice === "earlier" ? "primary" : "secondary"} aria-pressed={choice === "earlier"} onClick={() => setChoice("earlier")}>
            {wording.timeEarlier(formats.offset(status.earlier))}
          </Button>
          <Button size="sm" variant={choice === "later" ? "primary" : "secondary"} aria-pressed={choice === "later"} onClick={() => setChoice("later")}>
            {wording.timeLater(formats.offset(status.later))}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <>
      <FormPost entries={rangeEntries({ name, startName, endName, formValue }, value, (date) => isoWithOffset(date, timeZone))} disabled={disabled} form={props.form} />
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
        display={
          value &&
          (sameDay(gridDay(value.from, timeZone), gridDay(value.to, timeZone)) ? (
            <>
              {formats.date(value.from)}, {formats.time(value.from, withSeconds)}
              <span className={styles.rangeDash}>–</span>
              {formats.time(value.to, withSeconds)}
            </>
          ) : (
            <>
              {formats.date(value.from)}, {formats.time(value.from, withSeconds)}
              <span className={styles.rangeDash}>–</span>
              {formats.date(value.to)}, {formats.time(value.to, withSeconds)}
            </>
          ))
        }
        icon={
          <ClockGlyph className={styles.icon} />
        }
        placeholder={placeholderText}
        onClear={() => {
          onChange(null);
          if (open) closePanel(false);
        }}
        ariaLabel={wording.dateTimeRangeClear}
        chars={chars}
        natural={naturalChars((sample) => 2 * (measure.date(sample).length + 2 + measure.time(sample, withSeconds).length) + 3, placeholderText)}
      />
      <Popover
        onBlur={(event) => fieldBlur(event, rest.onBlur, wrapRef)}
        open={open}
        onOpenChange={(isOpen) => {
          if (!isOpen) setOpen(false);
        }}
        anchorRef={triggerRef}
        insideRefs={[wrapRef]}
        role="dialog"
        /* Named after its field; the wording's name where the field has none. */
        aria-label={rest["aria-label"] || field ? undefined : wording.dateTimeRangePanel}
        id={panelId}
        className={cx(styles.panel, styles.rangePanel, narrow.presetsAbove && styles.presetsAbove, narrow.stacked && styles.stacked)}
        closeOnTabOut
      >
          <div ref={panelRef}>
            <div className={styles.rangeBody}>
              <PresetColumn
                presets={presetList}
                isActive={presetIsActive}
                isDisabled={(preset) => !presetDays(preset, bounds, timeZone)}
                onChoose={(preset) => {
                  const cut = presetDays(preset, bounds, timeZone);
                  if (!cut) return;
                  onChange(rangeFromDays(cut[0], cut[1], "instant", withSeconds, timeZone));
                  closePanel();
                }}
              />
              <div className={styles.rangeRight}>
                <MonthPair
                  view={view}
                  onView={setView}
                  active={active}
                  onActive={setActive}
                  onPick={choose}
                  bandFrom={bandFrom}
                  bandTo={bandTo}
                  previewTo={previewTo}
                  onHoverDay={setHoverDay}
                  bounds={bounds}
                />
                <div
                  className={styles.timeRangeRow}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      apply();
                    }
                  }}
                >
                  {timeRow("from", dateFrom, timeFrom, setTimeFrom, [fromHourRef, fromMinuteRef, fromSecondRef], toHourRef)}
                  {timeRow("to", dateTo, timeTo, setTimeTo, [toHourRef, toMinuteRef, toSecondRef])}
                </div>
                {dstHint(wording.sideFrom, statusFrom, choiceFrom, setChoiceFrom)}
                {dstHint(wording.sideTo, statusTo, choiceTo, setChoiceTo)}
              </div>
            </div>
            <div className={styles.foot}>
              {/* No FormFieldBoundary of its own: the popover already resets the
                  context in the panel. */}
              <Checkbox
                id={`${panelId}-allday`}
                label={wording.allDay}
                checked={allDay}
                onChange={(event) => {
                  const on = event.target.checked;
                  setAllDay(on);
                  // Off: straight into the first time field. On: the time fields
                  // are disabled - the focus then goes to Apply, so that Enter
                  // gets through.
                  requestAnimationFrame(() => {
                    if (!on) fromHourRef.current?.focus();
                    else if (dateFrom && dateTo) applyRef.current?.focus();
                  });
                }}
              />
              <span className={cx(styles.footNote, styles.footNoteRight)} aria-live="polite">
                {footText}
              </span>
              <div className={styles.footLeft}>
                <ZoneNote />
                {clearable && value && (
                  <Button size="sm" variant="ghost" onClick={() => { onChange(null); closePanel(); }}>
                    {wording.clear}
                  </Button>
                )}
                <Button
                  ref={applyRef}
                  size="sm"
                  variant="primary"
                  disabled={!resultFrom || !resultTo}
                  onClick={apply}
                >
                  {wording.apply}
                </Button>
              </div>
            </div>
          </div>
      </Popover>
    </>
  );
}
