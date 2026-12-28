/* The reading of a typed date: a pure function of the text and the formats in use. */

import { describe, expect, it } from "vitest";
import { DEFAULT_FORMATS, formatsFor } from "../src/lib/language/formats";
import { GERMAN_FORMATS } from "../src/lib/language/de";
import { readTypedDate, sampleDate } from "../src/components/DatePicker/typed";

const TODAY = new Date(2026, 9, 26);
const monthFirst = { ...DEFAULT_FORMATS, date: (d: Date) => `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}` };
const read = (text: string, formats = DEFAULT_FORMATS) => readTypedDate(text, formats, TODAY);
const ymd = (d: Date | null) => d && [d.getFullYear(), d.getMonth() + 1, d.getDate()];

describe("readTypedDate", () => {
  it("reads day, month, year in the English and German formats", () => {
    expect(ymd(read("17/03/1985"))).toEqual([1985, 3, 17]);
    expect(ymd(read("17.03.1985", GERMAN_FORMATS))).toEqual([1985, 3, 17]);
    expect(ymd(read("1 3 1985"))).toEqual([1985, 3, 1]);
  });

  it("reads month first where the formats write it first", () => {
    expect(ymd(read("03/17/1985", monthFirst))).toEqual([1985, 3, 17]);
    expect(ymd(read("031785", monthFirst))).toEqual([1985, 3, 17]);
  });

  it("reads a four-digit first part as ISO, whatever the order", () => {
    expect(ymd(read("1985-03-17"))).toEqual([1985, 3, 17]);
    expect(ymd(read("1985/03/17", monthFirst))).toEqual([1985, 3, 17]);
  });

  it("splits digits alone by the order", () => {
    expect(ymd(read("17031985"))).toEqual([1985, 3, 17]);
    expect(ymd(read("170385"))).toEqual([1985, 3, 17]);
    expect(ymd(read("03171985", monthFirst))).toEqual([1985, 3, 17]);
  });

  it("takes the two-digit year nearest to today, a tie to the past", () => {
    expect(read("17/03/85")?.getFullYear()).toBe(1985);
    expect(read("17/03/30")?.getFullYear()).toBe(2030);
    expect(read("17/03/75")?.getFullYear()).toBe(2075); // 49 ahead, 51 behind
    expect(read("17/03/76")?.getFullYear()).toBe(1976); // 50 and 50: the past
    expect(read("17/03/77")?.getFullYear()).toBe(1977);
  });

  it("is no date for a day that does not exist, or too few parts", () => {
    expect(read("31/02/2026")).toBeNull();
    expect(read("29/02/2025")).toBeNull();
    expect(ymd(read("29/02/2024"))).toEqual([2024, 2, 29]);
    expect(read("17/03")).toBeNull();
    expect(read("1703")).toBeNull();
    expect(read("")).toBeNull();
    expect(read("a/b/c")).toBeNull();
    expect(read("0/3/1985")).toBeNull();
    expect(read("17/13/1985")).toBeNull();
  });

  it("returns local midnight", () => {
    expect(read("17/03/1985")?.getTime()).toBe(new Date(1985, 2, 17).getTime());
  });
});

describe("sampleDate", () => {
  it("is written in the formats in use", () => {
    expect(sampleDate(DEFAULT_FORMATS)).toBe("25/12/2031");
    expect(sampleDate(GERMAN_FORMATS)).toBe("25.12.2031");
  });
});

describe("readTypedDate – a month written as a word", () => {
  const feb1 = [2026, 2, 1];

  it("reads it short and long, day or month first, with a dot or a leading weekday", () => {
    for (const text of ["1 Feb 2026", "1 February 2026", "1. Feb. 2026", "Feb 1, 2026", "February 1 2026", "Mon, 1 Feb 2026", "Sunday, 1 February 2026", "2026 Feb 1", "1 FEB 26", "1-Feb-2026"]) {
      expect(ymd(read(text)), text).toEqual(feb1);
    }
  });

  it("reads the words of the formats' locale, and English beside them", () => {
    for (const text of ["1. Februar 2026", "1. Feb. 2026", "Sonntag, 1. Februar 2026", "So., 1. Februar 2026", "1 February 2026"]) {
      expect(ymd(read(text, GERMAN_FORMATS)), text).toEqual(feb1);
    }
    for (const text of ["1. Mai 2026", "1 May 2026"]) expect(ymd(read(text, GERMAN_FORMATS)), text).toEqual([2026, 5, 1]);
    for (const text of ["1. März 2026", "1. Mär 2026", "1. Mrz 2026"]) expect(ymd(read(text, GERMAN_FORMATS)), text).toEqual([2026, 3, 1]);
    for (const text of ["1. Sep 2026", "1. Sept. 2026", "1. Okt 2026"]) expect(read(text, GERMAN_FORMATS), text).not.toBeNull();
    expect(ymd(read("lundi 2 février 2026", formatsFor("fr-FR")))).toEqual([2026, 2, 2]);
    expect(ymd(read("mar. 3 mars 2026", formatsFor("fr-FR")))).toEqual([2026, 3, 3]);
  });

  it("still refuses a word it does not know, a second month and a day the month has not", () => {
    for (const text of ["1 Foo 2026", "1st Feb 2026", "1 Feb Mar 2026", "Feb 2026", "30 Feb 2026", "1 Feb 2026 Mon", "Februar 1 2026"]) {
      expect(read(text), text).toBeNull();
    }
  });
});

describe("readTypedDate – a locale's own formats", () => {
  const LOCALES =
    "ar-EG bg bn ca cs da de de-AT de-CH el en-GB en-US es es-MX et eu fa fi fr ga gl he hi hu id it ja ko lt lv mn mr nb nl pl pt pt-BR ro ru sk sv te th tr uk vi zh-CN zh-TW".split(" ");

  it.each(LOCALES)("%s reads back what it writes, long and short", (locale) => {
    const formats = formatsFor(locale);
    for (let month = 0; month < 12; month++) {
      const date = new Date(2026, month, month + 1);
      for (const text of [formats.dateLong(date), formats.date(date)]) {
        expect(readTypedDate(text, formats, TODAY)?.getTime(), text).toBe(date.getTime());
      }
    }
  });

  it("reads Januar and Jänner in every German locale", () => {
    for (const locale of ["de-DE", "de-AT", "de-CH"]) {
      for (const text of ["1. Januar 2026", "1. Jänner 2026"]) expect(ymd(read(text, formatsFor(locale))), locale + text).toEqual([2026, 1, 1]);
    }
  });
});
