/* A pointer that moves one way never snaps to a time that moves the other way:
   a property of `snapTime`, walked minute by minute over both clock changes. */

import { describe, expect, it } from "vitest";
import { HOUR, MINUTE } from "@umriss-ui/charts";
import { snapTime } from "../src/snap";

const ZONES = {
  "Europe/Berlin": ["2026-03-29T01:00:00Z", "2026-10-25T01:00:00Z"],
  "America/New_York": ["2026-03-08T07:00:00Z", "2026-11-01T06:00:00Z"],
  /* Half an hour of daylight saving. */
  "Australia/Lord_Howe": ["2026-04-04T15:00:00Z", "2026-10-03T15:30:00Z"],
};

const RASTERS = [15 * MINUTE, 30 * MINUTE, HOUR, 2 * HOUR, { step: 8 * HOUR, offset: 6 * HOUR }, { step: 24 * HOUR, offset: 2.5 * HOUR }];

describe.each(Object.entries(ZONES))("snapping in %s", (zone, changes) => {
  it("keeps the order of the times it is given", () => {
    for (const change of changes) {
      for (const raster of RASTERS) {
        let last = -Infinity;
        for (let at = Date.parse(change) - 26 * HOUR; at <= Date.parse(change) + 26 * HOUR; at += MINUTE) {
          const snapped = snapTime(at, raster, zone);
          if (snapped < last) expect.fail(`${JSON.stringify(raster)}: ${new Date(at).toISOString()} -> ${new Date(snapped).toISOString()} after ${new Date(last).toISOString()}`);
          last = snapped;
        }
      }
    }
  });
});
