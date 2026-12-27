/* The time axis of the schedule: what the two bands show, and how pan and zoom
   exchange the domain.

   The scale stays affine (ADR-0001). The domain is in WORKING time - with no
   calendar that is the wall clock itself - and pan and zoom exchange the domain
   and nothing else. The stepping, the calendar mapping and the tick placement
   are @umriss-ui/charts' (ADR-0022); what is the schedule's own is the choice
   between them: a fine band from the quarter hour to the day, a coarse band of
   the zone's days, and, where a day is too narrow to be named, the zone's
   months in both.

   Deliberately free of the DOM and of the scene. */

import { zoneFields, zoneInstant, type Formats, type Wording } from "@umriss-ui/core";
import {
  calendarFrom,
  DAY,
  inDoubledHour,
  localOffset,
  MINUTE,
  workingTimeTicks,
  timeStep,
  toWorkingTimeClamped,
  toWallClock,
  type CalendarInput,
  type WorkingTimeTick,
} from "@umriss-ui/charts";

/** Nothing removed: the wall clock is the axis. */
const WALL_CLOCK: CalendarInput = [];

/** Smallest distance between two labels of the fine band, in pixels. */
export const TICK_SPACING = 56;

/** The room the shortest date of the day band needs, and a year alone. */
export const DATE_ROOM = 44;

/** The part of that room a date also makes do with: the day a clock change takes
    an hour from is no reason to leave its date out. */
export const SHORT_DAY = 23 / 24;

/** The room a month with its year needs ("Sept 2025"). */
export const MONTH_ROOM = 68;

/** The room the label of a run of `run` months needs: from a year on, the year
    alone. */
export const monthRoom = (run: number): number => (run >= 12 ? DATE_ROOM : MONTH_ROOM);

/** The least distance between two grid lines no date is named at, in pixels:
    closer, a reader cannot tell the days apart and the plot turns into stripes. */
export const LINE_SPACING = 12;

/** The most days `days` walks. */
const MAX_DAYS = 400;

/** How much larger than the default 16 px the root font size is, never below 1:
    lanes and label spacing grow by it, and shrink never. */
export function fontScaleOf(rootPx: number): number {
  return rootPx > 16 ? rootPx / 16 : 1;
}

/** The fine step at a zoom: the smallest readable step whose labels stand at
    least `spacing` pixels apart - never finer than the quarter hour, which is
    the finest a planner plans in, and never coarser than the day, which is the
    coarse band's. */
export function fineStep(msPerPx: number, spacing = TICK_SPACING): number {
  if (!(msPerPx > 0)) return 15 * MINUTE;
  return Math.min(DAY, Math.max(15 * MINUTE, timeStep(msPerPx * spacing, 1)));
}

/* The reader's zone by name, so that the reader's clock changes are ticked by
   the same rule as a named zone's. */
const readerZone = (): string => new Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The ticks of the fine band within a domain: on multiples of the step in the
    zone's real time, whatever lies in removed time dropped, each with where it
    stands on the clock (the label) and where it lies on the axis. A seam of the
    calendar says the opening: from there time counts again. */
export function fineTicks(
  domain: readonly [number, number],
  step: number,
  calendar: CalendarInput = WALL_CLOCK,
  timeZone?: string,
): WorkingTimeTick[] {
  const [from, to] = wallExtentWithin(domain, calendar);
  return workingTimeTicks(calendar, from, to, step, 0, timeZone ?? readerZone())
    .filter((tick) => tick.workingTime >= domain[0] && tick.workingTime <= domain[1])
    // Of the close and the next opening on one seam the close came first.
    .map(({ workingTime }) => ({ workingTime, wallClock: toWallClock(workingTime, calendar) }));
}

/** One day of the coarse band, in the zone. */
export interface Day {
  /** The zone's midnight at its start, on the wall clock. */
  readonly start: number;
  /** Where it begins on the axis, in working time. */
  readonly from: number;
  /** Where it ends on the axis; equal to `from` where the calendar removes it. */
  readonly to: number;
}

/** The days of the zone a domain touches, from the midnight before its start. */
export function days(domain: readonly [number, number], calendar: CalendarInput = WALL_CLOCK, timeZone?: string): Day[] {
  const [from, to] = wallExtentWithin(domain, calendar);
  const found: Day[] = [];
  const { year, month, day } = zoneFields(from, timeZone);
  let date = day;
  let end = zoneInstant({ year, month, day: date }, timeZone).getTime();
  while (end < to && found.length < MAX_DAYS) {
    const start = end;
    end = zoneInstant({ year, month, day: ++date }, timeZone).getTime();
    found.push({
      start,
      from: toWorkingTimeClamped(start, calendar),
      to: toWorkingTimeClamped(end, calendar),
    });
  }
  return found;
}

/* How many days one date may speak for once a day is too narrow for its own:
   every day, every other day, then whole weeks. */
const DAY_RUNS: readonly number[] = [1, 2, 7, 14];

/** Every how many days a date is written, where a day is `dayWidth` pixels wide
    and a date needs `room`: the shortest run of days that holds one, or `null`
    where none does and the axis names months instead. A phone showing ten days
    gives each about eighteen pixels, and a date written on every one of them
    ran into the next. `open` is the share of days a calendar leaves in: a run
    of weeks is as much narrower. */
export function dayRun(dayWidth: number, room: number, open = 1): number | null {
  return DAY_RUNS.find((run) => run * dayWidth * (run >= 7 ? open : 1) >= room) ?? null;
}

/** Every how many months the axis is marked, where the shortest month is
    `monthWidth` pixels wide: each month, each quarter, each year, and, so that
    the labels never run into each other, every second, fourth ... year. */
export function monthRun(monthWidth: number, fontScale = 1): number {
  const found = [1, 3].find((run) => run * monthWidth >= MONTH_ROOM * fontScale);
  if (found !== undefined) return found;
  let run = 12;
  while (monthWidth > 0 && run * monthWidth < DATE_ROOM * fontScale) run *= 2;
  return run;
}

/** The runs of `run` months a domain touches, each from the zone's midnight on
    its first day. Counted from January (and, above a year, from the year 0),
    not from the view, so the marks hold still while the plot pans. */
export function months(domain: readonly [number, number], run: number, calendar: CalendarInput = WALL_CLOCK, timeZone?: string): Day[] {
  const [from, to] = wallExtentWithin(domain, calendar);
  const { year, month } = zoneFields(from, timeZone);
  let index = Math.floor((year * 12 + month) / run) * run;
  const startOf = (i: number) => zoneInstant({ year: Math.floor(i / 12), month: ((i % 12) + 12) % 12, day: 1 }, timeZone).getTime();
  const found: Day[] = [];
  for (let start = startOf(index); start < to; ) {
    const end = startOf((index += run));
    found.push({ start, from: toWorkingTimeClamped(start, calendar), to: toWorkingTimeClamped(end, calendar) });
    start = end;
  }
  return found;
}

/* Core's formats have no short month, so these are built here, once per set. */
const monthFormats = new Map<string, Intl.DateTimeFormat>();

/** The label of the run of `run` months that begins at `start`: the month's
    name, with the year where a year begins or `withYear` asks for it; from a
    run of a year on, the year alone. */
export function monthText(formats: Formats, start: number, run: number, withYear = false): string {
  const { locale, timeZone } = formats;
  const month = run >= 12 ? undefined : "short";
  const year = run >= 12 || withYear || zoneFields(start, timeZone).month === 0 ? "numeric" : undefined;
  const format = monthFormat(locale, timeZone, month, year);
  if (month === undefined || year === undefined) return format.format(start);
  /* One form of a month's name, with the year and without: German writes "Juli
     2025" beside "Jul". A name that only extends the lone one gives way to it. */
  const alone = monthFormat(locale, timeZone, month, undefined).format(start);
  const stem = alone.replace(/\.$/, "");
  return format
    .formatToParts(start)
    .map((part) => (part.type === "month" && part.value.startsWith(stem) ? alone : part.value))
    .join("");
}

function monthFormat(locale: string, timeZone: string | undefined, month: "short" | undefined, year: "numeric" | undefined): Intl.DateTimeFormat {
  const key = `${locale}|${timeZone}|${month}|${year}`;
  let format = monthFormats.get(key);
  if (format === undefined) {
    format = new Intl.DateTimeFormat(locale, { calendar: "gregory", timeZone, month, year });
    monthFormats.set(key, format);
  }
  return format;
}

interface OpenDays {
  /** How long a usual day of the calendar is: the median, a full day at most. */
  readonly usual: number;
  /** The share of days it leaves time in, in sevenths. */
  readonly share: number;
}
const openDays = new WeakMap<object, OpenDays & { timeZone: string | undefined }>();

/** The days a calendar leaves time in: how wide one is, and how much narrower a
    run of weeks is than its days. Read off the whole calendar and not the days
    in view, which change as the plot pans. */
function openDaysOf(input: CalendarInput, timeZone: string | undefined): OpenDays {
  const known = openDays.get(input);
  if (known !== undefined && known.timeZone === timeZone) return known;
  const { intervals } = calendarFrom(input);
  let usual = DAY;
  let share = 1;
  if (intervals.length > 0) {
    const local = (at: number) => at - localOffset(at, timeZone);
    /* The days an interval covers whole are only counted: it may last years. */
    const partly = new Map<number, number>();
    let whole = 0;
    const add = (day: number, length: number) => partly.set(day, (partly.get(day) ?? 0) + length);
    for (const interval of intervals) {
      const [from, to] = [local(interval.from), local(interval.to)];
      const [first, last] = [Math.floor(from / DAY), Math.floor((to - 1) / DAY)];
      if (first === last) add(first, to - from);
      else {
        add(first, (first + 1) * DAY - from);
        add(last, to - last * DAY);
        whole += last - first - 1;
      }
    }
    const lengths = [...partly.values()].sort((a, b) => a - b);
    const open = lengths.length + whole;
    usual = Math.min(DAY, lengths[Math.floor(open / 2)] ?? DAY);
    const span = Math.floor((local(intervals.at(-1)!.to) - 1) / DAY) - Math.floor(local(intervals[0]!.from) / DAY) + 1;
    share = Math.max(1, Math.round((7 * open) / span)) / 7;
  }
  const found = { timeZone, usual, share };
  openDays.set(input, found);
  return found;
}

/** What the two bands mark: days and ticks, or, where a usual day is too
    narrow for a date even once a fortnight, months. */
export function coarseUnit(
  domain: readonly [number, number],
  width: number,
  fontScale: number,
  calendar: CalendarInput = WALL_CLOCK,
  timeZone?: string,
): { days: Day[]; daysPerDate: number; dayWidth: number } | { months: Day[]; monthRun: number } {
  const [from, to] = wallExtentWithin(domain, calendar);
  /* Beyond what `days` holds, with a day cut at either end, they are not walked at all. */
  if (to - from <= (MAX_DAYS - 2) * DAY) {
    const { usual, share } = openDaysOf(calendar, timeZone);
    const dayWidth = (usual * width) / (domain[1] - domain[0]);
    const daysPerDate = dayRun(dayWidth, DATE_ROOM * fontScale, share);
    if (daysPerDate !== null) return { days: days(domain, calendar, timeZone), daysPerDate, dayWidth };
  }
  /* Measured on the shortest month and on the span, not on the months in view,
     so that the run does not change while the plot pans; a calendar that ends
     inside the view leaves the span only a part of the width. */
  const share = (toWorkingTimeClamped(to, calendar) - toWorkingTimeClamped(from, calendar)) / (domain[1] - domain[0]);
  const run = monthRun((width * share * 28 * DAY) / (to - from), fontScale);
  return { months: months(domain, run, calendar, timeZone), monthRun: run };
}

/** Where the day that begins at `start` stands in its run of `run` days, 0 on
    the first. Counted from the formats' week start (1 = Monday ... 7 = Sunday),
    so that a week's run begins on its first day - and counted on the calendar,
    not in the view, so that the dates hold still while the plot pans instead of
    hopping from day to day. */
export function runPosition(start: number, run: number, timeZone?: string, weekStart = 1): number {
  /* The day's number in the zone since 1 January 1970; the 5th, day 4, was a Monday.
     Rounded, because a grid laid on one offset is an hour off after a clock
     change (`localOffset`). */
  const day = Math.round((start - localOffset(start, timeZone)) / DAY);
  return (((day - 3 - weekStart) % run) + run) % run;
}

/** The days that carry a date, by their start: of each run of `run` days the
    first that has time on the axis, which a calendar may leave to a later one -
    and of two that stand closer than `room`, in working time, the earlier.
    Counted from a day of the calendar that has its room for certain, not from
    the first in view, so that panning changes nothing. */
export function namedDays(
  found: readonly Day[],
  run: number,
  room = 0,
  calendar: CalendarInput = WALL_CLOCK,
  timeZone?: string,
  weekStart = 1,
): ReadonlySet<number> {
  const first = found[0];
  if (first === undefined) return new Set();
  const { year, month, day } = zoneFields(first.start, timeZone);
  const opening = day - runPosition(first.start, run, timeZone, weekStart);
  const midnight = (k: number) => zoneInstant({ year, month, day: opening + k * run }, timeZone).getTime();
  /* Where the run `k` runs after the first day's begins on the axis. */
  const at = (k: number) => toWorkingTimeClamped(midnight(k), calendar);
  const fits = (gap: number) => gap > 0 && gap >= room * SHORT_DAY;
  const beginning = calendarFrom(calendar).intervals[0]?.from ?? -Infinity;
  let k = 0;
  while (midnight(k) > beginning && !fits(at(k) - at(k - 1))) k--;
  const dates = new Set<number>();
  const end = found.at(-1)!.to;
  for (let last = -Infinity, from = at(k); from < end; k++) {
    const next = at(k + 1);
    /* A run with no time of its own begins where the next one does. */
    if (next > from && fits(from - last)) {
      dates.add(from);
      last = from;
    }
    from = next;
  }
  return new Set(found.filter((d) => d.to > d.from && dates.has(d.from)).map((d) => d.start));
}

/** The x of every day boundary, tick and calendar seam that has a grid line, in
    the plot and in both bands alike. Where a date or a time is written
    (`named`) there is always one. The others have one while a day is `spacing`
    wide, and only that far from the line before them and from the next named
    one. */
export function gridLines(
  days: readonly { readonly x: number; readonly named: boolean }[],
  ticks: readonly { readonly x: number; readonly named: boolean }[],
  { dayWidth, seams = [], spacing = LINE_SPACING }: {
    readonly dayWidth: number;
    /** Where the calendar took time out: named by nothing of their own. */
    readonly seams?: readonly number[];
    readonly spacing?: number;
  },
): ReadonlySet<number> {
  const named = new Map<number, boolean>();
  const add = (x: number, is: boolean) => named.set(x, is || (named.get(x) ?? false));
  for (const mark of [...days, ...ticks]) add(mark.x, mark.named);
  for (const x of seams) add(x, false);
  const xs = [...named.keys()].sort((a, b) => a - b);
  const lines = new Set(xs.filter((x) => named.get(x)));
  if (dayWidth < spacing) return lines;
  const nextNamed: number[] = [];
  for (let i = xs.length - 1, next = Infinity; i >= 0; i--) {
    nextNamed[i] = next;
    if (named.get(xs[i]!)) next = xs[i]!;
  }
  let last = -Infinity;
  xs.forEach((x, i) => {
    if (!named.get(x) && (x - last < spacing || nextNamed[i]! - x < spacing)) return;
    lines.add(x);
    last = x;
  });
  return lines;
}

/** The room of a time that carries its offset (`02:00 GMT+2`). */
export const DOUBLED_ROOM = 84;

/** The ticks, by their x, that have room for a time: across a calendar's seam
    two can stand closer than a step, and the later one, which opens the working
    day, keeps its time. A tick with a longer text brings its own `room`. */
export function timedTicks(ticks: readonly { readonly x: number; readonly room?: number }[], room: number): ReadonlySet<number> {
  const timed = new Set<number>();
  let next = Infinity;
  let nextRoom = room;
  for (let i = ticks.length - 1; i >= 0; i--) {
    const { x, room: own = room } = ticks[i]!;
    if (next - x < (own + nextRoom) / 2) continue;
    timed.add(x);
    next = x;
    nextRoom = own;
  }
  return timed;
}

/** The room between a label pushed in at an edge and that edge, in pixels. */
const LABEL_EDGE = 2;

/** The labels a band `bandWidth` pixels wide shows, by their tick's x. A label
    is centred on its tick and pushed in no further than the edge needs
    (`.tickLabel` does the same with the width as rendered), so it moves with a
    pan without a step; one that is pushed in and would run into its neighbour
    is left out. */
export function tickLabelsShown(labels: readonly { readonly x: number; readonly width: number }[], bandWidth: number): ReadonlySet<number> {
  const shown = new Set<number>();
  const taken: [number, number][] = [];
  const pushed: { x: number; from: number; to: number }[] = [];
  for (const { x, width } of labels) {
    if (x < 0 || x > bandWidth) continue;
    const centred = x - width / 2;
    const from = Math.max(LABEL_EDGE, Math.min(centred, bandWidth - LABEL_EDGE - width));
    if (from !== centred) pushed.push({ x, from, to: from + width });
    else {
      shown.add(x);
      taken.push([from, from + width]);
    }
  }
  for (const { x, from, to } of pushed) {
    if (taken.some(([a, b]) => from < b + 2 && to > a - 2)) continue;
    shown.add(x);
    taken.push([from, to]);
  }
  return shown;
}

/** The clock time of an instant; inside the hour a clock change doubles it
    carries its offset (`02:30 GMT+2`), so the two readings differ. */
export function timeText(formats: Formats, instant: number): string {
  const text = formats.time(new Date(instant), false);
  return inDoubledHour(instant, formats.timeZone)
    ? `${text} ${formats.offset(new Date(instant))}`
    : text;
}

/** How a text writes its dates: short where the plan and the view in question
    lie within one calendar year of the zone, with the year otherwise - over
    more than one, "01/07" alone would not say which. The view ends before its
    last instant, so one that ends at New Year's midnight stays in the old year. */
export function dateIn(formats: Formats, plan: readonly [number, number], view: readonly [number, number]): (date: Date) => string {
  const year = (instant: number) => zoneFields(instant, formats.timeZone).year;
  return year(Math.min(plan[0], view[0])) === year(Math.max(plan[1], view[1] - 1)) ? formats.dateShort : formats.date;
}

/** The sentence that says the present moment, for the summary and the table's
    caption: dated as the other texts are, and with the year where the present
    lies in another one. */
export function presentText(
  formats: Formats,
  wording: Wording,
  now: number,
  plan: readonly [number, number],
  view: readonly [number, number],
): string {
  const date = dateIn(formats, [Math.min(plan[0], now), Math.max(plan[1], now + 1)], view);
  return wording.scheduleNow(`${date(new Date(now))} ${timeText(formats, now)}`);
}

/** The year a view lies in, or both where it crosses a New Year. */
export function yearsText(formats: Formats, view: readonly [number, number]): string {
  const [first, last] = [view[0], view[1] - 1].map((at) => monthText(formats, at, 12));
  return first === last ? first! : `${first}–${last}`;
}

/** The narrowest and the widest span zoom may reach. */
export interface ZoomLimits {
  readonly min: number;
  readonly max: number;
}

/** Zoom by `factor` (below 1 is closer) around `anchor`, which keeps its place;
    the span stays within the limits. A span that already lies outside them
    stays as it is on the way further out, or in: a step never turns around. */
export function zoomDomain(
  domain: readonly [number, number],
  anchor: number,
  factor: number,
  limits: ZoomLimits,
): [number, number] {
  const span = domain[1] - domain[0];
  if (!(span > 0)) return [domain[0], domain[1]];
  const next = Math.min(Math.max(limits.max, span), Math.max(Math.min(limits.min, span), span * factor));
  const share = (anchor - domain[0]) / span;
  const from = anchor - share * next;
  return [from, from + next];
}

/** Pan: both ends move by the same amount. */
export function panDomain(domain: readonly [number, number], delta: number): [number, number] {
  return [domain[0] + delta, domain[1] + delta];
}

/** The wall-clock time of a working time, within the calendar's extent: a
    calendar has no wall clock before 0 or after its total. */
export function wallClockWithin(working: number, input: CalendarInput): number {
  const calendar = calendarFrom(input);
  if (calendar.intervals.length === 0) return working;
  return toWallClock(Math.max(0, Math.min(calendar.total, working)), calendar);
}

/** The wall-clock extent of the part of a domain that exists. */
function wallExtentWithin(domain: readonly [number, number], input: CalendarInput): [number, number] {
  return [wallClockWithin(domain[0], input), wallClockWithin(domain[1], input)];
}
