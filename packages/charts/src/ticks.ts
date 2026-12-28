/* Tick algorithm: the classical 1-2-5 grid.
   Step ∈ {1, 2, 5}·10ⁿ, ticks lie on multiples of the step, domain boundaries
   widened to ticks under "nice".
   Purely functional and free of the DOM - fully unit tested. */

/** Normalise −0 to +0 (arises from Math.ceil(-0.4)). */
function normalizeZero(v: number): number {
  return Object.is(v, -0) ? 0 : v;
}

/** A span no wider than the float noise of its ends: 0.1 + 0.2 beside 0.3. A
    step over it would count past 2^53, where counting stops counting. */
function flat(min: number, max: number): boolean {
  return Math.abs(max - min) <= 1e-12 * Math.max(Math.abs(min), Math.abs(max));
}

/** A constant series' domain: ±1, and for a value so large that 1 is its noise, a margin of its size. */
function around(min: number, max: number): [number, number] {
  const margin = Math.max(1, 1e-12 * Math.max(Math.abs(min), Math.abs(max)));
  return [min - margin, max + margin];
}

/** Step for a span at an intended tick count. */
export function tickStep(span: number, count: number): number {
  if (!Number.isFinite(span) || span <= 0) return 1;
  const target = Math.max(1, Math.floor(count));
  const raw = span / target;
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
  const normalized = raw / magnitude;
  // Epsilon against floating point noise: 0.001/5 yields 2.0000000000000004 in
  // binary, and without a tolerance that would wrongly become the step 5 and
  // not 2.
  const eps = 1e-9;
  const factor =
    normalized <= 1 + eps ? 1 : normalized <= 2 + eps ? 2 : normalized <= 5 + eps ? 5 : 10;
  return factor * magnitude;
}

/** Decimal places a step calls for (0.25 → 2). */
export function decimalsForStep(step: number): number {
  const magnitude = Math.abs(step);
  if (!Number.isFinite(magnitude) || magnitude === 0) return 0;
  const exponent = Math.floor(Math.log10(magnitude));
  let digits = exponent < 0 ? -exponent : 0;
  const tolerance = magnitude * 1e-9;
  while (digits < 12 && Math.abs(Number(magnitude.toFixed(digits)) - magnitude) > tolerance) {
    digits++;
  }
  return digits;
}

/** Rounds floating point artefacts out of i·step. */
function roundTo(v: number, digits: number): number {
  if (digits <= 0 || !Number.isFinite(v) || Math.abs(v) >= 1e21) return normalizeZero(v);
  return normalizeZero(Number(v.toFixed(Math.min(20, digits))));
}

/** Domain widened to nice boundaries. Constant series → ±1. With `headroom`, a
    maximum above zero, or a minimum below it, that already stands on a
    boundary gets one more step, so a bar of that length does not touch the edge. */
export function niceDomain(
  min: number,
  max: number,
  count: number,
  headroom = false,
  step = tickStep(max - min, count),
): [number, number] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (flat(min, max)) return around(min, max);
  const digits = decimalsForStep(step);
  const top = Math.ceil(max / step) * step;
  const bottom = Math.floor(min / step) * step;
  const above = headroom && max > 0 && top - max < step * 1e-9 ? step : 0;
  const below = headroom && min < 0 && min - bottom < step * 1e-9 ? step : 0;
  return [roundTo(bottom - below, digits), roundTo(top + above, digits)];
}

/** Exact domain from the data; constant series → ±1. */
export function dataDomain(min: number, max: number): [number, number] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (flat(min, max)) return around(min, max);
  return [min, max];
}

/** Tick values within the domain (multiples of the step). */
export function ticksFor(min: number, max: number, count: number, given?: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (flat(min, max)) return [normalizeZero(min)];
  const [from, to] = min < max ? [min, max] : [max, min];
  const step = given ?? tickStep(to - from, count);
  const digits = decimalsForStep(step);
  // Tolerance against floating point noise at the domain boundaries.
  const tolerance = step * 1e-9;
  const first = Math.ceil((from - tolerance) / step);
  const last = Math.floor((to + tolerance) / step);
  if (!Number.isFinite(first) || !Number.isFinite(last)) return [];
  const values: number[] = [];
  // Counted from 0: a large `first` must not be the loop's counter.
  for (let k = 0; k <= last - first; k++) {
    values.push(roundTo((first + k) * step, digits));
  }
  return values;
}

/** A further axis' ticks on the first axis' grid: as many ticks as the
    first has, standing at the same shares of the domain, with a 1-2-5 step -
    the smallest whose grid holds [min, max]. The domain is widened to fit, and
    begins and ends where the first one's does, measured in steps: a first axis
    whose ticks do not fill its domain leaves the same margins here. null
    without two ticks to take a grid from. */
export function alignedTicks(
  min: number,
  max: number,
  domain: readonly [number, number],
  ticks: readonly number[],
): { domain: [number, number]; ticks: number[]; step: number } | null {
  const k = ticks.length;
  const t0 = ticks[0];
  const tLast = ticks[k - 1];
  if (k < 2 || t0 === undefined || tLast === undefined || !Number.isFinite(min) || !Number.isFinite(max)) {
    return null;
  }
  const [lo, hi] = flat(min, max) ? around(min, max) : [min, max];
  const grid = (tLast - t0) / (k - 1);
  // The first axis' margins, in steps.
  const before = (t0 - domain[0]) / grid;
  const after = (domain[1] - tLast) / grid;
  const steps = k - 1 + before + after;
  // Float noise out of the ends: 0.1 + 5 · 0.1 is not 0.6.
  const clean = (v: number) => normalizeZero(Number(v.toPrecision(12)));
  let step = tickStep((hi - lo) / steps, 1);
  for (let i = 0; i < 64; i++) {
    const tolerance = step * 1e-9;
    const first = Math.floor((lo + before * step + tolerance) / step) * step;
    const from = first - before * step;
    if (from + steps * step >= hi - tolerance) {
      const digits = decimalsForStep(step);
      return {
        domain: [clean(from), clean(from + steps * step)],
        ticks: Array.from({ length: k }, (_, j) => roundTo(first + j * step, digits)),
        step,
      };
    }
    step = tickStep(step * 1.5, 1);
  }
  return null;
}
