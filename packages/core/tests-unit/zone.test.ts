import { describe, expect, it } from "vitest";
import { zoneFields, zoneInstant } from "../src/lib/zone";

const HOUR = 3_600_000;

describe("zone arithmetic", () => {
  it("named Europe/Berlin it equals the Date's own, every hour of 2026", () => {
    for (let t = Date.UTC(2025, 11, 31, 12); t < Date.UTC(2027, 0, 1, 12); t += HOUR) {
      const named = zoneFields(t, "Europe/Berlin");
      expect(named).toEqual(zoneFields(t, undefined));
      expect(zoneInstant(named, "Europe/Berlin").getTime()).toBe(zoneInstant(named, undefined).getTime());
    }
  });

  it("Berlin's missing and doubled hour match the Date's own, every hour of the two days", () => {
    for (const [month, day] of [[2, 29], [9, 25]] as const) {
      for (let hours = 0; hours < 24; hours++) {
        const clock = { year: 2026, month, day, hours, minutes: 30 };
        expect(zoneInstant(clock, "Europe/Berlin").getTime()).toBe(zoneInstant(clock, undefined).getTime());
      }
    }
    expect(zoneInstant({ year: 2026, month: 2, day: 29, hours: 2, minutes: 30 }, "Europe/Berlin").toISOString()).toBe(
      "2026-03-29T01:30:00.000Z",
    );
    expect(zoneInstant({ year: 2026, month: 9, day: 25, hours: 2, minutes: 30 }, "Europe/Berlin").toISOString()).toBe(
      "2026-10-25T00:30:00.000Z",
    );
  });

  it("New York on 8 March and 1 November 2026", () => {
    const ny = "America/New_York";
    expect(zoneFields(Date.UTC(2026, 2, 8, 6, 59), ny)).toMatchObject({ day: 8, hours: 1, minutes: 59, weekday: 0 });
    expect(zoneFields(Date.UTC(2026, 2, 8, 7, 0), ny)).toMatchObject({ day: 8, hours: 3, minutes: 0 });
    expect(zoneInstant({ year: 2026, month: 2, day: 8, hours: 2, minutes: 30 }, ny).toISOString()).toBe("2026-03-08T07:30:00.000Z");
    expect(zoneFields(Date.UTC(2026, 10, 1, 5, 30), ny)).toMatchObject({ day: 1, hours: 1, minutes: 30 });
    expect(zoneFields(Date.UTC(2026, 10, 1, 6, 30), ny)).toMatchObject({ day: 1, hours: 1, minutes: 30 });
    expect(zoneInstant({ year: 2026, month: 10, day: 1, hours: 1, minutes: 30 }, ny).toISOString()).toBe("2026-11-01T05:30:00.000Z");
    expect(zoneInstant({ year: 2026, month: 10, day: 2 }, ny).toISOString()).toBe("2026-11-02T05:00:00.000Z");
  });

  it("Kolkata stands at +05:30", () => {
    const f = zoneFields(Date.UTC(2026, 5, 1, 20, 0), "Asia/Kolkata");
    expect(f).toMatchObject({ month: 5, day: 2, hours: 1, minutes: 30, weekday: 2 });
    expect(zoneInstant({ year: 2026, month: 5, day: 2 }, "Asia/Kolkata").toISOString()).toBe("2026-06-01T18:30:00.000Z");
  });

  it("an unknown zone throws", () => {
    expect(() => zoneFields(0, "Mars/Base")).toThrow(RangeError);
  });

  it("groups 100,000 instants by day, one instant per Berlin day", () => {
    const start = Date.UTC(2026, 0, 1);
    const days = new Set<number>();
    for (let i = 0; i < 100_000; i++) {
      const f = zoneFields(start + i * 300_000, "Europe/Berlin");
      days.add(zoneInstant({ year: f.year, month: f.month, day: f.day }, "Europe/Berlin").getTime());
    }
    /* 100,000 steps of five minutes span 347.2 days from 1 January 00:00 UTC, which is 01:00 in Berlin. */
    expect(days.size).toBe(348);
  });
});

describe("the zone arithmetic at its edges", () => {
  it("names the weekday of a day before 1970", () => {
    expect(zoneFields(Date.UTC(1969, 11, 25, 12), "Europe/Berlin").weekday).toBe(4);
  });

  it("carries a month below January into the year before", () => {
    expect(zoneInstant({ year: 2026, month: -1, day: 1 }, "UTC").toISOString()).toBe("2025-12-01T00:00:00.000Z");
  });

  it("is not thrown off by the milliseconds of the first instant it is asked about", () => {
    // A day with a clock change is looked up by the quarter hour.
    const noon = Date.UTC(2031, 2, 30, 12);
    expect(zoneFields(noon + 500, "Europe/Berlin")).toMatchObject({ hours: 14, minutes: 0, seconds: 0 });
    expect(zoneFields(noon, "Europe/Berlin")).toMatchObject({ hours: 14, minutes: 0, seconds: 0 });
  });
});
