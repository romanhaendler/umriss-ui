/* The reading of a typed date. A pure function of the text and the formats in
   use: no React, no clock of its own (`today` is injectable). */

import type { Formats } from "../../lib/language/formats";
import { dayShown } from "./zoned";

type Part = "d" | "m" | "y";

/* A date whose three parts all differ, so that the formats' output tells which
   part stands where. */
const SAMPLE = new Date(2031, 11, 25);

/* The sample as the formats write it: the zone's noon of that day, so that a
   named zone shows the 25th as well. */
const sampleIn = (formats: Formats) => dayShown(SAMPLE, formats.timeZone);

/** The sample date written in the formats in use: the field's placeholder. */
export const sampleDate = (formats: Formats) => formats.date(sampleIn(formats));

/* The zeros of Arabic-Indic (ar-EG), Persian (fa), Devanagari (mr) and Bengali (bn) digits. */
const ZEROS = [0x0660, 0x06f0, 0x0966, 0x09e6];

/* Those digits as ASCII digits, so that a date is read from what the formats write and from what a
   keyboard of those languages types. */
export const asciiDigits = (text: string) =>
  text.replace(/[\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u09E6-\u09EF]/g, (c) => String(c.charCodeAt(0) - ZEROS.filter((zero) => zero <= c.charCodeAt(0)).pop()!));

/* The order the formats write day, month and year in. */
function orderOf(formats: Formats): Part[] {
  const numbers = asciiDigits(formats.date(sampleIn(formats))).match(/\d+/g) ?? [];
  const names: Record<string, Part> = { "25": "d", "12": "m", "2031": "y" };
  const order = numbers.map((n) => names[n]).filter((p): p is Part => !!p);
  return order.length === 3 ? order : ["d", "m", "y"];
}

/* The year of two digits that lies nearest to today's; a tie goes to the past. */
function nearestYear(yy: number, todayYear: number): number {
  const base = Math.floor(todayYear / 100) * 100 + yy;
  return [base - 100, base, base + 100].reduce((best, y) =>
    Math.abs(y - todayYear) < Math.abs(best - todayYear) ? y : best,
  );
}

const WORDS = /\p{L}[\p{L}\p{M}]*/gu;

const wordsOf = (text: string, locale: string) => (text.toLocaleLowerCase(locale).match(WORDS) ?? []).join(" ");

type Names = {
  months: Map<string, number>;
  weekdays: Set<string>;
  /* The locale's long format: its words for each month, what it puts between the parts included,
     and the names of its weekdays. */
  long: string[];
  longWeekdays: Set<string>;
};
const names = new Map<string, Names>();

/* The names of the twelve months and seven weekdays in the formats' locale and in English, long and
   short, as they stand alone and as they stand in a date. */
function namesOf(locale: string): Names {
  const known = names.get(locale);
  if (known) return known;
  const months = new Map<string, number>();
  const weekdays = new Set<string>();
  for (const tag of [locale, "en-GB", "en-US"]) {
    for (const style of ["long", "short"] as const) {
      const options = { calendar: "gregory", timeZone: "UTC" } as const;
      for (const month of [new Intl.DateTimeFormat(tag, { ...options, month: style }), new Intl.DateTimeFormat(tag, { ...options, month: style, day: "numeric" })]) {
        for (let m = 0; m < 12; m++) {
          const name = month.formatToParts(Date.UTC(2031, m, 15)).find((part) => part.type === "month")!.value;
          const word = name.toLocaleLowerCase(locale).match(WORDS);
          if (word?.length === 1) months.set(word[0], m + 1);
        }
      }
      for (const weekday of [new Intl.DateTimeFormat(tag, { ...options, weekday: style }), new Intl.DateTimeFormat(tag, { ...options, weekday: style, day: "numeric" })]) {
        for (let d = 1; d <= 7; d++) {
          const name = weekday.formatToParts(Date.UTC(2031, 8, d)).find((part) => part.type === "weekday")!.value;
          weekdays.add(name.toLocaleLowerCase(locale).match(WORDS)?.[0] ?? "");
        }
      }
    }
  }
  /* Written by hand and not every German locale's own: "Mrz" none's, and Austria has "Jänner" alone. */
  if (/^de\b/.test(locale)) for (const [word, month] of [["januar", 1], ["jänner", 1], ["mrz", 3]] as const) months.set(word, month);
  const format = new Intl.DateTimeFormat(locale, { calendar: "gregory", timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const longWeekdays = new Set<string>();
  const long: string[] = [];
  for (let m = 0; m < 12; m++) {
    const parts = format.formatToParts(Date.UTC(2031, m, 15));
    long.push(wordsOf(parts.map((part) => (part.type === "weekday" ? " " : part.value)).join(""), locale));
  }
  for (let d = 1; d <= 7; d++) {
    longWeekdays.add(format.formatToParts(Date.UTC(2031, 8, d)).find((part) => part.type === "weekday")!.value.toLocaleLowerCase(locale));
  }
  const built = { months, weekdays, long, longWeekdays };
  names.set(locale, built);
  return built;
}

/* The month of a text in the locale's own long format - its words, its weekday passed over,
   unchecked - else 0. */
function longMonth(lower: string, locale: string): number {
  const { long, longWeekdays } = namesOf(locale);
  /* The longest one: Turkish "cumartesi" begins with "cuma". */
  const weekday = [...longWeekdays].filter((name) => lower.includes(name)).sort((a, b) => b.length - a.length)[0];
  const words = wordsOf(weekday ? lower.replace(weekday, " ") : lower, locale);
  return long.indexOf(words) + 1;
}

/* Day, month and year of a date with the month as a word, which no order can confuse: the four-digit
   number is the year where it comes first, otherwise the last one. The words the locale's long format
   puts between the parts are passed over, and so is a leading weekday, unchecked. Null where another
   word stands. */
function wordParts(text: string, locale: string): Record<Part, string> | null {
  const lower = text.toLocaleLowerCase(locale);
  const words = lower.match(WORDS) ?? [];
  const numbers = lower.match(/\d+/g) ?? [];
  const { months, weekdays } = namesOf(locale);
  if (words.length === 2 && lower.startsWith(words[0]!) && weekdays.has(words[0]!)) words.shift();
  const month = longMonth(lower, locale) || (words.length === 1 ? months.get(words[0]!) : undefined);
  if (!month || numbers.length !== 2) return null;
  const [d, y] = numbers[0]!.length === 4 ? [numbers[1]!, numbers[0]!] : [numbers[0]!, numbers[1]!];
  return { d, m: String(month), y };
}

/** The calendar day a text names (local midnight, as the grid has them), or
    `null` where it is no date. `today` is a calendar day as well. */
export function readTypedDate(text: string, formats: Formats, today: Date = new Date()): Date | null {
  const trimmed = asciiDigits(text).trim();
  let value: Record<Part, string> | null = null;
  /* Two numbers and words: the month is written out. Three numbers are read by their order. */
  if (/\p{L}/u.test(trimmed) && trimmed.match(/\d+/g)?.length === 2) {
    value = wordParts(trimmed, formats.locale);
  } else {
    let order = orderOf(formats);
    let parts = trimmed.split(/\D+/).filter(Boolean);
    if (/^\d+$/.test(trimmed)) {
      const widths = trimmed.length === 6 ? [2, 2, 2] : order[0] === "y" ? [4, 2, 2] : [2, 2, 4];
      if (trimmed.length !== 6 && trimmed.length !== 8) return null;
      let at = 0;
      parts = widths.map((w) => trimmed.slice(at, (at += w)));
    } else if (parts.length === 3 && parts[0]!.length === 4) {
      order = ["y", "m", "d"];
    }
    if (parts.length !== 3) return null;
    const byOrder: Record<Part, string> = { d: "", m: "", y: "" };
    order.forEach((p, i) => (byOrder[p] = parts[i]!));
    value = byOrder;
  }
  if (!value) return null;
  if (value.d.length > 2 || value.m.length > 2 || (value.y.length !== 2 && value.y.length !== 4)) return null;
  const day = Number(value.d);
  const month = Number(value.m);
  const year = value.y.length === 2 ? nearestYear(Number(value.y), today.getFullYear()) : Number(value.y);
  // "0026" is a slip, not the year 26, which no instant of the value's zone would hold as such.
  if (year < 100) return null;
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}
