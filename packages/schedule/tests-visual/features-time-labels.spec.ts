/* On a phone the time axis still names at least two times, so that a length
   can be read, and none is cut by the band. */

import { test, expect } from "@playwright/test";
import { openExample } from "./navigation";

test.use({ viewport: { width: 360, height: 740 } });

test.beforeEach(() => test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)"));

for (const [pageId, exampleId] of [
  ["time-axis", "a-week"],
  ["installation", "smallest-schedule"],
  ["where-it-may-go", "lanes-that-fit"],
  ["ripple", "ripple-on-every-drag"],
  ["move-and-lane", "move-to-another-lane"],
] as const) {
  test(`${pageId}/${exampleId} names at least two times on a phone @quick`, async ({ page }) => {
    await openExample(page, pageId, exampleId);
    const band = page.locator(`[data-example="${exampleId}"] [data-schedule-ticks]`).first();
    const outer = (await band.boundingBox())!;
    const boxes = await band
      .locator("[data-schedule-overlay='time label']")
      .evaluateAll((labels) => labels.map((label) => label.getBoundingClientRect().toJSON() as { left: number; right: number }));
    expect(boxes.length).toBeGreaterThanOrEqual(2);
    boxes.sort((a, b) => a.left - b.left);
    expect(boxes[0]!.left).toBeGreaterThanOrEqual(outer.x - 0.5);
    expect(boxes.at(-1)!.right).toBeLessThanOrEqual(outer.x + outer.width + 0.5);
    boxes.slice(1).forEach((box, i) => expect(box.left).toBeGreaterThan(boxes[i]!.right));
  });
}
