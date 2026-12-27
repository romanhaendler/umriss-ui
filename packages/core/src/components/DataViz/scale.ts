/* The value mapping of the DataViz marks. Pure functions without React and
   without SVG: the seam at which projection and clamping are checked. */

export type Point = readonly [number, number];

/**
 * Maps a series onto points inside the padded field. x spreads evenly across
 * the width, y is inverted (the largest value lies at the top). A constant
 * series has no span; it is raised to 1, so that nothing is divided by zero.
 * A value that is not finite is a gap: it gives no point and keeps its place on x.
 */
export function project(
  data: readonly number[],
  width: number,
  height: number,
  padding: number,
): Point[] {
  const finite = data.filter(Number.isFinite);
  const minimum = Math.min(...finite);
  const maximum = Math.max(...finite);
  // Halved, so that the span of the largest numbers stays finite.
  const span = maximum / 2 - minimum / 2 || 1;
  const steps = Math.max(1, data.length - 1);
  return data.flatMap((value, index) => {
    if (!Number.isFinite(value)) return [];
    const x = padding + (index / steps) * (width - padding * 2);
    const y = padding + (1 - (value / 2 - minimum / 2) / span) * (height - padding * 2);
    return [[x, y] as const];
  });
}

/** Holds a fill level in the range zero to one; NaN (nought of nought) is zero. */
export const clampFraction = (value: number): number => (Number.isNaN(value) ? 0 : Math.max(0, Math.min(1, value)));

/** The integer percentage of a fill level; it clamps before rounding. */
export const percentDisplay = (value: number): number => Math.round(clampFraction(value) * 100);
