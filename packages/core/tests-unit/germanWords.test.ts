/* German that no type can check: the dative after "von", the full stop of an
   abbreviation, and one verb for one action. */

import { describe, expect, it } from "vitest";
import { GERMAN_WORDING as de } from "../src/lib/language/de";

describe("the German wording", () => {
  it("counts in the dative after von", () => {
    expect(de.filteredOfTotal("3", "12", 12)).toBe("3 von 12 Einträgen");
    expect(de.filteredOfTotal("1", "1", 1)).toBe("1 von 1 Eintrag");
  });

  it("folds with the same words everywhere", () => {
    expect([de.scheduleFoldGroup, de.scheduleUnfoldGroup]).toEqual(["Gruppe zuklappen", "Gruppe aufklappen"]);
  });

  it("writes one selected row in words", () => {
    expect(de.selectedOnPage(1, "1")).toBe("Die eine Zeile dieser Seite ist ausgewählt.");
  });
});
