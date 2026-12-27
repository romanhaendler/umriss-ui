/* Time and the change of daylight saving time. A local wall-clock time can be
   missing (when summer time begins) or occur twice (when winter time begins).
   Both are recognised and treated honestly instead of being shifted in silence.

   This lies here and not in the DateTimePicker, because the DateTimeRangePicker
   needs the same parts - a picker is no home for shared logic. */

import { zoneFields, zoneInstant } from "../../lib/zone";
import { asciiDigits } from "./typed";

export type DstStatus =
  | { kind: "ok"; date: Date }
  | { kind: "missing"; date: Date }
  | { kind: "ambiguous"; earlier: Date; later: Date };

const matchesWallTime = (d: Date, h: number, m: number, s: number, timeZone: string | undefined) => {
  const f = zoneFields(d, timeZone);
  return f.hours === h && f.minutes === m && f.seconds === s;
};

/** Resolves a wall-clock time of a zone (`undefined`: the reader's) into an
    instant and reports the doubtful cases. */
export function resolveLocalTime(
  year: number,
  month: number,
  day: number,
  h: number,
  m: number,
  s: number,
  timeZone?: string,
): DstStatus {
  const d = zoneInstant({ year, month, day, hours: h, minutes: m, seconds: s }, timeZone);

  // The missing hour: the clock shifts forward automatically.
  if (!matchesWallTime(d, h, m, s, timeZone)) {
    return { kind: "missing", date: d };
  }

  /* The doubled time: when the clocks fall back, the same wall-clock time exists
     again one change of the zone's offset away - an hour in most zones, half an
     hour in Lord Howe. The change is read from the zone's offsets a day either
     side, not assumed. */
  const oneDay = 86_400_000;
  const offsetAt = (t: number) => {
    const f = zoneFields(new Date(t), timeZone);
    return Date.UTC(f.year, f.month, f.day, f.hours, f.minutes, f.seconds) - Math.floor(t / 1000) * 1000;
  };
  const here = offsetAt(d.getTime());
  const fellBackSince = offsetAt(d.getTime() - oneDay) - here;
  if (fellBackSince > 0 && matchesWallTime(new Date(d.getTime() - fellBackSince), h, m, s, timeZone)) {
    return { kind: "ambiguous", earlier: new Date(d.getTime() - fellBackSince), later: d };
  }
  const fallsBackAfter = here - offsetAt(d.getTime() + oneDay);
  if (fallsBackAfter > 0 && matchesWallTime(new Date(d.getTime() + fallsBackAfter), h, m, s, timeZone)) {
    return { kind: "ambiguous", earlier: d, later: new Date(d.getTime() + fallsBackAfter) };
  }

  return { kind: "ok", date: d };
}

/** Which of the two identical wall-clock times of a doubled hour is meant. */
export type DstChoice = "earlier" | "later";

/**
 * The choice an existing instant has already made.
 *
 * A picker that reopens a value decomposes it into wall-clock fields and loses
 * in doing so which of the two occurrences it was. Without this question a
 * later 02:30 opened as the earlier one and slipped back by an hour on the next
 * "Apply".
 *
 * "later" only for the later occurrence of a doubled hour; every unambiguous
 * time is "earlier", the pickers' default.
 */
export function dstChoiceFor(instant: Date, timeZone?: string): DstChoice {
  const f = zoneFields(instant, timeZone);
  const status = resolveLocalTime(f.year, f.month, f.day, f.hours, f.minutes, f.seconds, timeZone);
  /* Greater-or-equal instead of equal: the milliseconds of the value stand in
     no field, and a whole hour lies between the two occurrences. */
  return status.kind === "ambiguous" && instant.getTime() >= status.later.getTime() ? "later" : "earlier";
}

/**
 * An exact instant, truncated to the picker's resolution - to the minute, and
 * with `withSeconds` to the second.
 *
 * It is calculated on the time axis and not through the wall-clock time: a
 * `setSeconds(0)` resolves a doubled wall-clock time to the earlier one
 * according to ECMAScript, which would turn the later 02:30 into the earlier
 * one. An instant that is already settled has nothing to resolve.
 */
export function truncateInstant(instant: Date, withSeconds: boolean): Date {
  const step = withSeconds ? 1_000 : 60_000;
  return new Date(Math.floor(instant.getTime() / step) * step);
}

export const pad2 = (n: number) => String(n).padStart(2, "0");

/** What a key or a paste brought, with full-width and Arabic digits and signs as ASCII ones. */
export const typedText = (text: string) => asciiDigits(text.normalize("NFKC"));

/** The time of day a pasted text names - "14:30", "1430", "2:30 PM", a date with a time, "14:30 Uhr" - as hour,
    minute and second; `null` where it is none. A text with a zone offset is none: it names an instant, not a wall clock. */
export function readTime(text: string): [hour: number, minute: number, second: number] | null {
  const bare = typedText(text)
    .trim()
    .replace(/^\d{1,4}([-./])\d{1,2}\1\d{1,4}(?:,\s*|\s+|T)/, "")
    .replace(/\s*uhr$/i, "");
  const half = /\s*([ap])\.?(?:m\.?)?$/i.exec(bare);
  const clock = half ? bare.slice(0, half.index) : bare;
  const match =
    /^(\d{1,2})\s*[:.h]\s*(\d{1,2})(?:[:.](\d{1,2})(?:[.,]\d+)?)?$/i.exec(clock) ??
    /^(\d{1,2})(\d{2})(\d{2})?$/.exec(clock) ??
    // "2 pm" has no minutes; a bare number without am or pm is no time.
    (half ? /^(\d{1,2})$/.exec(clock) : null);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  const second = Number(match[3] ?? 0);
  if (half) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (half[1]!.toLowerCase() === "p" ? 12 : 0);
  }
  return hour > 23 || minute > 59 || second > 59 ? null : [hour, minute, second];
}

/** Resolves the day and the typed hour, minute and second fields of a picker
    (clamped to 23, 59, 59; the seconds count only with `withSeconds`). */
export const resolveFields = (
  day: Date | null,
  time: { hour: string; minute: string; second: string },
  withSeconds: boolean,
  timeZone?: string,
): DstStatus | null => {
  if (!day) return null;
  return resolveLocalTime(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    Math.min(23, Number.parseInt(time.hour, 10) || 0),
    Math.min(59, Number.parseInt(time.minute, 10) || 0),
    withSeconds ? Math.min(59, Number.parseInt(time.second, 10) || 0) : 0,
    timeZone,
  );
};
