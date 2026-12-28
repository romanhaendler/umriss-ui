/* Evaluation: from the model to a number per quantity. Pure.

   Full precision throughout; rounding happens only in presentation, and the
   one place presentation reaches back in here is the approximation mark: the
   operands as they will be shown, computed with the operator and rounded as
   the result is shown, against the result as shown. Where the two differ, the
   reader redoing the line would not arrive at the number on the screen, and
   the line says so.

   An absent operand makes the quantity absent, naming the given at the root
   of it; a quotient by zero is absent with its own reason. Nothing is ever
   carried on as zero. */

import { assess, verdictWeight } from "@umriss-ui/core";
import type { Assessment, Quality, Verdict } from "@umriss-ui/core";
import type { CalculationModel, Operator, Quantity } from "./model";

/** Why a quantity has no number: a given is missing, or a divisor is zero. */
export type Absence = { kind: "missing"; label: string; labels: readonly string[] } | { kind: "zero"; label: string };

export interface Evaluation {
  /** The number in full precision, or `null`. */
  value: number | null;
  absence?: Absence;
  /** The number as it is shown - in per cent for a percentage - rounded to
      the places it is shown with. `null` where absent. */
  shown: number | null;
  /** The operands as shown do not give the result as shown. */
  approximate: boolean;
  /** Where a target or limits are set. */
  assessment?: Assessment;
  /** The verdict the line shows: with limits - none for an `ok` that misses the target on the one side they guard - or `unknown` when absent. */
  verdict?: Verdict;
  /** The worst verdict inside the derivation, the quantity's own excluded. */
  worst?: Verdict;
  /** A given's own quality, else the worst among its operands'; an operand
      without one counts as good. */
  quality: Quality;
}

/** The fraction digits a quantity is shown with at most: as the caller says,
    else one for a percentage, two for a derived number, and a given as given.
    A built-in default that would round a non-zero value to 0 does not apply:
    the value is then shown without fixed places. */
export function placesOf(quantity: Quantity, value: number): number | undefined {
  if (quantity.decimals !== undefined) return quantity.decimals;
  const places = quantity.format === "percent" ? 1 : quantity.given ? undefined : 2;
  if (places === undefined) return undefined;
  const shown = quantity.format === "percent" ? value * 100 : value;
  return shown !== 0 && round(shown, places) === 0 ? undefined : places;
}

/* The number times ten to the `by`, by moving the exponent of its string form. */
function shift(x: number, by: number): number {
  const [mantissa, exponent = "0"] = String(x).split("e");
  return Number(`${mantissa}e${Number(exponent) + by}`);
}

/* Rounds half away from zero on the number's shortest decimal representation,
   as the formats do: 1.005 is 1.005, not the binary 1.00499…, so it rounds to
   1.01. The decimal point moves by the exponent in the string (`shift`), which
   stays exact. */
function round(value: number, places: number | undefined): number {
  if (places === undefined) return value;
  /* `|| 0`: a number that rounds to zero is zero, never "-0". */
  return Math.sign(value) * shift(Math.round(shift(Math.abs(value), places)), -places) || 0;
}

/** The number as shown: in per cent for a percentage, rounded. */
export function shownOf(quantity: Quantity, value: number, places = placesOf(quantity, value)): number {
  return round(quantity.format === "percent" ? value * 100 : value, places);
}

/** The shown number back as the ratio the operator works on. */
const asOperand = (quantity: Quantity, shown: number) => (quantity.format === "percent" ? shown / 100 : shown);

/* What binary arithmetic leaves behind is taken off: 0.3 − 0.1 − 0.2 is 0 and
   0.1 + 0.2 is 0.3, so that neither a bound nor a divisor is judged by a
   remainder nobody wrote. The result moves to twelve digits of `scale` only
   where that is within the rounding error of `terms` operations; anything
   further off is a real number and stays. Integers are exact as they are. */
function settle(result: number, scale: number, terms: number): number {
  if (Number.isInteger(result) || !Number.isFinite(result)) return result;
  const short = round(result, 11 - Math.floor(Math.log10(scale)));
  return Math.abs(result - short) <= terms * Number.EPSILON * scale ? short : result;
}

/** The operator over the operands in order; in a sum, a negated operand (a
    chain's `Minus`) is taken away. A sum starts at zero: it may have none. */
function apply(operator: Operator, values: readonly number[], negated: readonly boolean[]): number {
  const result = combine(operator, values, negated);
  /* A sum's error grows with what went into it, a product's with what came out. */
  const added = operator === "sum" || operator === "difference";
  return settle(result, added ? values.reduce((a, b) => a + Math.abs(b), 0) : Math.abs(result), values.length);
}

function combine(operator: Operator, values: readonly number[], negated: readonly boolean[]): number {
  const [first, ...rest] = values as [number, ...number[]];
  switch (operator) {
    case "sum":
      return values.reduce((a, b, i) => (negated[i] ? a - b : a + b), 0);
    case "difference":
      return rest.reduce((a, b) => a - b, first);
    case "product":
      return rest.reduce((a, b) => a * b, first);
    case "quotient":
      return first / rest[0]!;
  }
}

const worse = (a: Verdict | undefined, b: Verdict | undefined): Verdict | undefined =>
  b === undefined || (a !== undefined && verdictWeight(a) >= verdictWeight(b)) ? a : b;

const QUALITY_WEIGHT: Record<Quality, number> = { good: 0, uncertain: 1, bad: 2 };

/** Every quantity of the model, evaluated. */
export function evaluate(model: CalculationModel): ReadonlyMap<string, Evaluation> {
  const results = new Map<string, Evaluation>();

  const run = (key: string): Evaluation => {
    const known = results.get(key);
    if (known) return known;
    const quantity = model.quantities.get(key)!;

    let value: number | null = null;
    let absence: Absence | undefined;
    let approximate = false;
    let worst: Verdict | undefined;
    let quality: Quality = "good";

    if (quantity.given) {
      const given = quantity.given.value;
      if (typeof given === "number" && Number.isFinite(given)) value = given;
      else absence = { kind: "missing", label: quantity.label, labels: [quantity.label] };
      quality = quantity.given.quality ?? "good";
    } else {
      const operands = quantity.operands.map((operand) => ({ operand, ...run(operand.key) }));
      for (const o of operands) {
        if (QUALITY_WEIGHT[o.quality] > QUALITY_WEIGHT[quality]) quality = o.quality;
      }
      for (const { operand, verdict, worst: inside } of operands) {
        const here = operand.reference ? verdict : worse(verdict, inside);
        worst = worse(worst, here);
      }
      /* Every missing given is named, once, in operand order; a zero divisor
         only where nothing is missing. */
      const missing = [...new Set(operands.flatMap((o) => (o.absence?.kind === "missing" ? o.absence.labels : [])))];
      absence = missing.length > 0 ? { kind: "missing", label: missing[0]!, labels: missing } : operands.find((o) => o.absence)?.absence;
      const divisor = operands[1];
      if (!absence && quantity.operator === "quotient" && divisor!.value === 0) {
        absence = { kind: "zero", label: model.quantities.get(divisor!.operand.key)!.label };
      }
      if (!absence) {
        const negated = quantity.operands.map((o) => o.negated === true);
        value = apply(quantity.operator!, operands.map((o) => o.value!), negated);
        const fromShown = apply(
          quantity.operator!,
          operands.map((o) => asOperand(model.quantities.get(o.operand.key)!, o.shown!)),
          negated,
        );
        const places = placesOf(quantity, value);
        approximate = shownOf(quantity, fromShown, places) !== shownOf(quantity, value, places);
      }
    }

    const set = { target: quantity.target, limits: quantity.limits };
    const assessment =
      quantity.target !== undefined || (quantity.limits?.length ?? 0) > 0 ? assess(value, set) : undefined;
    /* Where limits guard one side alone, a target missed on that side takes the "OK" away: it would
       contradict "below the target" there. Between limits on both sides the target is a nominal value. */
    const sides = new Set(quantity.limits?.map((limit) => limit.side));
    const missed =
      sides.size === 1 && assessment?.verdict === "ok" && (sides.has("lower") ? assessment.deviation! < 0 : assessment.deviation! > 0);
    let verdict: Verdict | undefined;
    if (sides.size > 0) verdict = missed ? undefined : assessment!.verdict;
    else if (value === null) verdict = "unknown";

    const evaluation: Evaluation = {
      value,
      absence,
      shown: value === null ? null : shownOf(quantity, value),
      approximate,
      assessment,
      verdict,
      worst,
      quality,
    };
    results.set(key, evaluation);
    return evaluation;
  };

  for (const key of model.quantities.keys()) run(key);
  return results;
}
