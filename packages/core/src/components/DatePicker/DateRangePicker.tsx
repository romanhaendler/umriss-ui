import { fieldBlur } from "../../lib/fieldBlur";
import { activeIn } from "../../lib/activeIn";
import { useShapeWarning, isDate } from "../../lib/useShapeWarning";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { HTMLAttributes } from "react";
import { cx } from "../../lib/cx";
import { Button } from "../Button";
import { Popover } from "../Popover";
import { useFormField } from "../FormField";
import { useFieldValue, withoutFieldProps } from "../../lib/useFieldValue";
import { FormPost, isoDay, rangeEntries, type FormPostRangeProps } from "../../lib/FormPost";
import { startOfMonth, sameDay, dayOnly } from "./Calendar";
import { rangeDays, defaultPresets } from "./range";
import { useNarrow } from "./useNarrow";
import { MonthPair, PresetColumn } from "./RangePanel";
import { RangeTrigger, usePicked, naturalChars } from "./RangeTrigger";
import type { DateRange, RangePreset } from "./range";
import { rangeFromDays } from "./contract";
import { dayShown, gridDay, spanDate, zoneToday } from "./zoned";
import { clampDay, presetDays, useDayBounds } from "./bounds";
import { ZoneNote, useMidnightWarning } from "./ZoneNote";
import type { RefProp } from "../../lib/refProp";
import styles from "./DatePicker.module.css";
import { useControlSize } from "../../lib/controlSize";
import { useFormats, useLanguage, useWording } from "../../lib/language";
import { CalendarGlyph } from "../../lib/glyphs";

/* The range parts lie in ./range, the formats in ./format. Passed on here so
   that existing import paths still resolve. */
export { rangeDays, DEFAULT_PRESETS } from "./range";
export type { DateRange, RangePreset } from "./range";

/**
 * The value contract: both ends on midnight in the formats' zone (resolution "day"), and `from`
 * never lies after `to` - a range dragged backwards is silently turned around.
 * Both ends count inclusively. There is no error state.
 */
export interface DateRangePickerProps
  extends Omit<HTMLAttributes<HTMLButtonElement>, "onChange" | "defaultValue">, RefProp<HTMLButtonElement>, FormPostRangeProps {
  /** The time span, both ends on midnight in the formats' zone (the reader's, unless the application names one) and both inclusive; `null`
      means none. */
  value?: DateRange | null;
  /** Uncontrolled: the value to start at.
      @default null */
  defaultValue?: DateRange | null;
  /** Runs as soon as both ends are settled - after the second click, on a
      preset and on clearing (`null`). Ends dragged backwards swap silently;
      there is no error state to handle. */
  onValueChange?: (range: DateRange | null) => void;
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
   * The quick-select column in the panel. An empty array hides the column.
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
 * The time span selection - the convenience component of the library.
 *
 * The interaction logic (designed for a minimal number of clicks and zero
 * mis-operation):
 * - The first click sets the start, the second click the end; the panel applies
 *   immediately and closes. No "Apply" click needed.
 * - If the second click lies BEFORE the start, both swap silently - a time span
 *   is never "the wrong way round", there is no error state.
 * - After the first click, sweeping shows the arising range as a preview band,
 *   and the foot line counts the days along live.
 * - The presets on the left choose common time spans with one click; the preset
 *   that currently matches is marked.
 * - Two chained months: paging on the outside, no day appears twice.
 * - The same day clicked twice = a one-day time span.
 */
export function DateRangePicker(props: DateRangePickerProps) {
  const {
    ref,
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
  const [valueGiven, report, , formRef] = useFieldValue<DateRange | null>("DateRangePicker", props, null);
  const [picked, onChange] = usePicked(valueGiven, report);
  const rangeOk = valueGiven != null && isDate(valueGiven.from) && isDate(valueGiven.to);
  const value = rangeOk ? valueGiven : null;
  useShapeWarning("DateRangePicker", "value", valueGiven != null && !rangeOk, "{ from: Date, to: Date } or null");
  const size = useControlSize(ownSize);
  const field = useFormField();
  const wording = useWording();
  const formats = useFormats();
  // The width is measured with the real formats: it is the same on a server and in the browser, even while the instants are still empty.
  const measure = useLanguage().formats;
  const placeholderText = placeholder ?? wording.dateRangePlaceholder;
  const isInvalid = invalid ?? field?.invalid ?? false;
  const { timeZone } = formats;
  const bounds = useDayBounds(min, max);
  useMidnightWarning([value?.from, value?.to]);
  // The grid works on the zone's calendar days; the value's ends are two of them.
  const days = value && { from: gridDay(value.from, timeZone), to: gridDay(value.to, timeZone) };
  const presetList = useMemo(() => presets ?? defaultPresets(wording, formats.timeZone), [presets, wording, formats.timeZone]);

  const [open, setOpen] = useState(false);
  // Disabled with its panel open: forgotten, or the panel would come back with the field.
  if (open && disabled) setOpen(false);
  const narrow = useNarrow(open);
  const [view, setView] = useState<Date>(() => startOfMonth(days?.from ?? zoneToday(timeZone)));
  const [active, setActive] = useState<Date>(() => days?.from ?? zoneToday(timeZone));
  const [draftFrom, setDraftFrom] = useState<Date | null>(null);
  const [hoverDay, setHoverDay] = useState<Date | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const openPanel = () => {
    const start = clampDay(days?.from ?? zoneToday(timeZone), bounds);
    setView(startOfMonth(start));
    setActive(start);
    setDraftFrom(null);
    setHoverDay(null);
    setOpen(true);
  };

  const closePanel = (refocus = true) => {
    setOpen(false);
    setDraftFrom(null);
    setHoverDay(null);
    if (refocus) triggerRef.current?.focus({ preventScroll: true });
  };

  const applyRange = (a: Date, b: Date) => {
    onChange(rangeFromDays(a, b, "day", false, timeZone));
    closePanel();
  };

  const choose = (day: Date) => {
    if (!draftFrom) {
      setDraftFrom(day);
      setActive(day);
      return;
    }
    applyRange(draftFrom, day);
  };

  // The keyboard: the focus follows the active day across both months - from a
  // day only, so that paging leaves it on the arrow that paged.
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    if (!activeIn(panel)?.closest(`.${styles.grid}`)) return;
    panel.querySelector<HTMLButtonElement>('[data-active="true"]')?.focus();
  }, [active, open]);

  // The range presentation in the calendar: the settled value OR the running draft.
  const bandFrom = draftFrom ?? days?.from ?? null;
  const bandTo = draftFrom ? null : (days?.to ?? null);
  const previewTo = draftFrom ? hoverDay : null;

  // The foot line: it always says what happens next - or counts along live.
  const footText = (() => {
    if (draftFrom && hoverDay) {
      const [a, b] =
        dayOnly(hoverDay).getTime() < dayOnly(draftFrom).getTime() ? [hoverDay, draftFrom] : [draftFrom, hoverDay];
      const date = spanDate(formats, a, b);
      return wording.rangePreview(date(dayShown(a, timeZone)), date(dayShown(b, timeZone)), rangeDays(a, b), formats.count(rangeDays(a, b)));
    }
    if (draftFrom) return wording.chooseEndDate;
    if (days) return wording.daysSelected(rangeDays(days.from, days.to), formats.count(rangeDays(days.from, days.to)));
    return wording.chooseStartDate;
  })();

  const presetIsActive = (preset: RangePreset): boolean => {
    if (!days || draftFrom) return false;
    const cut = presetDays(preset, bounds, timeZone);
    return !!cut && sameDay(cut[0], days.from) && sameDay(cut[1], days.to);
  };

  return (
    <>
      <FormPost entries={rangeEntries({ name, startName, endName, formValue }, value, (date) => isoDay(date, timeZone))} disabled={disabled} form={props.form} />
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
          value && (
            <>
              {formats.date(value.from)}
              <span className={styles.rangeDash}>–</span>
              {formats.date(value.to)}
            </>
          )
        }
        icon={
          <CalendarGlyph range className={styles.icon} />
        }
        placeholder={placeholderText}
        onClear={() => {
          onChange(null);
          if (open) closePanel(false);
        }}
        ariaLabel={wording.dateRangeClear}
        chars={chars}
        natural={naturalChars((sample) => 2 * measure.date(sample).length + 3, placeholderText)}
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
        aria-label={rest["aria-label"] || field ? undefined : wording.dateRangePanel}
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
                  if (cut) applyRange(cut[0], cut[1]);
                }}
              />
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
            </div>
            <div className={styles.foot}>
              <span className={styles.footNote} aria-live="polite">
                {footText}
              </span>
              <ZoneNote />
              {clearable && value && !draftFrom && (
                <Button size="sm" variant="ghost" className={styles.hangEnd} onClick={() => { onChange(null); closePanel(); }}>
                  {wording.clear}
                </Button>
              )}
            </div>
          </div>
      </Popover>
    </>
  );
}
