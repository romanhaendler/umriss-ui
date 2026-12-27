/* Auto-pan: the plot pans along while a drag is near its edge.

   Pixels per frame of a 60 Hz screen along one axis, on a plot 1000 px wide
   (`autoPanStep` scales it by the time that passed and the plot's width). Within the edge zone the speed rises
   quadratically toward the edge - slow where a planner only brushes the zone,
   fast where they push against the edge - and holds its top speed once the
   pointer has left the plot. A plot with no middle between its two zones does
   not pan: there would be no position that means "stay". */

/** The width of the edge zone, in pixels. */
export const AUTO_PAN_ZONE = 32;
/** The top speed, in pixels per frame. */
export const AUTO_PAN_MAX = 18;

export function autoPanSpeed(position: number, size: number): number {
  if (!(size > 2 * AUTO_PAN_ZONE)) return 0;
  const intoStart = AUTO_PAN_ZONE - position;
  const intoEnd = position - (size - AUTO_PAN_ZONE);
  const depth = Math.max(intoStart, intoEnd);
  if (depth <= 0) return 0;
  const share = Math.min(1, depth / AUTO_PAN_ZONE);
  const speed = AUTO_PAN_MAX * share * share;
  return intoStart > 0 ? -speed : speed;
}

/** A frame of 60 Hz, and the plot width the speeds are given for. */
const FRAME = 1000 / 60;
const WIDTH = 1000;
/** The longest pause one step makes up for: after a stall the view does not leap. */
const LONGEST = 100;

/** How far to pan for `elapsed` milliseconds; along time, in proportion to the
    plot's width, so that a second at the edge passes the same share of the view. */
export function autoPanStep(speed: number, elapsed: number, width = WIDTH): number {
  return speed * (Math.min(LONGEST, elapsed) / FRAME) * (width / WIDTH);
}

/** Which edges of one axis a drag may pan at. An edge is armed once the
    pointer was outside its zone or moved towards it: a bar taken near an edge
    does not run off under a hand that holds still or heads away. */
export interface Armed {
  low: number;
  high: number;
  start: boolean;
  end: boolean;
}

export const unarmed = (position: number): Armed => ({ low: position, high: position, start: false, end: false });

/** How far back from its farthest point a pointer has to come to head for an edge. */
const HEADING = 3;

/** The speed at `position`, with the arming brought up to it. */
export function armedSpeed(armed: Armed, position: number, size: number): number {
  armed.low = Math.min(armed.low, position);
  armed.high = Math.max(armed.high, position);
  armed.start ||= position >= AUTO_PAN_ZONE || position <= armed.high - HEADING;
  armed.end ||= position <= size - AUTO_PAN_ZONE || position >= armed.low + HEADING;
  const speed = autoPanSpeed(position, size);
  return (speed < 0 ? armed.start : armed.end) ? speed : 0;
}
