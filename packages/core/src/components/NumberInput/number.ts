/* Reading and writing a number in the notation the formats use: the thousands
   and decimal separators come from there, not declared a second time
   (ADR-0024). Pure functions without React - the seam at which NumberInput is
   tested. */

import { DEFAULT_SEPARATORS, type Separators } from "../../lib/language/formats";

/** A notation: its separators, and whether it groups in the Indian way
    (12,34,567) - two digits to a group but for the last three. */
export type Notation = Separators & { readonly indian?: boolean };

/*
 * How "." and "," are read, whichever language is in use:
 * - both in the text: the last one is the decimal sign, the other one groups;
 * - one of them several times: it groups;
 * - a single one that cannot group - it is not the language's group sign, or
 *   not exactly three digits follow it (two or three in the Indian grouping),
 *   or nothing but zeros stand before it - is the decimal sign;
 * - otherwise the language decides: "1.234" in German is 1234.
 * A space or an apostrophe that is the language's group sign only ever groups.
 * Groups have three digits (the Indian ones two, the last three); one group
 * sign may stand at the very end: it has just been typed.
 */
const plainOf = (raw: string, { group, decimal, indian }: Notation): string | null => {
  /* U+2212, the minus several locales write, is the plain "-". Where the group
     separator is itself a space (fr, sv), a space between digits is that
     separator and is judged as one; elsewhere spaces carry no meaning. */
  const spaced = /^\s$/.test(group);
  let text = raw.replaceAll("\u2212", "-").trim().replace(/\s/g, spaced ? group : "");
  const apostrophe = group === "\u2019" || group === "'";
  if (apostrophe) text = text.replace(/['\u2019]/g, group);
  const [mantissa = "", exponent, ...more] = text.split(/e/i);
  if (more.length > 0 || (exponent !== undefined && !/^[+-]?\d*$/.test(exponent))) return null;
  const sign = mantissa.startsWith("-") ? "-" : "";
  /* A typed plus says nothing the digits do not. */
  const body = mantissa.slice(sign.length || (mantissa.startsWith("+") ? 1 : 0));

  const grouping = spaced || apostrophe ? group : "";
  const signs = new Set([".", ",", decimal, grouping ? "" : group]);
  const found = [...body].filter((char) => signs.has(char));
  const last = found[found.length - 1];
  let point = "";
  let grouper = "";
  // A single sign that groups: how many digits follow it is judged here, not below.
  let lone = false;
  if (new Set(found).size > 2) return null;
  if (new Set(found).size === 2) {
    point = last as string;
    if (body.indexOf(point) !== body.lastIndexOf(point)) return null;
    grouper = found[0] as string;
  } else if (found.length > 1) grouper = last as string;
  else if (last !== undefined) {
    const [before = "", after = ""] = body.split(last);
    lone = last === group && /[1-9]/.test(before) && (after === "" || after.length === 3 || (!!indian && after.length === 2));
    if (lone) grouper = last;
    else point = last;
  }
  if (grouping && body.includes(grouping)) {
    if (grouper) return null;
    grouper = grouping;
  }

  const [integer = "", fraction = ""] = point ? body.split(point) : [body];
  if (!/^\d*$/.test(fraction)) return null;
  const groups = grouper ? integer.split(grouper) : [integer];
  if (groups.length === 1) {
    if (!/^\d*$/.test(integer)) return null;
  } else {
    if (!point && exponent === undefined && groups[groups.length - 1] === "") groups.pop();
    const fits = groups.every((digits, i) => {
      if (!/^\d+$/.test(digits)) return false;
      if (i === 0) return !digits.startsWith("0");
      return lone || digits.length === 3 || (!!indian && i < groups.length - 1 && digits.length === 2);
    });
    if (!fits) return null;
  }
  return sign + groups.join("") + (point ? `.${fraction}` : "") + (exponent === undefined ? "" : `e${exponent}`);
};

/** Whether the text can stand as a number in the notation. An empty text and a
    lone minus can stand: they are "no value". */
export const isReadable = (raw: string, notation: Notation = DEFAULT_SEPARATORS): boolean =>
  plainOf(raw, notation) !== null;

/**
 * Reads a number in the given notation - the default one where none is given.
 * An empty string, a lone minus and anything unreadable are "no value" and are
 * thereby distinguishable from zero.
 */
export function parseNumber(raw: string, notation: Notation = DEFAULT_SEPARATORS): number | null {
  const plain = plainOf(raw, notation);
  if (plain === null || plain === "" || plain === "-") return null;
  const value = Number(plain);
  return Number.isFinite(value) ? value : null;
}

export interface NumberConstraints {
  min?: number;
  max?: number;
  /** Decimal places; undefined leaves the value unrounded. */
  decimals?: number;
}

/** `n` times ten to the `k`, exactly: the exponent is moved in the decimal
    text, so that 1.005 is 100.5 at two places and not 100.49999999999999. */
const shift = (n: number, k: number): number => {
  const [mantissa, exponent] = n.toExponential().split("e");
  return Number(`${mantissa}e${Number(exponent) + k}`);
};

/** Rounds half away from zero to `decimals` places as the decimal text reads
    (1.005 -> 1.01, -2.5 -> -3). A precision beyond what a double holds leaves
    the value as it is. */
export function roundTo(value: number, decimals: number): number {
  const scaled = shift(Math.abs(value), decimals);
  if (!Number.isFinite(scaled)) return value;
  return Math.sign(value) * shift(Math.round(scaled), -decimals);
}

/**
 * Brings a value inside the permitted constraints and to the required
 * precision. Order: clamp first, then round - the rounding can therefore
 * lift the value half a rounding step beyond the constraint.
 */
export function clampNumber(value: number, constraints: NumberConstraints = {}): number {
  const { min, max, decimals } = constraints;
  let result = value;
  if (min !== undefined) result = Math.max(min, result);
  if (max !== undefined) result = Math.min(max, result);
  if (decimals !== undefined) result = roundTo(result, decimals);
  return result;
}

/** Negative values are possible as long as no minimum from zero applies. */
export const negativeAllowed = (min?: number) => min === undefined || min < 0;

/** The decimal separator only makes sense where decimal places are allowed. */
export const decimalsAllowed = (decimals?: number) => decimals !== 0;

/**
 * Strikes from a raw input everything the configuration does not permit. "."
 * and "," stay, whichever the notation uses - `parseNumber` decides what they
 * are -, only the notation's own decimal separator and the minus conditionally.
 */
export function filterInput(
  raw: string,
  constraints: NumberConstraints = {},
  { group, decimal }: Separators = DEFAULT_SEPARATORS,
): string {
  /* A typed "." becomes the notation's decimal separator where the dot is not
     its group separator (fr-CH, the number pad's key) and no separator of its
     own stands in the text. */
  const text = group === "." || decimal === "." || raw.includes(decimal) ? raw : raw.replaceAll(".", decimal);
  const allowed = new Set([..."0123456789", ".", ",", group]);
  if (group === "\u2019" || group === "'") allowed.add("'").add("\u2019");
  if (decimalsAllowed(constraints.decimals)) allowed.add(decimal);
  else allowed.delete(decimal);
  if (negativeAllowed(constraints.min)) allowed.add("-").add("\u2212");
  // "E" and "+" for an exponent: the field reads the "1E-11" it writes for a tiny value.
  for (const char of "eE+") allowed.add(char);
  allowed.delete("");
  return [...text].filter((char) => allowed.has(char) || /\s/.test(char)).join("");
}

/** The decimal places a number is written with: 0.25 has two, 1e-7 has seven. */
const placesOf = (n: number): number => {
  const [mantissa = "", exponent = "0"] = n.toExponential().split("e");
  return Math.max(0, (mantissa.split(".")[1]?.length ?? 0) - Number(exponent));
};

/**
 * The next value when counting. The factor multiplies the step size
 * (Shift = tenfold step), not the result. The sum is rounded to the places of
 * its parts (0.2 + 0.1 is 0.3), and with a `min` the steps lie on the grid
 * from it: from a value between two grid points the next one in the
 * direction is reached.
 */
export function stepNumber(base: number, direction: 1 | -1, step: number, factor = 1, min?: number): number {
  const size = step * factor;
  if (min !== undefined && Number.isFinite(min) && size > 0) {
    const position = (base - min) / step;
    const onGrid = Math.abs(position - Math.round(position)) < 1e-9;
    const next = direction === 1 ? Math.floor(position + 1e-9) + 1 : Math.ceil(position - 1e-9) - 1;
    const target = onGrid ? Math.round(position) + direction * factor : next + (direction === 1 ? factor - 1 : 1 - factor);
    return roundTo(min + target * step, Math.max(placesOf(min), placesOf(step)));
  }
  return roundTo(base + direction * size, Math.max(placesOf(base), placesOf(size)));
}
