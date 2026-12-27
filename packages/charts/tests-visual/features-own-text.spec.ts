/* The chart's words are its own: the page's text settings do not rewrite them,
   and a drag on the plot selects none of them. */

import { test, expect } from "@playwright/test";
import { openExample } from "./navigation";

test.beforeEach(() => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
});

test("a drag across the plot selects no text", async ({ page }) => {
  await openExample(page, "bar", "mark-a-range-of-bars");
  const plot = page.locator('[data-example="mark-a-range-of-bars"] .uc-plot').first();
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  await page.mouse.move(box.x + 5, box.y + 5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 60, { steps: 8 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()?.toString() ?? "")).toBe("");
});

test("the page's capitals, italics and letter spacing do not reach the chart", async ({ page }) => {
  await openExample(page, "line", "multi-series");
  const example = page.locator('[data-example="multi-series"]');
  await example.evaluate((el) => {
    el.style.textTransform = "uppercase";
    el.style.letterSpacing = "3px";
    el.style.fontStyle = "italic";
  });
  const label = example.locator(".uc-tick-label").first();
  await expect(label).toHaveCSS("text-transform", "none");
  // Tick labels have a spacing of their own; the root has none of the page's.
  await expect(example.locator(".uc-root")).toHaveCSS("letter-spacing", "normal");
  await expect(label).toHaveCSS("font-style", "normal");
});
