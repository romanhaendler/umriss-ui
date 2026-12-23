/* The lists of findings an accessibility check lets pass: they need no browser,
   only the lists. */

import { describe, expect, it } from "vitest";
import { OPEN, TOLERATED } from "../checks/accessibility";

describe("the accessibility check", () => {
  it("has a written reason for every tolerated colour", () => {
    /* The rule as a test: never across the board. An entry without a
       reason is a switching-off that disguises itself as a decision. */
    for (const entry of TOLERATED) {
      expect(entry.reason.length, `${entry.foreground} on ${entry.background}`).toBeGreaterThan(40);
      expect(entry.upTo).toBeGreaterThan(0);
    }
    /* And the list stays short. If it grows, that is a signal and not a side
       matter. */
    expect(TOLERATED.length).toBeLessThanOrEqual(6);
  });

  it("points every open finding at a follow-up", () => {
    for (const entry of OPEN) expect(entry.reason).toContain(".scratch/");
  });
});
