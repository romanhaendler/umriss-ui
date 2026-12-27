/* The time axis of the schedule: the fine step for a zoom, the ticks of the
   fine band, the days of the coarse band, zoom and pan. Snapping
   has its own file, `snap.test.ts`.

   The time zone is Europe/Berlin (vitest.config.ts). Expected instants are
   written as ISO text with their offset - the independent source - and the
   clock change of 29.03.2026 is the real one. */

import { describe, expect, it } from "vitest";
import { formatsFor } from "@umriss-ui/core";
import { DAY, HOUR, MINUTE, type CalendarInput } from "@umriss-ui/charts";
import { SceneData } from "../src/sceneData";
import { SceneView } from "../src/sceneView";
import { coarseUnit, DATE_ROOM, dayRun, days, fineStep, fineTicks, gridLines, LINE_SPACING, timedTicks, tickLabelSides, TICK_SPACING, MONTH_ROOM, SHORT_DAY, monthRun, months, monthText, namedDays, runPosition, panDomain, zoomDomain } from "../src/timeAxis";

const t = (iso: string) => Date.parse(iso);

describe("fineStep", () => {
  it("steps in quarter hours when zoomed in close", () => {
    // 56 pixels are ten minutes.
    expect(fineStep((10 * MINUTE) / 56)).toBe(15 * MINUTE);
  });

  it("never steps finer than the quarter hour", () => {
    expect(fineStep(MINUTE / 56)).toBe(15 * MINUTE);
  });

  it("steps in hours further out", () => {
    expect(fineStep((50 * MINUTE) / 56)).toBe(HOUR);
  });

  it("takes the next readable step, not a five-hour one", () => {
    expect(fineStep((5 * HOUR) / 56)).toBe(6 * HOUR);
  });

  it("stops at the day - days are the coarse band's", () => {
    expect(fineStep((3 * DAY) / 56)).toBe(DAY);
  });
});

describe("fineTicks", () => {
  it("puts hour ticks on the local full hours", () => {
    const ticks = fineTicks([t("2026-03-17T06:10:00+01:00"), t("2026-03-17T09:00:00+01:00")], HOUR);
    expect(ticks.map((k) => k.wallClock)).toEqual([
      t("2026-03-17T07:00:00+01:00"),
      t("2026-03-17T08:00:00+01:00"),
      t("2026-03-17T09:00:00+01:00"),
    ]);
  });

  it("puts a three-hour step on local midnight, not on UTC's", () => {
    const ticks = fineTicks([t("2026-03-17T00:00:00+01:00"), t("2026-03-17T07:00:00+01:00")], 3 * HOUR);
    expect(ticks.map((k) => k.wallClock)).toEqual([
      t("2026-03-17T00:00:00+01:00"),
      t("2026-03-17T03:00:00+01:00"),
      t("2026-03-17T06:00:00+01:00"),
    ]);
  });

  it("drops ticks in removed time and places the rest in working time", () => {
    const calendar = [
      { from: t("2026-03-17T06:00:00+01:00"), to: t("2026-03-17T08:00:00+01:00") },
      { from: t("2026-03-17T10:00:00+01:00"), to: t("2026-03-17T12:00:00+01:00") },
    ];
    // The domain is in working time: 0 is 06:00, four hours is 12:00.
    const ticks = fineTicks([0, 4 * HOUR], HOUR, calendar);
    expect(ticks).toEqual([
      { wallClock: t("2026-03-17T06:00:00+01:00"), workingTime: 0 },
      { wallClock: t("2026-03-17T07:00:00+01:00"), workingTime: HOUR },
      // The seam: 08:00 and 10:00 are one place, and it says when work goes on.
      { wallClock: t("2026-03-17T10:00:00+01:00"), workingTime: 2 * HOUR },
      { wallClock: t("2026-03-17T11:00:00+01:00"), workingTime: 3 * HOUR },
      { wallClock: t("2026-03-17T12:00:00+01:00"), workingTime: 4 * HOUR },
    ]);
  });

  it("names the next opening at a seam, not the close before it", () => {
    const calendar = [
      { from: t("2026-03-17T06:00:00+01:00"), to: t("2026-03-17T18:00:00+01:00") },
      { from: t("2026-03-18T06:00:00+01:00"), to: t("2026-03-18T18:00:00+01:00") },
    ];
    const ticks = fineTicks([0, 24 * HOUR], 6 * HOUR, calendar);
    expect(ticks.map((k) => k.wallClock)).toEqual([
      t("2026-03-17T06:00:00+01:00"),
      t("2026-03-17T12:00:00+01:00"),
      t("2026-03-18T06:00:00+01:00"),
      t("2026-03-18T12:00:00+01:00"),
      t("2026-03-18T18:00:00+01:00"),
    ]);
  });
});

describe("days", () => {
  it("gives the local days a domain touches, across the clock change", () => {
    const found = days([t("2026-03-28T12:00:00+01:00"), t("2026-03-30T12:00:00+02:00")]);
    expect(found.map((d) => d.start)).toEqual([
      t("2026-03-28T00:00:00+01:00"),
      t("2026-03-29T00:00:00+01:00"),
      t("2026-03-30T00:00:00+02:00"),
    ]);
  });

  it("places a day in working time, collapsed where the calendar removes it", () => {
    const calendar = [
      { from: t("2026-03-17T06:00:00+01:00"), to: t("2026-03-17T22:00:00+01:00") },
      { from: t("2026-03-18T06:00:00+01:00"), to: t("2026-03-18T22:00:00+01:00") },
    ];
    const found = days([0, 32 * HOUR], calendar);
    expect(found.map((d) => [d.from, d.to])).toEqual([
      [0, 16 * HOUR],
      [16 * HOUR, 32 * HOUR],
    ]);
  });
});

describe("dayRun", () => {
  it("writes every date where a day holds one", () => {
    expect(dayRun(44, 44)).toBe(1);
  });

  it("writes every other date, then one a week, as the days narrow", () => {
    // Ten days on a phone's plot: eighteen pixels each.
    expect(dayRun(30, 44)).toBe(2);
    expect(dayRun(18, 44)).toBe(7);
    expect(dayRun(18, 56)).toBe(7);
  });

  it("gives no run past a fortnight, nor for a day with no width at all", () => {
    expect(dayRun(1, 44)).toBeNull();
    expect(dayRun(0, 44)).toBeNull();
  });
});

describe("coarseUnit under a calendar", () => {
  /* Weekdays in full: a week is five days wide on the axis. */
  const weekdays = Array.from({ length: 365 }, (_, i) => new Date(2026, 0, 1 + i))
    .filter((day) => day.getDay() !== 0 && day.getDay() !== 6)
    .map((day) => ({ from: day.getTime(), to: day.getTime() + DAY }));

  it("names every other week where a week of five days is too narrow for a date", () => {
    const run = (days: number) => {
      const unit = coarseUnit([0, days * DAY], 840, 1, weekdays);
      return "daysPerDate" in unit && unit.daysPerDate;
    };
    // 7.5 px a day: seven of them would hold a date, the week's five do not.
    expect(run(112)).toBe(14);
    expect(run(84)).toBe(7);
    // A day wide enough for its own date keeps it.
    expect(run(19)).toBe(1);
  });

  it.each([
    [300, 68, 69.5],
    [840, 95.3, 96.3],
    [840, 190, 191.4],
  ])("marks one unit per zoom on %d px however the plot is panned, around %d days", (width, from, to) => {
    const long = Array.from({ length: 1100 }, (_, i) => new Date(2025, 0, 1 + i))
      .filter((day) => day.getDay() !== 0 && day.getDay() !== 6)
      .map((day) => ({ from: day.getTime(), to: day.getTime() + DAY }));
    for (let span = from; span <= to; span += 0.1) {
      const units = new Set<string>();
      for (let pan = 100; pan < 120; pan += 0.3) {
        const unit = coarseUnit([pan * DAY, (pan + span) * DAY], width, 1, long);
        units.add("months" in unit ? `m${unit.monthRun}` : `d${unit.daysPerDate}`);
      }
      expect(units.size, `${span.toFixed(1)} days: ${[...units].join(" ")}`).toBe(1);
    }
  });
});

describe("timedTicks", () => {
  it("drops the earlier time of two that would run into each other across a seam", () => {
    const xs = [0, 62, 124, 142, 204];
    expect([...timedTicks(xs.map((x) => ({ x })), 44)].sort((a, b) => a - b)).toEqual([0, 62, 142, 204]);
  });

  it("gives a longer label its own room, so that two do not overlap", () => {
    const ticks = [{ x: 0 }, { x: 70, room: 84 }, { x: 140, room: 84 }, { x: 210 }];
    expect([...timedTicks(ticks, 44)].sort((a, b) => a - b)).toEqual([0, 140, 210]);
  });
});

describe("tickLabelSides", () => {
  const labels = (...xs: number[]) => xs.map((x) => ({ x, width: 35 }));

  it("turns a label at an edge inwards instead of dropping it", () => {
    expect([...tickLabelSides(labels(0, 75, 150), 150)]).toEqual([[75, "mid"], [0, "start"], [150, "end"]]);
    expect([...tickLabelSides(labels(5, 130), 150)]).toEqual([[130, "mid"], [5, "start"]]);
  });

  it("drops a turned label that would run into its neighbour", () => {
    expect([...tickLabelSides(labels(2, 50), 300).keys()]).toEqual([50]);
    expect([...tickLabelSides(labels(0, 50), 50).keys()]).toEqual([0]);
  });

  it("leaves out what lies outside the band", () => {
    expect([...tickLabelSides(labels(-4, 75, 160), 150).keys()]).toEqual([75]);
  });
});

const opensRun = (start: number, run: number, timeZone?: string, weekStart?: number) => runPosition(start, run, timeZone, weekStart) === 0;

describe("namedDays", () => {
  const calendar = [{ from: t("2026-03-17T00:00:00+01:00"), to: t("2026-03-21T00:00:00+01:00") }];
  const week = () => days([0, 4 * DAY], calendar);

  it("leaves a week's date to its first day that is there", () => {
    // Monday the 16th is removed: Tuesday speaks, under a Sunday start too.
    for (const weekStart of [1, 7]) {
      expect([...namedDays(week(), 7, 0, calendar, undefined, weekStart)]).toEqual([t("2026-03-17T00:00:00+01:00")]);
    }
  });
});

describe("opensRun", () => {
  it("opens every day in a run of one", () => {
    expect(opensRun(t("2026-03-18T00:00:00+01:00"), 1)).toBe(true);
  });

  it("opens a week on its Monday", () => {
    // 16.03.2026 is a Monday.
    expect(opensRun(t("2026-03-16T00:00:00+01:00"), 7)).toBe(true);
    expect(opensRun(t("2026-03-17T00:00:00+01:00"), 7)).toBe(false);
    expect(opensRun(t("2026-03-23T00:00:00+01:00"), 7)).toBe(true);
  });

  it("opens a week on its Sunday under a week start of 7", () => {
    // 15.03.2026 is a Sunday.
    expect(opensRun(t("2026-03-15T00:00:00+01:00"), 7, undefined, 7)).toBe(true);
    expect(opensRun(t("2026-03-16T00:00:00+01:00"), 7, undefined, 7)).toBe(false);
    expect(opensRun(t("2026-03-15T00:00:00+01:00"), 7)).toBe(false);
  });

  it("keeps its Mondays across the clock change", () => {
    // 29.03.2026 is the change; the next Monday has an offset of two hours.
    expect(opensRun(t("2026-03-30T00:00:00+02:00"), 7)).toBe(true);
    // A grid laid on the old offset lands an hour late, and still counts.
    expect(opensRun(t("2026-03-30T01:00:00+02:00"), 7)).toBe(true);
  });

  it("alternates day by day in a run of two", () => {
    expect(opensRun(t("2026-03-16T00:00:00+01:00"), 2)).toBe(true);
    expect(opensRun(t("2026-03-17T00:00:00+01:00"), 2)).toBe(false);
    expect(opensRun(t("2026-03-18T00:00:00+01:00"), 2)).toBe(true);
  });
});

describe("zoomDomain", () => {
  it("keeps the instant under the pointer where it is", () => {
    const zoomed = zoomDomain([0, 100 * MINUTE], 25 * MINUTE, 0.5, { min: MINUTE, max: DAY });
    expect(zoomed).toEqual([12.5 * MINUTE, 62.5 * MINUTE]);
  });

  it("stops at the narrowest span", () => {
    const zoomed = zoomDomain([0, 2 * HOUR], HOUR, 0.1, { min: HOUR, max: DAY });
    expect(zoomed).toEqual([30 * MINUTE, 90 * MINUTE]);
  });

  it("stops at the widest span", () => {
    const zoomed = zoomDomain([0, 20 * HOUR], 0, 3, { min: HOUR, max: DAY });
    expect(zoomed).toEqual([0, DAY]);
  });

  it("never narrows a span wider than the limit on the way out, nor widens a narrower one on the way in", () => {
    const limits = { min: HOUR, max: DAY };
    expect(zoomDomain([0, 90 * DAY], 0, 1.25, limits)).toEqual([0, 90 * DAY]);
    expect(zoomDomain([0, 90 * DAY], 0, 0.5, limits)).toEqual([0, 45 * DAY]);
    expect(zoomDomain([0, 30 * MINUTE], 0, 0.8, limits)).toEqual([0, 30 * MINUTE]);
    expect(zoomDomain([0, 30 * MINUTE], 0, 4, limits)).toEqual([0, 2 * HOUR]);
  });
});

describe("panDomain", () => {
  it("moves both ends by the same amount", () => {
    expect(panDomain([10 * MINUTE, 70 * MINUTE], -5 * MINUTE)).toEqual([5 * MINUTE, 65 * MINUTE]);
  });
});

describe("months", () => {
  const span: [number, number] = [t("2025-01-01T00:00:00+01:00"), t("2027-01-01T00:00:00+01:00")];

  it("marks months, quarters and years as the width allows, then every second year and up", () => {
    expect(monthRun(MONTH_ROOM)).toBe(1);
    expect(monthRun(MONTH_ROOM / 2)).toBe(3);
    expect(monthRun(MONTH_ROOM / 4)).toBe(12);
    expect(monthRun(DATE_ROOM / 24)).toBe(24);
    expect(monthRun(MONTH_ROOM, 2)).toBe(3);
  });

  it.each([270, 390, 900, 1800, 3000])("gives each label of 24 months its room at %d px", (width) => {
    for (const scale of [1, 1.5]) {
      const unit = coarseUnit(span, width, scale);
      if (!("months" in unit)) throw new Error("days over two years");
      const room = (unit.monthRun >= 12 ? DATE_ROOM : MONTH_ROOM) * scale;
      for (const m of unit.months) expect(((m.to - m.from) * width) / (span[1] - span[0])).toBeGreaterThanOrEqual(room);
    }
  });

  it.each([
    ["Europe/Berlin", "2026-03-01T00:00:00+01:00", "2026-04-01T00:00:00+02:00", "2026-11-01T00:00:00+01:00"],
    ["America/New_York", "2026-03-01T00:00:00-05:00", "2026-04-01T00:00:00-04:00", "2026-11-01T00:00:00-04:00"],
  ])("stands on the first of the month at %s's midnight across both clock changes", (zone, march, april, november) => {
    const starts = months([t(march), t("2026-11-15T00:00:00Z")], 1, undefined, zone).map((m) => m.start);
    expect(starts).toHaveLength(9);
    expect([starts[0], starts[1], starts[8]]).toEqual([t(march), t(april), t(november)]);
  });

  it("keeps months their unequal lengths and counts quarters from January", () => {
    const zone = "Europe/Berlin";
    const lengths = months([t("2026-01-01T00:00:00+01:00"), t("2026-04-01T00:00:00+02:00")], 1, undefined, zone).map((m) => Math.round((m.to - m.from) / DAY));
    expect(lengths).toEqual([31, 28, 31]);
    const quarters = months([t("2026-05-20T00:00:00+02:00"), t("2026-08-01T00:00:00+02:00")], 3, undefined, zone);
    expect(quarters.map((m) => m.start)).toEqual([t("2026-04-01T00:00:00+02:00"), t("2026-07-01T00:00:00+02:00")]);
  });

  it("names the month, the year where one begins, and past a year the year alone", () => {
    const formats = formatsFor("en-GB", "Europe/Berlin");
    const january = t("2026-01-01T00:00:00+01:00");
    const april = t("2026-04-01T00:00:00+02:00");
    expect(monthText(formats, january, 1)).toBe("Jan 2026");
    expect(monthText(formats, april, 3)).toBe("Apr");
    expect(monthText(formats, april, 3, true)).toBe("Apr 2026");
    expect(monthText(formats, january, 12)).toBe("2026");
  });

  it("passes from years down to hours with no empty band", () => {
    let domain: [number, number] = span;
    const seen: string[] = [];
    while (domain[1] - domain[0] > 2 * HOUR) {
      const unit = coarseUnit(domain, 900, 1);
      const [name, marks] = "months" in unit ? [`m${unit.monthRun}`, unit.months] : [`d${unit.daysPerDate}`, unit.days];
      expect(marks.length).toBeGreaterThan(0);
      expect(marks[0]!.from).toBeLessThanOrEqual(domain[0]);
      expect(marks[marks.length - 1]!.to).toBeGreaterThanOrEqual(domain[1]);
      if (seen[seen.length - 1] !== name) seen.push(name);
      domain = zoomDomain(domain, (domain[0] + domain[1]) / 2, 0.9, { min: HOUR, max: 800 * DAY });
    }
    expect(seen).toEqual(["m3", "m1", "d14", "d7", "d2", "d1"]);
  });

  it("measures the run on the part of the width a calendar covers, and leaves a removed month none", () => {
    const at = (month: string) => t(`${month}-01T00:00:00Z`);
    // Half a year of work in a view five years wide: a month has some 15 px, not 150.
    const half = coarseUnit([0, 5 * 365 * DAY], 900, 1, [{ from: at("2025-01"), to: at("2025-07") }]);
    expect("months" in half && half.monthRun).toBe(12);
    const gap = [{ from: at("2025-01"), to: at("2025-07") }, { from: at("2025-09"), to: at("2027-01") }];
    const unit = coarseUnit([0, 668 * DAY], 1800, 1, gap, "UTC");
    if (!("months" in unit)) throw new Error("days over two years");
    const july = unit.months.find((m) => m.start === at("2025-07"))!;
    expect(july.to - july.from).toBe(0);
  });

  it("does not walk the days of a long range, with a working calendar either", () => {
    const calendar = [{ from: span[0], to: span[1] }];
    const unit = coarseUnit([0, span[1] - span[0]], 900, 1, calendar);
    expect("months" in unit && unit.months[0]!.from).toBe(0);
  });
});

/** The lines the bands of a domain draw on a plot `width` wide, left to right,
    as `SceneView.bands` asks for them - without the ones outside the plot. */
function linesOf(domain: [number, number], width: number, calendar: CalendarInput = [], weekStart = 1) {
  const unit = coarseUnit(domain, width, 1, calendar);
  const x = (working: number) => Math.round(((working - domain[0]) / (domain[1] - domain[0])) * width);
  if ("months" in unit) return { unit, days: [], ticks: [], xs: unit.months.map((m) => x(m.from)).filter((at) => at >= 0 && at <= width) };
  const step = fineStep((domain[1] - domain[0]) / width, TICK_SPACING);
  const marked = unit.days.map((d) => ({ start: d.start, x: x(d.from) }));
  const ticks = fineTicks(domain, step, calendar).map((t) => ({ wallClock: t.wallClock, x: x(t.workingTime) }));
  const opens = (at: number, run: number) => opensRun(at, run, undefined, weekStart);
  const lines = gridLines(
    marked.map((d) => ({ x: d.x, named: opens(d.start, unit.daysPerDate) })),
    ticks.map((tick) => ({ x: tick.x, named: step < DAY || opens(tick.wallClock, unit.daysPerDate) })),
    { dayWidth: unit.dayWidth },
  );
  return { unit, days: marked, ticks, xs: [...lines].filter((at) => at >= 0 && at <= width).sort((a, b) => a - b) };
}

const gaps = (xs: readonly number[]) => xs.slice(1).map((x, i) => x - xs[i]!);

/** 08:00 to 17:00, Monday to Friday, for the first half of 2026. */
const officeHours = Array.from({ length: 180 }, (_, i) => new Date(2026, 0, 1 + i))
  .filter((day) => day.getDay() !== 0 && day.getDay() !== 6)
  .map((day) => ({ from: new Date(day).setHours(8), to: new Date(day).setHours(17) }));

describe("gridLines", () => {
  it("is what the view's bands mark their lines by, days and ticks alike", () => {
    const view = new SceneView(new SceneData(() => {}));
    view.width = 840;
    view.domain = [t("2026-01-01T00:00:00+01:00"), t("2026-07-20T00:00:00+02:00")];
    const { days: marked, ticks } = view.bands();
    expect(marked.filter((d) => d.line).length).toBeLessThan(16);
    expect(ticks.filter((tick) => tick.line && tick.x < 840).map((tick) => tick.x)).toEqual(marked.filter((d) => d.line && d.x >= 0).map((d) => d.x));
  });

  /** `count` days from 1 January 2026 on `width` pixels. */
  const view = (count: number): [number, number] => [t("2026-01-01T00:00:00+01:00"), t("2026-01-01T00:00:00+01:00") + count * DAY];

  it("draws only the named days of 200 days on 840 px", () => {
    const { unit, days: marked, xs } = linesOf(view(200), 840);
    expect("daysPerDate" in unit && unit.daysPerDate).toBe(14);
    const named = marked.filter((d) => opensRun(d.start, 14)).map((d) => d.x);
    expect(xs.filter((x) => x > 0)).toEqual(named.filter((x) => x > 0 && x <= 840));
    expect(Math.min(...gaps(xs.slice(1)))).toBeGreaterThanOrEqual(58);
  });

  it.each([
    [10, 1],
    [30, 2],
    [60, 7],
  ])("has a line for every day of %d days on 840 px, a date every %d", (count, run) => {
    const { unit, days: marked, xs } = linesOf(view(count), 840);
    expect("daysPerDate" in unit && unit.daysPerDate).toBe(run);
    expect(xs.filter((x) => x < 840)).toEqual(marked.map((d) => d.x).filter((x) => x >= 0 && x < 840));
  });

  it("has a line for the named days alone once a day is narrower than the spacing", () => {
    const { days: marked, xs } = linesOf(view(90), 840);
    expect(840 / 90).toBeLessThan(LINE_SPACING);
    expect(xs.filter((x) => x > 0)).toEqual(marked.filter((d, i) => i > 0 && opensRun(d.start, 7)).map((d) => d.x).filter((x) => x <= 840));
  });

  it("names weeks and draws them from the formats' Sunday", () => {
    const { days: marked, xs } = linesOf(view(90), 840, [], 7);
    for (const x of xs.filter((x) => x > 0)) expect(new Date(marked.find((d) => d.x === x)!.start).getDay()).toBe(0);
  });

  it("keeps a line a day across a daylight saving change", () => {
    const domain: [number, number] = [t("2026-03-20T00:00:00+01:00"), t("2026-04-09T00:00:00+02:00")];
    const { days: marked, xs } = linesOf(domain, 300);
    expect(xs.filter((x) => x < 300)).toEqual(marked.map((d) => d.x).filter((x) => x >= 0 && x < 300));
  });

  it("draws one line where a calendar removes the weekend", () => {
    const calendar = Array.from({ length: 10 }, (_, week) => {
      const from = t("2026-01-05T00:00:00+01:00") + week * 7 * DAY;
      return { from, to: from + 5 * DAY };
    });
    for (const width of [900, 500, 300]) {
      const { xs } = linesOf([0, 40 * DAY], width, calendar);
      expect(xs.length).toBeGreaterThan(3);
      expect(Math.min(...gaps(xs))).toBeGreaterThanOrEqual(LINE_SPACING);
    }
  });

  it("draws a seam of the calendar only where its day has a line", () => {
    const view = new SceneView(new SceneData(() => {}));
    view.setOptions({ ...view.options, calendar: officeHours });
    view.width = 840;
    for (const [from, to] of [["2026-01-05", "2026-01-09"], ["2026-01-05", "2026-04-06"]] as const) {
      view.showWall([t(`${from}T08:00:00+01:00`), t(`${to}T08:00:00+01:00`)]);
      const { days: marked, ticks, seams } = view.bands();
      expect(seams.length).toBeGreaterThan(2);
      const xs = [...new Set([...marked, ...ticks].filter((m) => m.line).map((m) => m.x).concat(seams))].sort((a, b) => a - b);
      expect(Math.min(...gaps(xs))).toBeGreaterThanOrEqual(LINE_SPACING);
    }
  });

  it("leaves no unnamed line beside a short working day", () => {
    const marked = (named: boolean[]) => [0, 40, 80, 84].map((x, i) => ({ x, named: named[i]! }));
    expect([...gridLines(marked([true, true, true, true]), [], { dayWidth: 40 })]).toEqual([0, 40, 80, 84]);
    expect([...gridLines(marked([true, false, true, false]), [], { dayWidth: 40 })].sort((a, b) => a - b)).toEqual([0, 40, 80]);
  });

  it.each([
    ["no weekends", 24, 1],
    ["no weekends, Sunday first", 24, 7],
    ["office hours", 17, 1],
    ["office hours, Sunday first", 17, 7],
  ])("names the same days in both bands at every zoom, and only days that are there: %s", (_, end, weekStart) => {
    const calendar = Array.from({ length: 1500 }, (_, i) => new Date(2024, 0, 1 + i))
      .filter((day) => day.getDay() !== 0 && day.getDay() !== 6)
      .map((day) => ({ from: new Date(day).setHours(end === 24 ? 0 : 8), to: new Date(day).setHours(end) }));
    for (const width of [300, 840]) {
      const view = new SceneView(new SceneData(() => {}));
      view.setOptions({ ...view.options, calendar, weekStart });
      view.width = width;
      view.showWall([t("2025-01-06T08:00:00+01:00"), t("2026-01-05T08:00:00+01:00")]);
      const middle = (view.domain[0] + view.domain[1]) / 2;
      while (view.domain[1] - view.domain[0] > 4 * DAY) {
        const { days: marked, ticks, step, months: runs } = view.bands();
        if (runs.length === 0 && step >= DAY) {
          /* Away from the edges, where the tick band writes its labels. */
          const written = (marks: readonly { x: number; named: boolean }[]) => marks.filter((m) => m.named && m.x >= 20 && m.x <= width - 20).map((m) => m.x);
          const at = `${(view.domain[1] - view.domain[0]) / DAY} working days on ${width} px`;
          expect(written(ticks).length, at).toBeGreaterThan(0);
          expect(written(ticks), at).toEqual(written(marked));
          for (const day of marked) if (day.named) expect([0, 6], at).not.toContain(new Date(day.start).getDay());
        }
        view.domain = zoomDomain(view.domain, middle, 0.97, { min: HOUR, max: 10_000 * DAY });
      }
    }
  });

  const hours = (from: number, to: number, open: (day: Date, i: number) => boolean) =>
    Array.from({ length: 900 }, (_, i) => new Date(2025, 0, 1 + i))
      .filter(open)
      .map((day) => ({ from: new Date(day).setHours(from), to: new Date(day).setHours(to) }));
  const weekday = (day: Date) => day.getDay() % 6 !== 0;
  it.each<[string, CalendarInput, number]>([
    ["no calendar", [], 1],
    ["no calendar, larger text", [], 1.1],
    ["weekdays", hours(0, 24, weekday), 1],
    ["office hours", hours(8, 17, weekday), 1],
    ["office hours and one long day", hours(8, 17, weekday).map((day) => (day.from === new Date(2026, 3, 1, 8).getTime() ? { from: day.from - 8 * HOUR, to: day.to + 7 * HOUR } : day)), 1],
    ["every other day", hours(0, 24, (_, i) => i % 2 === 0), 1],
    ["short days from April on", [...hours(8, 17, (day) => weekday(day) && day < new Date(2026, 3, 1)), ...hours(8, 11, (day) => weekday(day) && day >= new Date(2026, 3, 1))], 1],
    ["no Mondays", hours(8, 17, (day) => day.getDay() !== 1), 1],
  ])("names the same days however far the plot is panned, with room and without a hole: %s", (_, calendar, fontScale) => {
    const view = new SceneView(new SceneData(() => {}));
    view.setOptions({ ...view.options, calendar });
    view.fontScale = fontScale;
    view.width = 840;
    view.showWall([t("2026-03-02T00:00:00+01:00"), t("2026-07-06T00:00:00+02:00")]);
    const [start, to] = view.domain;
    for (let span = to - start; span > (to - start) / 30; span *= 0.93) {
      const told = new Map<number, boolean>();
      const runs = new Set<number>();
      for (let i = 0; i < 24; i++) {
        view.domain = [start + (i * span) / 17, start + (i * span) / 17 + span];
        const bands = view.bands();
        const at = `${span / HOUR} working hours, panned ${i} times`;
        runs.add(bands.months.length > 0 ? 0 : bands.daysPerDate);
        for (const day of bands.days) {
          expect(told.get(day.start) ?? day.named, `${new Date(day.start).toDateString()}, ${at}`).toBe(day.named);
          told.set(day.start, day.named);
        }
        const xs = bands.days.filter((day) => day.named).map((day) => day.x);
        const least = DATE_ROOM * fontScale * SHORT_DAY - 1;
        expect(Math.min(Infinity, ...gaps(xs)), at).toBeGreaterThanOrEqual(least);
        if (bands.days.length > 0) expect(xs.length, at).toBeGreaterThan(0);
      }
      expect(runs.size, `${span / HOUR} working hours`).toBe(1);
    }
  });

  it.each(["16:00", "16:10", "16:15", "17:00"])("keeps lines apart, written ones aside, from years to an hour of 08:00 to %s", (end) => {
    const [hours, minutes] = end.split(":").map(Number);
    const calendar = Array.from({ length: 1500 }, (_, i) => new Date(2024, 0, 1 + i))
      .filter((day) => day.getDay() !== 0 && day.getDay() !== 6)
      .map((day) => ({ from: new Date(day).setHours(8), to: new Date(day).setHours(hours!, minutes!) }));
    const view = new SceneView(new SceneData(() => {}));
    view.setOptions({ ...view.options, calendar });
    view.width = 840;
    view.showWall([t("2025-01-06T08:00:00+01:00"), t("2027-01-04T08:00:00+01:00")]);
    const middle = (view.domain[0] + view.domain[1]) / 2;
    while (view.domain[1] - view.domain[0] > HOUR) {
      const { days: marked, ticks, seams, step } = view.bands();
      /* Which times are written, asked of the rule that writes them and not of
         the flag the lines are drawn by. */
      const timed = timedTicks(ticks, DATE_ROOM);
      const lined = new Map<number, boolean>();
      for (const m of marked) if (m.line) lined.set(m.x, m.named || lined.get(m.x) === true);
      for (const m of ticks) if (m.line) lined.set(m.x, (step < DAY ? timed.has(m.x) : m.named) || lined.get(m.x) === true);
      for (const x of seams) lined.set(x, lined.get(x) === true);
      const xs = [...lined.keys()].filter((x) => x >= 0 && x <= 840).sort((a, b) => a - b);
      const close = xs.slice(1).filter((x, i) => x - xs[i]! < LINE_SPACING && !(lined.get(x) && lined.get(xs[i]!)));
      expect(close, `${(view.domain[1] - view.domain[0]) / HOUR} working hours: ${xs.join(" ")}`).toEqual([]);
      view.domain = zoomDomain(view.domain, middle, 0.97, { min: HOUR, max: 10_000 * DAY });
    }
  });

  it.each([840, 270, 3000])("keeps any two lines apart at every zoom from two years to one hour, on %d px", (width) => {
    let domain: [number, number] = [t("2025-01-01T00:00:00+01:00"), t("2027-01-01T00:00:00+01:00")];
    while (domain[1] - domain[0] > HOUR) {
      const { xs } = linesOf(domain, width);
      expect(Math.min(Infinity, ...gaps(xs)), `${(domain[1] - domain[0]) / DAY} days`).toBeGreaterThanOrEqual(LINE_SPACING);
      domain = zoomDomain(domain, t("2026-03-29T12:00:00+02:00"), 0.97, { min: HOUR, max: 800 * DAY });
    }
  });
});
