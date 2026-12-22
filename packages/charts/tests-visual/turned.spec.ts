/* A ranking with bars along x (ADR-0085): where the names stand, and that the
   pointer and the keys find the bars. A behaviour check, light only. */

import { test, expect } from "@playwright/test";
import { openExample } from "./navigation";

test("the names stand unrotated in row order, and the bars answer pointer and keys", { tag: "@quick" }, async ({ page }) => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour check runs once (light)");
  await openExample(page, "bar", "ranking");
  const example = page.locator('[data-example="ranking"]');
  await example.scrollIntoViewIfNeeded();

  const names = example.locator(".uc-axis-y .uc-tick-label");
  await expect(names).toHaveText(["Getting started with the editor", "Import contacts from a spreadsheet", "Change the address of an invoice"]);
  const boxes = await names.evaluateAll((els) => els.map((el) => ({ top: el.getBoundingClientRect().top, height: el.getBoundingClientRect().height })));
  expect(boxes.every((b, i) => b.height < 24 && (i === 0 || b.top > (boxes[i - 1] as { top: number }).top))).toBe(true);

  const plot = (await example.locator(".uc-plot").boundingBox()) as { x: number; y: number; width: number };
  const second = boxes[1] as { top: number; height: number };
  await page.mouse.move(plot.x + plot.width * 0.6, second.top + second.height / 2);
  const tooltip = example.locator(".uc-tooltip");
  await expect(tooltip).toHaveCSS("opacity", "1");
  await expect(tooltip).toContainText("Import contacts from a spreadsheet");
  await expect(tooltip).toContainText("610");

  await page.mouse.move(0, 0);
  await example.locator(".uc-plot").focus();
  await page.keyboard.press("Home");
  await expect(tooltip).toContainText("Getting started with the editor");
  await page.keyboard.press("ArrowDown");
  await expect(tooltip).toContainText("Import contacts from a spreadsheet");
});
