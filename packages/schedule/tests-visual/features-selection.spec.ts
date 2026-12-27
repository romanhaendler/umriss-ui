/* A drag on the plot selects no text of the page around it, wherever it ends
   up. */

import { test, expect } from "@playwright/test";
import { openExample } from "./navigation";

test.beforeEach(() => test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)"));

test("a drag out of the plot selects nothing, and text is selectable again after it @quick", async ({ page }) => {
  await openExample(page, "installation", "smallest-schedule");
  const plot = page.locator('[data-example="smallest-schedule"] [data-schedule-plot]');
  await plot.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
  const box = (await plot.boundingBox())!;
  const selection = () => page.evaluate(() => String(getSelection()));
  for (const escape of [false, true]) {
    await page.evaluate(() => getSelection()!.removeAllRanges());
    await page.mouse.move(box.x + box.width / 2, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 100, box.y + box.height + 120, { steps: 8 });
    if (escape) await page.keyboard.press("Escape");
    await page.mouse.move(box.x + 40, box.y + box.height + 200, { steps: 8 });
    await page.mouse.up();
    expect(await selection()).toBe("");
  }
  /* The hold ends with the gesture. */
  expect(await page.evaluate(() => document.dispatchEvent(new Event("selectstart", { cancelable: true })))).toBe(true);
});
