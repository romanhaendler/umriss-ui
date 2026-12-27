/* The model of the alarm list: from alarms, their types and an as-of time comes
   the projection - with derived fields, handed to the table's pipeline.

   The library RECEIVES alarms; it GENERATES none. Whoever turns a measured
   value into an alarm decides about bounds, sampling rates, suppression and a
   clock - all of them the application's decisions, with the application's
   consequences. The tree draws the same line when it reports that a branch
   was opened instead of fetching its children (ADR-0078).

   The lifecycle state is ONE field with FOUR values, not two booleans. A pair
   of booleans invites `if (active)`, and precisely that filter is the error:
   it loses the fleeting alarm - it came, it went, nobody saw it - and that is
   the alarm most worth investigating.

   The model suppresses nothing. It marks floods and chatter; which alarm a
   human sees the application decides, not a user-interface library. The only
   removal it performs is the fourth position: resolved and acknowledged is
   done.

   Nothing here reads a clock. The as-of time is a parameter. */

import type { Formats } from "@umriss-ui/core";
import { DEFAULT_WORDING } from "@umriss-ui/core";
import type { Wording } from "@umriss-ui/core";
import { tableModel } from "@umriss-ui/table";
import type { ModelColumn, SortLevel, TableProjection, TableInput } from "@umriss-ui/table";

/* --- Priority ----------------------------------------------------------- */

/** Four levels. Not two, because an alarm system orders the urgency of acting
    more finely than a limit does; not seven, because every level above about
    four gets used as a synonym of the one below it.

    This is a DIFFERENT scale from the severity of a limit (which has two), on a
    different object. The mapping between the two is the caller's, in his code,
    where the application's convention stands. */
export type Priority = "critical" | "high" | "medium" | "low";

/** From the most urgent to the last - the order of the scale. */
export const PRIORITIES: readonly Priority[] = ["critical", "high", "medium", "low"];

/** 0 is the most urgent. Sorted ascending it stands on top. */
export const priorityRank = (priority: Priority): number =>
  PRIORITIES.indexOf(priority);

/* --- Lifecycle state ---------------------------------------------------- */

/** One field, four values. On screen: "In alarm" or "Returned", unacknowledged
    or acknowledged. `resolved-unacknowledged` is the fleeting alarm and the
    reason why no pair of booleans stands here. */
export type LifecycleState =
  | "active-unacknowledged"
  | "active-acknowledged"
  | "resolved-unacknowledged"
  | "resolved-acknowledged";

/** Whether the condition still holds: active, acknowledged or not. */
export const isActive = (state: LifecycleState): boolean =>
  state === "active-unacknowledged" || state === "active-acknowledged";

/** Whether someone has acknowledged the alarm, active or resolved. */
export const isAcknowledged = (state: LifecycleState): boolean =>
  state === "active-acknowledged" || state === "resolved-acknowledged";

/** Resolved and acknowledged: the only position that leaves the list. */
export const isDone = (state: LifecycleState): boolean => state === "resolved-acknowledged";

/** What can happen to an alarm. The caller reports the event; what it means the
    model knows. */
export type Transition = "raised" | "acknowledged" | "resolved";

/**
 * The transition as pure calculation.
 *
 * `raised` always leads to `active-unacknowledged`, even out of an
 * acknowledged position: a renewed occurrence of the condition is a new
 * event and demands that somebody see it again.
 *
 * Pass `lifecycleAt(alarm, now)`, not the stored field: after a shelve has
 * ended, the stored field may still say acknowledged where the list asks for
 * an acknowledgement, and "resolved" would then take the alarm off unseen. The
 * same holds before `disable` or `unsnooze` drop an ended shelve's record.
 */
export function nextLifecycleState(state: LifecycleState, transition: Transition): LifecycleState {
  switch (transition) {
    case "raised":
      return "active-unacknowledged";
    case "acknowledged":
      return isActive(state) ? "active-acknowledged" : "resolved-acknowledged";
    case "resolved":
      return isAcknowledged(state) ? "resolved-acknowledged" : "resolved-unacknowledged";
  }
}

/* --- Availability ------------------------------------------------------- */

/** Whether an alarm is in front of the people watching the list. On screen
    `"snoozed"` reads "Shelved", `"suppressed"` "Suppressed by design" and
    `"disabled"` "Out of service" - the second
    field beside the lifecycle (ISA-18.2's special states).

    A second field and never a fifth value of the lifecycle, by the same rule
    that made the lifecycle one field: one state, one field. The two answer
    different questions - what happened to the condition, and whether anyone
    is meant to see it now - and a snoozed alarm keeps its lifecycle
    underneath: when the snooze ends it comes back active and unacknowledged
    if that is what it is.

    `suppressed` has no transition here. It is the application's logic that
    suppresses (a service that is switched off raises no error-rate alarm),
    and the application writes the field from that logic. */
export type Availability = "in-service" | "snoozed" | "suppressed" | "disabled";

/** In service first, then by how near each is to coming back: snoozed (a
    person's own decision, with an end), suppressed, disabled. The order of
    the default sort. */
export const AVAILABILITIES: readonly Availability[] = [
  "in-service",
  "snoozed",
  "suppressed",
  "disabled",
];

/** A shelve - the screen's word for a snooze: a person's own, time-limited
    decision to take an alarm out of the way. */
export interface Snooze {
  /** When it ends, in milliseconds. Reaching it is enough. */
  until: number;
  /** Who snoozed it - a snooze is tracked, not anonymous. */
  by: string;
  /** Why, when the application asked for one. The list shows it in the badge's tip and in what is spoken. */
  reason?: string;
}

/** Everything but in service: still in the list, drawn neutrally and counted,
    never removed. The screen counts these as "Suppressed or shelved". "Not absent, only deliberately hidden." */
export const isHidden = (availability: Availability): boolean =>
  availability !== "in-service";

/* Not "asOf >= until": a missing record or an end that is not a number (an
   ISO string from JSON) makes that false for ever and hides the alarm for
   good. Asking whether the as-of time is still before the end fails safe: what
   cannot be read has ended. */
function snoozeEnded(alarm: Alarm, asOf: number): boolean {
  const until: unknown = (alarm.snooze as Snooze | undefined)?.until;
  return !(typeof until === "number" && asOf < until);
}

/**
 * The availability at the as-of time. A snooze that has reached its end is in
 * service again - by the model's clock, not by a timer: nothing here reads a
 * clock, and a timer in a user-interface library would bring a snoozed alarm
 * back only while a browser tab happens to be open.
 */
export function availabilityAt(alarm: Alarm, asOf: number): Availability {
  if (alarm.availability === "snoozed") return snoozeEnded(alarm, asOf) ? "in-service" : "snoozed";
  return alarm.availability ?? "in-service";
}

/** The lifecycle at a time: the stored one, except that an alarm whose shelve
    has ended and which is still active is in alarm and unacknowledged again.

    A shelve exists so that the alarm is not forgotten: one that ends on a
    condition still present must call somebody once more, whatever was
    acknowledged before it. ISA-18.2 does not settle what an expired shelve
    does; one vendor (Elipse) returns it this way, and so does this model.
    One reading serves the projection, `countAcknowledgeable` and
    `acknowledge`, so the number named and the action cannot drift.

    A shelve ended by hand (`unsnooze`) leaves no record and keeps the
    lifecycle underneath. A resolved alarm keeps its lifecycle too: there is
    nothing to see again. */
export function lifecycleAt(alarm: Alarm, asOf: number): LifecycleState {
  return alarm.availability === "snoozed" && snoozeEnded(alarm, asOf) && isActive(alarm.lifecycle)
    ? "active-unacknowledged"
    : alarm.lifecycle;
}

/* The four transitions. Pure, one alarm in and one out; the application
   performs them, the model never does - as with acknowledging. A transition
   that does not apply returns the same object, so that a caller can see that
   nothing happened. */

/** Shelves ("Shelve" on screen) an alarm in service, or snoozes anew what is snoozed. A disabled
    or suppressed alarm stays as it is: the stronger removal is not
    overwritten by the weaker one, or the end of the snooze would put an alarm
    disabled for maintenance back in service. */
export function snooze(alarm: Alarm, until: number, by: string, reason?: string): Alarm {
  if (alarm.availability === "disabled" || alarm.availability === "suppressed") return alarm;
  return { ...alarm, availability: "snoozed", snooze: reason === undefined ? { until, by } : { until, by, reason } };
}

/** Ends a shelve before its time ("Unshelve" on screen). The lifecycle
    underneath is kept as it was. */
export function unsnooze(alarm: Alarm): Alarm {
  if (alarm.availability !== "snoozed") return alarm;
  return { ...alarm, availability: "in-service", snooze: undefined };
}

/** Takes an alarm out of service ("Out of service" on screen) - from service or from a snooze. A suppressed alarm
    stays as it is: that field is the application's logic's, and `enable`
    would otherwise hand it back in service with the suppression lost. */
export function disable(alarm: Alarm): Alarm {
  if (alarm.availability === "disabled" || alarm.availability === "suppressed") return alarm;
  return { ...alarm, availability: "disabled", snooze: undefined };
}

/** Returns a disabled alarm to service. Only that one: a snooze ends by
    `unsnooze` or its time, a suppression by the application's logic. */
export function enable(alarm: Alarm): Alarm {
  if (alarm.availability !== "disabled") return alarm;
  return { ...alarm, availability: "in-service" };
}

/* --- Return band (hysteresis, dead band) -------------------------------- */

/** The triggering bound and the return band of an alarm type.

    With an upper bound the return value lies below it, with a lower one above
    it. That is the dead band: it keeps the value sitting on the bound from
    producing a hundred alarms. */
export interface ReturnBand {
  /** `upper`: the alarm comes when the value rises above the bound.
      `lower`: it comes when the value falls below it. */
  direction: "upper" | "lower";
  /** The bound that triggered the alarm. Stands here so that the condition is
      described completely in one place - for the decision about resolving it is
      expressly not read. */
  limit?: number;
  /** The value the reading must come back past before the alarm resolves. */
  returnTo: number;
}

/**
 * Has the value come back far enough for an active alarm to resolve? The value
 * must come back past the return value, not merely past the bound that
 * triggered the alarm - which is why `limit` does not appear in this
 * calculation.
 *
 * The condition of resolving, not that of raising: that a measured value raises
 * an alarm the caller's process layer decides. It lives here because only this
 * module knows what the alarm just was.
 *
 * The return value itself belongs to the return: reaching it is enough.
 */
export const hasReturned = (band: ReturnBand, value: number): boolean =>
  band.direction === "upper" ? value <= band.returnTo : value >= band.returnTo;

/* --- Alarm type and alarm ----------------------------------------------- */

/** The condition that can become true. Not the alarm itself.

    Frequency, chatter and flood are statements about a TYPE over a window and
    cannot be expressed without it. */
export interface AlarmType {
  id: string;
  label: string;
  priority: Priority;
  /** The dead band, when the type has one. */
  returnBand?: ReturnBand;
}

/** One occurrence of a type.

    `lifecycle` is the truth about the position; the two points in time are
    trimmings for the display. The other way round it would be a pair of
    booleans in disguise.

    `availability` is the second field, and its union with the snooze is why
    this is a type and not an interface: a snoozed alarm without an end cannot
    be written down. A snooze without an end is the snooze ISA-18.2 warns
    against - an alarm switched off that nobody will remember switching off. */
export type Alarm = AlarmBase & AlarmAvailability;

/** What every alarm has, whatever its availability: its id, its type, its
    place in the lifecycle and its moments. */
export interface AlarmBase {
  id: string;
  /** Id of the alarm type. */
  type: string;
  lifecycle: LifecycleState;
  /** The moment of coming, in milliseconds. */
  raised: number;
  /** The moment of resolving; while the alarm is active: none. */
  resolved?: number;
  /** The moment of the acknowledgement, as long as unacknowledged: none. */
  acknowledgedAt?: number;
  /** The application's trip or unit: the set of alarms one cause raises. The
      earliest alarm of a group is its first-out, in the standards' sense - the
      first of a group or a trip. An alarm without a group is never first-out. */
  group?: string;
  /** The application's own order, for alarms whose `raised` collide: the lower
      one is first. */
  sequence?: number;
}

/** Whether an alarm is in service, and while it is snoozed until when and by
    whom. */
export type AlarmAvailability =
  | {
      /** Without a statement: in service. */
      availability?: Exclude<Availability, "snoozed">;
      snooze?: undefined;
    }
  | {
      availability: "snoozed";
      /** Until when, and by whom. */
      snooze: Snooze;
    };

/* --- Window, frequency, flood ------------------------------------------- */

/* The window reaches from `asOf - windowMs` (exclusive) to `asOf` (inclusive):
   the last `windowMs` milliseconds, and whatever lies after the as-of time is
   the future and does not count. */
const inWindow = (time: number, windowMs: number, asOf: number): boolean =>
  time > asOf - windowMs && time <= asOf;

/** How many of the points in time lie within the window. Pure, with the as-of
    time as a parameter. */
export const countInWindow = (
  times: readonly number[],
  windowMs: number,
  asOf: number,
): number => times.reduce((total, time) => total + (inWindow(time, windowMs, asOf) ? 1 : 0), 0);

/** Frequency per alarm type within the window. Grouped by TYPE, not by
    occurrence - a chattering source is one problem, not forty. */
export function frequencyByType(
  alarms: readonly Alarm[],
  windowMs: number,
  asOf: number,
): Map<string, number> {
  const per = new Map<string, number>();
  for (const alarm of alarms) {
    if (!inWindow(alarm.raised, windowMs, asOf)) continue;
    per.set(alarm.type, (per.get(alarm.type) ?? 0) + 1);
  }
  return per;
}

/** From when a type counts as chattering. */
export interface ChatterRule {
  /** Length of the window in milliseconds. */
  windowMs: number;
  /** From how many occurrences within the window. Reaching it is enough. */
  atLeast: number;
}

/** From when a set of alarms is a flood. ISA-18.2's reference is more than 10
    alarms in 10 minutes per operating position, which is
    `{ windowMs: 600000, atLeast: 11 }` over one position's alarms. There is no
    default: which alarms make up a position is the application's. */
export interface FloodRule {
  windowMs: number;
  /** From how many alarms within the window - across all types, because one
      fault drags nine others with it. Reaching it is enough. */
  atLeast: number;
}

/** A flood that has been detected. A marking, not a suppression: the alarms all
    stay in the list. */
export interface Flood {
  /** Earliest and latest moment of the alarms involved - so that the interface
      can say "forty alarms in 82 seconds". */
  from: number;
  to: number;
  count: number;
  /** The window of the rule that found it, in milliseconds; `detectFlood`
      always sets it. */
  windowMs?: number;
  /** Ids of the alarms involved. */
  alarms: readonly string[];
  /** Id of the flood's earliest alarm, by the same rule as first-out. The list
      shows it as "first in flood", umriss's own mark, not as first-out. */
  first: string;
}

/** The window of the flood rate: ten minutes, ISA-18.2's reference. */
export const RATE_WINDOW_MS = 600_000;

/** Whether `a` comes before `b`: the earlier `raised`, then the lower
    `sequence`. Equal on both, `a` does not come before, so a scan that
    replaces only on "before" keeps the first of the input. */
const before = (a: Alarm, b: Alarm): boolean =>
  a.raised !== b.raised ? a.raised < b.raised : (a.sequence ?? Infinity) < (b.sequence ?? Infinity);

function earliest(alarms: readonly Alarm[]): Alarm {
  let best = alarms[0]!;
  for (const alarm of alarms) if (before(alarm, best)) best = alarm;
  return best;
}

function smallest(values: readonly number[]): number {
  let m = Number.POSITIVE_INFINITY;
  for (const w of values) if (w < m) m = w;
  return m;
}

function largest(values: readonly number[]): number {
  let m = Number.NEGATIVE_INFINITY;
  for (const w of values) if (w > m) m = w;
  return m;
}

/**
 * Is there a flood in the window before the as-of time? Pure calculation over
 * timestamps, with window, threshold and as-of time as parameters.
 * @returns The flood, or `null` when fewer alarms than the rule's `atLeast`
 * were raised in its window.
 */
export function detectFlood(
  alarms: readonly Alarm[],
  rule: FloodRule,
  asOf: number,
): Flood | null {
  const involved = alarms.filter((m) => inWindow(m.raised, rule.windowMs, asOf));
  if (involved.length < rule.atLeast) return null;
  const times = involved.map((m) => m.raised);
  return {
    // No spread: a flood is the case with many elements, and an argument list
    // of that size blows the call stack at some point. A loop cannot.
    from: smallest(times),
    to: largest(times),
    count: involved.length,
    windowMs: rule.windowMs,
    alarms: involved.map((m) => m.id),
    first: earliest(involved).id,
  };
}

/** The flood mark's words: the rate of the last ten minutes, and, where a
    longer rule still holds a flood with nothing that new, its own count over
    its own window. */
export function floodText(flood: Flood, rate: number, wording: Wording, count: Formats["count"]): string {
  const own = rate === 0 && flood.windowMs !== undefined;
  const flooded = own ? flood.count : rate;
  const minutes = (own ? flood.windowMs! : RATE_WINDOW_MS) / 60_000;
  return wording.alarmFloodHint(flooded, minutes, { count: count(flooded), minutes: count(minutes) });
}

/* --- Acknowledging ------------------------------------------------------ */

/** How many of the named alarms an acknowledgement would actually change. The
    same condition as `acknowledge`, so that the number the interface names
    beforehand and what happens afterwards cannot drift apart. */
export function countAcknowledgeable(
  alarms: readonly Alarm[],
  ids: Iterable<string>,
  asOf: number,
): number {
  const set = new Set(ids);
  return alarms.reduce(
    (total, m) => total + (set.has(m.id) && !isAcknowledged(lifecycleAt(m, asOf)) ? 1 : 0),
    0,
  );
}

/** What `acknowledge` returns: the alarms afterwards, and how many it changed. */
export interface Acknowledgement {
  alarms: Alarm[];
  /** How many alarms the acknowledgement actually changed. Acknowledging twice
      yields the same set but not the same number - which is why it stands
      here. */
  count: number;
}

/** Acknowledges the named alarms at the named time. Unknown ids are passed
    over, what is already acknowledged stays as it is. An alarm whose shelve
    ended at or before `time` is acknowledged as the unacknowledged alarm it
    has become, and loses the ended shelve record. */
export function acknowledge(
  alarms: readonly Alarm[],
  ids: Iterable<string>,
  time: number,
): Acknowledgement {
  const set = new Set(ids);
  let count = 0;
  const next = alarms.map((m) => {
    const state = lifecycleAt(m, time);
    if (!set.has(m.id) || isAcknowledged(state)) return m;
    count += 1;
    const ended = m.availability === "snoozed" && snoozeEnded(m, time);
    const base = ended ? { ...m, availability: "in-service" as const, snooze: undefined } : m;
    return { ...base, lifecycle: nextLifecycleState(state, "acknowledged"), acknowledgedAt: time };
  });
  return { alarms: next, count };
}

/* --- The row ------------------------------------------------------------ */

/** An alarm with everything the list and the order need to know about it.
    Derived, never stored. */
export interface AlarmRow {
  /** Id of the alarm - the key for selection and acknowledgement. */
  id: string;
  alarm: Alarm;
  type: AlarmType;
  /** At the as-of time: an alarm back from an ended shelve is unacknowledged here. */
  lifecycle: LifecycleState;
  /** At the as-of time: an expired snooze is already back in service here. */
  availability: Availability;
  priority: Priority;
  /** 0 is the most urgent. For the sort. */
  rank: number;
  /** Since the coming, from the as-of time passed in. */
  age: number;
  /** How long the condition was true - until the resolving, otherwise until the
      as-of time. Not the same thing as the age. */
  duration: number;
  /** Occurrences of this TYPE within the window; without a chatter rule: all of
      them up to the as-of time. */
  frequency: number;
  /** The TYPE chatters. A marking on each of its rows. */
  chatters: boolean;
  /** This alarm belongs to the flood that was detected. */
  inFlood: boolean;
  /** The first alarm of its group, done ones included. */
  firstOut: boolean;
}

/** Ids of the columns that are sorted, searched and ordered in. */
export type AlarmColumn =
  | "type"
  | "lifecycle"
  | "availability"
  | "priority"
  | "acknowledgement"
  | "raised"
  | "age"
  | "frequency";

/**
 * The columns of the alarm model, labelled from a wording.
 *
 * Described only for the pipeline - how a value is read and compared - not for
 * presentation. The cells stay the caller's, exactly as with the table. The
 * label, though, lands in the column menu and the CSV header row, and that is
 * why it comes from the wording: the module is pure and can read no context, so
 * it is given one - like `standardPresets`.
 *
 * @experimental a minor release may change it.
 */
export const alarmColumns = (wording: Wording): readonly ModelColumn<AlarmRow, AlarmColumn>[] => [
  {
    id: "type",
    label: wording.alarmColumnAlarm,
    value: (row) => row.type.label,
    searchable: true,
    hideable: false,
  },
  { id: "lifecycle", label: wording.alarmColumnLifecycleState, value: (row) => row.lifecycle, searchable: true },
  /* The rank, like the priority: the column exists for the first level of the
     order. */
  { id: "availability", label: wording.alarmColumnAvailability, value: (row) => AVAILABILITIES.indexOf(row.availability) },
  { id: "priority", label: wording.alarmColumnPriority, value: (row) => row.rank },
  /* A column of its own instead of a glance at the lifecycle state: the second
     level of the order asks only about the acknowledgement and expressly not
     about whether the alarm is still active. Otherwise the fleeting alarm
     falls back down again. */
  { id: "acknowledgement", label: wording.alarmColumnAcknowledgement, value: (row) => (isAcknowledged(row.lifecycle) ? 1 : 0) },
  { id: "raised", label: wording.alarmColumnRaised, value: (row) => row.alarm.raised },
  { id: "age", label: wording.alarmColumnAge, value: (row) => row.age },
  { id: "frequency", label: wording.alarmColumnFrequency, value: (row) => row.frequency },
];

/** The columns with the default labels - for callers without a wording.
    @experimental a minor release may change it. */
export const ALARM_COLUMNS: readonly ModelColumn<AlarmRow, AlarmColumn>[] = alarmColumns(DEFAULT_WORDING);

/** In service before hidden, then priority, then acknowledgement, then time -
    the worst first, not the newest. As levels of the existing multi-level
    sort, so that a caller replaces one value instead of fighting against a
    hard-wired comparison.

    Availability stands first because a snoozed alarm of high priority is a
    decision already taken; above an active one of medium priority it would
    take the first glance from the alarm nobody has decided about.
    @experimental a minor release may change it. */
export const DEFAULT_ORDER: readonly SortLevel<AlarmColumn>[] = [
  { column: "availability", direction: "asc" },
  { column: "priority", direction: "asc" },
  { column: "acknowledgement", direction: "asc" },
  { column: "raised", direction: "desc" },
];

/* --- The model ---------------------------------------------------------- */

/** The input of `alarmModel`: the alarms, their types, the as-of time, and
    the rules for chatter and floods. */
export interface AlarmInput {
  alarms: readonly Alarm[];
  /** The catalogue of conditions. An alarm whose type is missing is not thrown
      away. */
  types: readonly AlarmType[];
  /** A `Date` or milliseconds since the epoch. The age and every window hang on
      it; nothing reads a clock. */
  asOf: Date | number;
  /** Without it `frequency` counts every occurrence up to the as-of time and
      `chatters` stays false. */
  chatter?: ChatterRule;
  /** Without it no flood is detected and nothing is marked. */
  flood?: FloodRule;
  /** Show the alarms that are done as well (resolved and acknowledged).
      Default: no - that is the only removal the model performs. */
  keepDone?: boolean;
  /** The columns of the projection; without a statement `ALARM_COLUMNS`.
      Whoever changes the label in the column menu or the CSV header row passes
      `alarmColumns(wording)`. */
  columns?: readonly ModelColumn<AlarmRow, AlarmColumn>[];
}

/** What `alarmModel` returns: the table's projection of the alarm rows -
    filtered, sorted, paged -, and beside it the flood and the counts the list
    announces. Give it to `AlarmList` as `view`.
    @experimental a minor release may change it. */
export interface AlarmProjection extends TableProjection<AlarmRow, AlarmColumn> {
  /** The flood that was detected, when a rule was given and it applies. A
      marking beside the complete list, not a replacement for it. */
  flood: Flood | null;
  /** The alarms raised in the ten minutes before the as-of time, whatever
      their state: the figure the flood mark names. */
  rate: number;
  /** Active and unacknowledged within the filtered set - the number for the
      polite screen reader. From the filtered set, not from the visible page,
      like every figure in this house. Only alarms in service count: the
      number calls somebody over, and a hidden alarm is one it must not call
      to. */
  activeUnacknowledged: number;
  /** The same alarms as `activeUnacknowledged`, counted per priority. */
  unacknowledgedByPriority: Record<Priority, number>;
  /** Hidden within the filtered set: snoozed, suppressed, disabled. They are
      in the list; this is how many. */
  hiddenAlarms: number;
  /** Before any filter: how many alarms the list would hold, and how many of
      them `activeUnacknowledged` would count. A filtered list reads both, so
      that it never says there is nothing while there is. */
  unfiltered: { alarms: number; activeUnacknowledged: number };
}

/** Active, unacknowledged and in service: the alarm that calls somebody over. */
export const isWaiting = (row: AlarmRow) => row.lifecycle === "active-unacknowledged" && !isHidden(row.availability);

/** When an alarm was raised: the time of day alone on the as-of day; a day
    before it, the date as well. */
export function raisedText(row: AlarmRow, formats: Formats): string {
  const raised = new Date(row.alarm.raised);
  return formats.date(raised) === formats.date(new Date(row.alarm.raised + row.age)) ? formats.time(raised, true) : formats.dateTime(raised, true);
}

/** For an alarm without an entry in the catalogue. Classified high: an alarm
    whose condition we do not know must not slide downwards, and "critical" is
    kept for what the application has rationalised as such. */
const unknownType = (id: string): AlarmType => ({
  id,
  label: id,
  priority: "high",
});

/**
 * Alarms, types and an as-of time become rows with derived fields and are then
 * handed through the table's pipeline: filter -> sort -> page. Everything the
 * table guarantees still holds.
 *
 * `input.sort` without a statement means the default order; expressly `null`
 * means input order.
 *
 * @experimental a minor release may change it.
 */
export function alarmModel(
  input: AlarmInput,
  state: TableInput<AlarmRow, AlarmColumn> = {},
): AlarmProjection {
  const {
    alarms,
    types,
    chatter,
    flood,
    keepDone = false,
    columns = ALARM_COLUMNS,
  } = input;
  const asOf = input.asOf instanceof Date ? input.asOf.getTime() : input.asOf;

  const catalogue = new Map(types.map((type) => [type.id, type]));
  const frequency = frequencyByType(alarms, chatter?.windowMs ?? Infinity, asOf);
  const detectedFlood = flood ? detectFlood(alarms, flood, asOf) : null;
  const inFlood = new Set(detectedFlood?.alarms ?? []);
  const firstOfGroup = new Map<string, Alarm>();
  for (const alarm of alarms) {
    if (alarm.group === undefined) continue;
    const best = firstOfGroup.get(alarm.group);
    if (best === undefined || before(alarm, best)) firstOfGroup.set(alarm.group, alarm);
  }

  const rows: AlarmRow[] = alarms
    .filter((alarm) => keepDone || !isDone(alarm.lifecycle))
    .map((alarm) => {
      const type = catalogue.get(alarm.type) ?? unknownType(alarm.type);
      const count = frequency.get(alarm.type) ?? 0;
      return {
        id: alarm.id,
        alarm,
        type,
        lifecycle: lifecycleAt(alarm, asOf),
        availability: availabilityAt(alarm, asOf),
        priority: type.priority,
        rank: priorityRank(type.priority),
        age: asOf - alarm.raised,
        /* Never negative: the source's clock may run ahead of the screen's. */
        duration: Math.max(0, (alarm.resolved ?? asOf) - alarm.raised),
        frequency: count,
        chatters: chatter !== undefined && count >= chatter.atLeast,
        inFlood: inFlood.has(alarm.id),
        firstOut: alarm.group !== undefined && firstOfGroup.get(alarm.group) === alarm,
      };
    });

  const projection = tableModel(rows, columns, {
    ...state,
    sort: state.sort === undefined ? DEFAULT_ORDER : state.sort,
  });

  return {
    ...projection,
    flood: detectedFlood,
    rate: countInWindow(alarms.map((alarm) => alarm.raised), RATE_WINDOW_MS, asOf),
    activeUnacknowledged: projection.filtered.filter(isWaiting).length,
    unfiltered: { alarms: rows.length, activeUnacknowledged: rows.filter(isWaiting).length },
    unacknowledgedByPriority: projection.filtered.reduce(
      (counts, row) => {
        if (isWaiting(row)) counts[row.priority] += 1;
        return counts;
      },
      { critical: 0, high: 0, medium: 0, low: 0 } as Record<Priority, number>,
    ),
    hiddenAlarms: projection.filtered.reduce(
      (total, row) => total + (isHidden(row.availability) ? 1 : 0),
      0,
    ),
  };
}
