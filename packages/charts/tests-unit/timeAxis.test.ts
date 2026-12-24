/* the time axis. Ticks on local boundaries from the
   minute to the month, labels by level in en-GB with a 24-hour clock, the date
   on the first tick after a day change. The tests run under Europe/Berlin
   (vitest.config.ts); 29 March 2026 is the spring clock change there. */

import { describe, expect, it } from "vitest";
import { timeDomain, timeLabels, timeStepFor, timeText, timeTicks } from "../src/time";
import { CLASS_TICK, computeLayout, type AxisInput, type AxisLayout } from "../src/layout";
import { DAY, HOUR, MINUTE, toWallClock } from "../src/workingTime";

const at = (month: number, day: number, hour = 0, minute = 0) =>
  new Date(2026, month - 1, day, hour, minute).getTime();

const clock = (t: number) => {
  const d = new Date(t);
  return `${d.getDate()}. ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};

describe("timeStepFor - the readable step", () => {
  it("climbs from minutes over hours and days to months", () => {
    expect(timeStepFor(60 * MINUTE, 6)).toMatchObject({ unit: "minute", n: 10 });
    expect(timeStepFor(24 * HOUR, 8)).toMatchObject({ unit: "hour", n: 3 });
    expect(timeStepFor(10 * DAY, 10)).toMatchObject({ unit: "day", n: 1 });
    expect(timeStepFor(60 * DAY, 8)).toMatchObject({ unit: "day", n: 14 });
    expect(timeStepFor(365 * DAY, 6)).toMatchObject({ unit: "month", n: 3 });
    expect(timeStepFor(10 * 365 * DAY, 5)).toMatchObject({ unit: "year", n: 2 });
  });

  it("never goes below the minute", () => {
    expect(timeStepFor(2 * MINUTE, 10)).toMatchObject({ unit: "minute", n: 1 });
  });
});

describe("timeTicks - candidates on local boundaries", () => {
  it("stands hour ticks on local multiples", () => {
    const ticks = timeTicks(at(3, 16, 7, 20), at(3, 16, 17, 0), timeStepFor(10 * HOUR, 5));
    expect(ticks.map(clock)).toEqual(["16. 8:00", "16. 10:00", "16. 12:00", "16. 14:00", "16. 16:00"]);
  });

  it("keeps 3-hour ticks on the local clock across the clock change", () => {
    const ticks = timeTicks(at(3, 28, 18), at(3, 29, 12), timeStepFor(18 * HOUR, 6));
    expect(ticks.map(clock)).toEqual([
      "28. 18:00", "28. 21:00", "29. 0:00", "29. 3:00", "29. 6:00", "29. 9:00", "29. 12:00",
    ]);
  });

  it("stands day ticks on local midnight across the clock change", () => {
    const ticks = timeTicks(at(3, 27, 12), at(3, 31, 12), timeStepFor(4 * DAY, 4));
    expect(ticks.map(clock)).toEqual(["28. 0:00", "29. 0:00", "30. 0:00", "31. 0:00"]);
  });

  it("stands week ticks on Mondays and month ticks on the first", () => {
    const weeks = timeTicks(at(3, 1), at(3, 31), { unit: "day", n: 7, ms: 7 * DAY });
    expect(weeks.map((t) => new Date(t).getDay())).toEqual([1, 1, 1, 1, 1]);
    const quarters = timeTicks(at(2, 10), at(12, 31), { unit: "month", n: 3, ms: 90 * DAY });
    expect(quarters.map((t) => new Date(t).getMonth() + 1)).toEqual([4, 7, 10]);
    for (const t of quarters) expect(new Date(t).getDate()).toBe(1);
  });
});

/* Day ticks across the autumn clock change - 
   left one offset per domain, an hour off after the change. */
describe("ticks across the autumn clock change (25 Oct 2026)", () => {
  it("stands day ticks on local midnight on a time axis", () => {
    const ticks = timeTicks(at(10, 23, 12), at(10, 28, 12), timeStepFor(5 * DAY, 5));
    expect(ticks.map(clock)).toEqual(["24. 0:00", "25. 0:00", "26. 0:00", "27. 0:00", "28. 0:00"]);
  });

  it("stands day ticks on local midnight on a calendar axis", () => {
    const calendar = [{ from: at(10, 23, 12), to: at(10, 28, 12) }];
    const layout = computeLayout({
      width: 900,
      height: 300,
      padding: { top: 8, right: 8, bottom: 8, left: 8 },
      axes: [
        { key: "x:x", id: "x", orientation: "x", position: "bottom", grid: false, extent: [0, 5 * DAY], domainMode: "data", tickCount: 5, calendar },
        { key: "y:y", id: "y", orientation: "y", position: "left", grid: false, extent: [0, 100], domainMode: "nice" },
      ],
      measure: () => ({ width: 30, height: 14 }),
      hysteresis: new Map(),
    });
    const x = layout.axes.find((a) => a.key === "x:x") as AxisLayout;
    expect(x.ticks.map((t) => clock(toWallClock(t.value, calendar)))).toEqual([
      "24. 0:00", "25. 0:00", "26. 0:00", "27. 0:00", "28. 0:00",
    ]);
    expect(x.ticks.map((t) => t.label)).toEqual(["24 Oct 2026", "25 Oct", "26 Oct", "27 Oct", "28 Oct"]);
  });
});

describe("timeLabels - by level, en-GB, 24 hours", () => {
  it("writes the clock, and the date on the first tick of a new day", () => {
    const step = timeStepFor(12 * HOUR, 4);
    const ticks = timeTicks(at(3, 16, 15), at(3, 17, 3), step);
    expect(timeLabels(ticks, step)).toEqual(["16 Mar 15:00", "18:00", "21:00", "17 Mar 00:00", "03:00"]);
  });

  it("carries the date on the first tick after a removed night, wherever it falls", () => {
    const step = timeStepFor(4 * HOUR, 4);
    expect(timeLabels([at(3, 16, 20), at(3, 16, 22), at(3, 17, 6)], step)).toEqual([
      "16 Mar 20:00",
      "22:00",
      "17 Mar 06:00",
    ]);
  });

  it("names the month in the locale given, on a 24-hour clock", () => {
    expect(timeText(at(3, 17, 15, 23), false, "de-DE")).toMatch(/^17\. M(ä|a)rz?\.? 15:23$/);
    expect(timeLabels([at(1, 1), at(4, 1)], timeStepFor(365 * DAY, 6), "de-DE")).toEqual([
      expect.stringContaining("Jan"),
      expect.stringContaining("Apr"),
    ]);
    expect(timeLabels([at(3, 16, 20)], timeStepFor(4 * HOUR, 4), "de-DE")[0]).toContain("20:00");
  });

  it("writes the day, and the month with its year", () => {
    const days = timeStepFor(4 * DAY, 4);
    expect(timeLabels([at(3, 16), at(3, 17)], days)).toEqual(["16 Mar 2026", "17 Mar"]);
    const months = timeStepFor(365 * DAY, 6);
    expect(timeLabels([at(1, 1), at(4, 1)], months)).toEqual(["Jan 2026", "Apr 2026"]);
  });

  /* A zoomed axis whose first tick was a local midnight named
     no day at all - the first tick had no tick before it to differ from. */
  it("gives the first tick the date at its level, a midnight too", () => {
    const step = timeStepFor(4 * HOUR, 4);
    expect(timeLabels([at(3, 17), at(3, 17, 1), at(3, 17, 2)], step)).toEqual(["17 Mar 00:00", "01:00", "02:00"]);
  });

  /* Readings a second apart shared one header. */
  it("writes the seconds only when asked", () => {
    const t = at(3, 17, 15, 23) + 5000;
    expect(timeText(t)).toBe("17 Mar 15:23");
    expect(timeText(t, true)).toBe("17 Mar 15:23:05");
  });

  it("writes a year step as the year alone", () => {
    const years = timeStepFor(10 * 365 * DAY, 5);
    const ticks = [new Date(2026, 0, 1).getTime(), new Date(2028, 0, 1).getTime()];
    expect(timeLabels(ticks, years)).toEqual(["2026", "2028"]);
  });

  it("gives the day the year where the year changes", () => {
    const days = timeStepFor(4 * DAY, 4);
    const turn = [new Date(2026, 11, 31).getTime(), new Date(2027, 0, 1).getTime()];
    expect(timeLabels(turn, days)).toEqual(["31 Dec 2026", "1 Jan 2027"]);
  });
});

/* The axis: `time` on a wall-clock axis, and the calendar axis that implies
   it. Tick label: 7 px per character. */
describe("computeLayout - a time axis", () => {
  function measure(text: string, className: string) {
    return className === CLASS_TICK ? { width: text.length * 7, height: 14 } : { width: text.length * 8, height: 16 };
  }

  function xOf(part: Partial<AxisInput>): AxisLayout {
    const layout = computeLayout({
      width: 900,
      height: 300,
      padding: { top: 8, right: 8, bottom: 8, left: 8 },
      axes: [
        { key: "x:x", id: "x", orientation: "x", position: "bottom", grid: false, extent: [0, 1], domainMode: "nice", ...part },
        { key: "y:y", id: "y", orientation: "y", position: "left", grid: false, extent: [0, 100], domainMode: "nice" },
      ],
      measure,
      hysteresis: new Map(),
    });
    const x = layout.axes.find((a) => a.key === "x:x");
    if (x === undefined) throw new Error("no x axis");
    return x;
  }

  it("widens a nice domain to whole units of the step, local, and labels by level", () => {
    const x = xOf({ time: true, extent: [at(3, 16, 7, 20), at(3, 16, 16, 40)], tickCount: 5 });
    // Whole hours, not the three-hour step the extent asked for: 06:00 to
    // 18:00 would leave a sixth of the plot blank.
    expect(x.domain).toEqual([at(3, 16, 7), at(3, 16, 17)]);
    expect(x.ticks.map((t) => t.label)).toEqual(["16 Mar 08:00", "10:00", "12:00", "14:00", "16:00"]);
  });

  it("keeps a data domain as it is", () => {
    const x = xOf({ time: true, extent: [at(3, 16, 7, 20), at(3, 16, 16, 40)], domainMode: "data", tickCount: 5 });
    expect(x.domain).toEqual([at(3, 16, 7, 20), at(3, 16, 16, 40)]);
  });

  it("writes the tooltip's x value with its date", () => {
    const x = xOf({ time: true, extent: [at(3, 16, 7), at(3, 16, 17)] });
    expect(x.format(at(3, 16, 15, 23))).toBe("16 Mar 15:23");
  });

  it("hands its own tickFormat the instant, for ticks and tooltip alike", () => {
    const x = xOf({ time: true, extent: [at(3, 16, 6), at(3, 16, 18)], tickCount: 4, tickFormat: (v) => clock(v) });
    expect(x.ticks.map((t) => t.label)).toEqual(["16. 6:00", "16. 9:00", "16. 12:00", "16. 15:00", "16. 18:00"]);
    expect(x.format(at(3, 16, 7))).toBe("16. 7:00");
  });

  /* an axis without data stands on [0, 1] - one
     millisecond of 1970, which has no readable tick. */
  it("draws no ticks over less than a minute, as on an empty chart", () => {
    const x = xOf({ time: true, extent: [0, 1] });
    expect(x.domain).toEqual([0, 1]);
    expect(x.ticks).toEqual([]);
  });

  it("labels readings a few seconds apart with their seconds", () => {
    const x = xOf({ time: true, extent: [at(3, 16, 7), at(3, 16, 7) + 20_000], tickCount: 4 });
    expect(x.domain).toEqual([at(3, 16, 7), at(3, 16, 7) + 20_000]);
    expect(x.ticks.map((t) => t.label)).toEqual(["16 Mar 07:00:00", "07:00:05", "07:00:10", "07:00:15", "07:00:20"]);
  });

  it("ticks every second step across a clock change", () => {
    for (const change of [Date.UTC(2026, 2, 29, 1), Date.UTC(2026, 9, 25, 1)]) {
      const step = { unit: "second" as const, n: 2, ms: 2_000 };
      const ticks = timeTicks(change - 5_000, change + 5_000, step, "Europe/Berlin");
      expect(ticks.map((t) => (t - change) / 1_000)).toEqual([-4, -2, 0, 2, 4]);
    }
  });

  it("labels a calendar axis the same way, dd.MM. is gone", () => {
    const calendar = [
      { from: at(3, 16, 6), to: at(3, 16, 22) },
      { from: at(3, 17, 6), to: at(3, 17, 22) },
    ];
    const x = xOf({ calendar, extent: [0, 32 * HOUR], domainMode: "data", tickCount: 8 });
    expect(x.ticks.map((t) => t.label)).toEqual(["16 Mar 06:00", "12:00", "18:00", "17 Mar 06:00", "12:00", "18:00"]);
    expect(x.format(4 * HOUR)).toBe("16 Mar 10:00");
  });
});

describe("A lone instant and a doubled hour", () => {
  it("labels the one reading of an axis", () => {
    const t = Date.UTC(2026, 2, 16, 15, 23, 17);
    for (const domainMode of ["nice", "data"] as const) {
      const axis = computeLayout({
        width: 900,
        height: 300,
        padding: { top: 8, right: 8, bottom: 8, left: 8 },
        axes: [{ key: "x:x", id: "x", orientation: "x", position: "bottom", grid: false, extent: [t, t], domainMode, time: true }],
        measure: (text) => ({ width: text.length * 7, height: 14 }),
        hysteresis: new Map(),
      }).axes[0] as AxisLayout;
      expect(axis.ticks.length).toBeGreaterThan(0);
      expect(axis.domain).toEqual([t - 30_000, t + 30_000]);
    }
  });

  it("holds both ends of minutes in the hour a clock change doubles, and across the removed one", () => {
    const ranges: ReadonlyArray<[number, number]> = [
      [Date.UTC(2026, 9, 25, 1, 3), Date.UTC(2026, 9, 25, 1, 33)],
      [Date.UTC(2026, 2, 29, 0, 48), Date.UTC(2026, 2, 29, 1, 17)],
    ];
    for (const [from, to] of ranges) {
      const [lo, hi] = timeDomain(from, to, timeStepFor(to - from, 6), "Europe/Berlin");
      expect(lo).toBeLessThanOrEqual(from);
      expect(hi).toBeGreaterThanOrEqual(to);
      expect(hi - lo).toBeLessThan(to - from + 15 * 60_000);
    }
  });
});

describe("the edges of the time axis", () => {
  it("takes the step that yields exactly the asked count", () => {
    expect(timeStepFor(10 * MINUTE, 10)).toMatchObject({ unit: "minute", n: 1 });
  });

  it("widens to the half hours of a zone 5:45 off UTC", () => {
    const step = { unit: "minute" as const, n: 30, ms: 30 * MINUTE };
    const t = Date.UTC(2026, 2, 17, 6, 20);
    // 12:05 in Kathmandu: the half hours around it are 12:00 and 12:30.
    expect(timeDomain(t, t, step, "Asia/Kathmandu")).toEqual([Date.UTC(2026, 2, 17, 6, 15), Date.UTC(2026, 2, 17, 6, 45)]);
  });

  it("writes the year into an instant that asks for it", () => {
    expect(timeText(at(3, 17, 15, 23), false, "en-GB", undefined, true)).toBe("17 Mar 2026 15:23");
  });
});
