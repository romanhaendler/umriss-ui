/* Sentences with a count read as sentences at one, in both languages. */

import { describe, expect, it } from "vitest";
import { DEFAULT_WORDING as en } from "../src/lib/language/wording";
import { GERMAN_WORDING as de } from "../src/lib/language/de";

describe("Sentences with a count", () => {
  it("has a singular", () => {
    expect(en.dashboardFootprint(12, 1)).toBe("12 of 12 columns, 1 row");
    expect(de.dashboardFootprint(12, 1)).toBe("12 von 12 Spalten, 1 Zeile");
    expect(en.selectedOnPage(1, "1")).toBe("The one row on this page is selected.");
    expect(de.alarmBannerMore(1)).toBe("1 weiterer");
  });

  it("asks for what to enter where a day is out of bounds", () => {
    expect(en.dateOutOfRange("1 March", "31 March")).toBe("Must be between 1 March and 31 March");
    expect(de.dateOutOfRange(null, "31.03.2026")).toBe("Spätestens 31.03.2026");
  });
});
