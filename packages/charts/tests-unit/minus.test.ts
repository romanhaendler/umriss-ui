/* A negative number the chart writes has the true minus, U+2212, as wide as the plus and the digits; a hyphen is
   shorter and is often passed over when read aloud. A caller's own format function writes what it writes. */

import { describe, expect, it } from "vitest";
import { formatFn, formatTick, formatValue, tickFn } from "../src/format";

describe("the minus of a written number", () => {
  it("is U+2212 on ticks and in values", () => {
    expect(formatTick(-1500, 500, "en-GB")).toBe("\u22121,500");
    expect(formatValue(-3.5, "de-DE")).toBe("\u22123,5");
    expect(tickFn({ decimals: 1 }, "en-GB", 1)(-2)).toBe("\u22122.0");
    expect(formatFn({ style: "currency", currency: "EUR" }, "en-GB")(-2)).toBe("\u2212€2.00");
  });

  it("is U+2212 in scientific notation too", () => {
    expect(formatValue(-1.19e-4, "de-DE")).toBe("\u22121,19·10⁻⁴");
    expect(formatFn({ notation: "scientific" }, "en-GB")(-0.002)).toBe("\u22122E\u22123");
  });

  it("leaves a caller's own function alone", () => {
    expect(formatFn((v) => String(v), "en-GB")(-3)).toBe("-3");
    expect(tickFn((v) => `${v} K`, "en-GB", 1)(-3)).toBe("-3 K");
  });
});
