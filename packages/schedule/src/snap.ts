/* Snapping: a wall-clock time onto a raster (ADR-0023).

   The raster lies on LOCAL time, counted from local midnight plus an offset: a
   raster of two hours means 06:00, 08:00, 10:00 on the wall clock, and a
   raster of eight hours offset by six means handovers at 06:00, 14:00
   and 22:00 - never UTC's hours. The line lies on the local clock, so a raster
   keeps its hours across a clock change. Snapping
   shapes the ghost and therefore the intent - never the stored data. */

import { DAY, localOffset } from "@umriss-ui/charts";

/** A raster: a step, and where it starts after local midnight. */
export interface SnapRaster {
  /** The distance between two lines of the raster, in milliseconds. */
  readonly step: number;
  /** Where the raster starts after local midnight, in milliseconds: six
      hours for handovers at 06:00, 14:00 and 22:00. */
  readonly offset: number;
}

/** `time` onto the nearest line of the raster in the zone's time, the reader's
    unless one is named - a step alone starts at the zone's midnight. A step of
    zero or less is no raster: the time stays as it is.

    Nearest in real time, over the instants the lines have: a line in the
    doubled hour has two, so that a time that moves one way never snaps to one
    that moves the other. A line in the skipped hour has none of its own and is
    read with the offset after the change. */
export function snapTime(time: number, raster: number | SnapRaster, timeZone?: string): number {
  const { step, offset } = typeof raster === "number" ? { step: raster, offset: 0 } : raster;
  if (!(step > 0) || !Number.isFinite(time)) return time;
  // localOffset is minus the UTC offset: `instant = line on the local clock + localOffset(instant)`.
  const reach = Math.max(step, DAY);
  const before = localOffset(time - reach, timeZone);
  const after = localOffset(time + reach, timeZone);
  if (before === after) return offset + Math.round((time - after - offset) / step) * step + after;
  const offsets = [before, after];
  let best = time;
  let distance = Infinity;
  for (const from of offsets) {
    const k = Math.floor((time - from - offset) / step);
    for (let j = k - 1; j <= k + 2; j++) {
      const line = offset + j * step;
      const own = offsets.map((o) => line + o).filter((at) => at - localOffset(at, timeZone) === line);
      for (const at of own.length > 0 ? own : [line + after]) {
        const far = Math.abs(at - time);
        if (far < distance || (far === distance && at > best)) [best, distance] = [at, far];
      }
    }
  }
  return best;
}
