/* Under a finger: a tap on a bar shows its tooltip clear of the bar, a tap elsewhere or a scroll takes it away, and the
   whole head of a group folds it. Light only. */

import { test, expect } from "@playwright/test";
import { openExample } from "./navigation";
import { DAY_OF_PLAN, plotOf } from "./plot";

test.use({ hasTouch: true });

test.beforeEach(async ({ page }) => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
  await page.clock.setFixedTime(new Date("2026-03-17T10:30:00"));
});

test("@quick a tap on a bar shows its tooltip until a tap elsewhere or a scroll", async ({ page }) => {
  await openExample(page, "tooltip", "default-tooltip");
  const example = page.locator('[data-example="default-tooltip"]');
  const plot = await plotOf(page, example, DAY_OF_PLAN);
  const tooltip = example.locator("[data-schedule-tooltip]");
  const [x, y] = [plot.x(13), plot.y("van-455")];

  await page.touchscreen.tap(x, y);
  await expect(tooltip).toBeVisible();
  const box = (await tooltip.boundingBox())!;
  expect(x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height, "under the finger").toBe(false);

  await page.touchscreen.tap(5, 5);
  await expect(tooltip).toBeHidden();

  await page.touchscreen.tap(x, y);
  await expect(tooltip).toBeVisible();
  await page.evaluate(() => window.scrollBy(0, 40));
  await expect(tooltip).toBeHidden();
});

test("@quick a tap on a group's head folds it", async ({ page }) => {
  await openExample(page, "lane-groups", "fold-from-outside");
  const head = page.locator('[data-example="fold-from-outside"] [data-group][data-row]').first();
  const chevron = head.locator("button[aria-expanded]");
  const before = await chevron.getAttribute("aria-expanded");
  /* Its middle: the lane count gives way where a font leaves it no room. */
  await head.tap();
  await expect(chevron).not.toHaveAttribute("aria-expanded", before!);
});
