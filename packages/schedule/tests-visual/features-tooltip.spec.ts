/* The tooltip of a low plot stands wholly in the window: it is not cut at the
   plot's edge, and it never lies under the pointer. Light only. */

import { test, expect, type Page } from "@playwright/test";
import { openExample } from "./navigation";
import { DAY_OF_PLAN, plotOf } from "./plot";

test.beforeEach(async ({ page }) => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
  await page.clock.setFixedTime(new Date("2026-03-17T10:30:00"));
});

async function low(page: Page, block: "start" | "end") {
  await openExample(page, "tooltip", "default-tooltip");
  const example = page.locator('[data-example="default-tooltip"]');
  const element = example.locator("[data-schedule-plot]");
  await element.evaluate((plot, block) => plot.scrollIntoView({ block, behavior: "instant" }), block);
  const plot = await plotOf(page, example, DAY_OF_PLAN);
  return { plot, element, tooltip: example.locator("[data-schedule-tooltip]") };
}

/* Makes the content as long as an application's may be. */
const lengthen = (tooltip: ReturnType<Page["locator"]>, lines: number) =>
  tooltip.evaluate((element, lines) => {
    for (let i = 1; i <= lines; i++) element.appendChild(document.createElement("span")).textContent = `Line ${i}`;
  }, lines);

async function expectPlaced(page: Page, tooltip: ReturnType<Page["locator"]>, pointer: { x: number; y: number }, name: string) {
  await expect(tooltip).toBeVisible();
  if (process.env.TOOLTIP_SHOTS) await page.screenshot({ path: `${process.env.TOOLTIP_SHOTS}/${name}.png` });
  const box = (await tooltip.boundingBox())!;
  const size = page.viewportSize()!;
  expect.soft(box.x).toBeGreaterThanOrEqual(0);
  expect.soft(box.y).toBeGreaterThanOrEqual(0);
  expect.soft(box.x + box.width).toBeLessThanOrEqual(size.width);
  expect.soft(box.y + box.height).toBeLessThanOrEqual(size.height);
  expect.soft(pointer.x > box.x && pointer.x < box.x + box.width && pointer.y > box.y && pointer.y < box.y + box.height, "under the pointer").toBe(false);
  /* In the top layer, so that no ancestor cuts it. */
  expect.soft(await tooltip.evaluate((element) => element.matches(":popover-open")), "outside every clip").toBe(true);
}

/* At the top the lowest lane: the demo's header lies over the first one. */
for (const [where, block, hours, lane] of [["top", "start", 13, "van-455"], ["bottom", "end", 10, "van-402"]] as const) {
  test(`a long tooltip on a low plot at the ${where} of the window is whole`, async ({ page }) => {
    const { plot, tooltip } = await low(page, block);
    const pointer = { x: plot.x(hours, 45), y: plot.y(lane) };
    await page.mouse.move(pointer.x, pointer.y);
    await expect(tooltip).toBeVisible();
    await lengthen(tooltip, 8);
    pointer.x += 1;
    await page.mouse.move(pointer.x, pointer.y);
    await expectPlaced(page, tooltip, pointer, where);
  });
}

test("a bar at the window's left and right edge keeps its tooltip in the window", async ({ page }) => {
  await page.setViewportSize({ width: 420, height: 700 });
  const { plot, tooltip } = await low(page, "end");
  for (const [name, x, lane] of [["left", plot.x(6, 45), "truck-520"], ["right", plot.x(13, 45), "van-455"]] as const) {
    const pointer = { x, y: plot.y(lane) };
    await page.mouse.move(pointer.x, pointer.y);
    await expectPlaced(page, tooltip, pointer, name);
  }
});

test("a tooltip higher than the window keeps its first lines and cuts between two", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 320 });
  const { plot, tooltip } = await low(page, "end");
  const pointer = { x: plot.x(10, 45), y: plot.y("van-402") };
  await page.mouse.move(pointer.x, pointer.y);
  await expect(tooltip).toBeVisible();
  await lengthen(tooltip, 40);
  pointer.x += 1;
  await page.mouse.move(pointer.x, pointer.y);
  await expectPlaced(page, tooltip, pointer, "higher-than-window");
  const lines = await tooltip.evaluate((element) => {
    const edge = element.getBoundingClientRect().bottom;
    return [...element.children].map((line) => {
      const range = document.createRange();
      range.selectNodeContents(line);
      const { top, bottom } = range.getBoundingClientRect();
      return { top, bottom, edge };
    });
  });
  expect(lines[0]!.bottom).toBeLessThanOrEqual(lines[0]!.edge);
  expect(lines.filter((line) => line.top < line.edge - 0.5 && line.bottom > line.edge + 0.5), "lines cut through").toEqual([]);
});

test("the keys' tooltip stands in the window as the pointer's does", async ({ page }) => {
  const { element, tooltip } = await low(page, "end");
  await element.focus();
  await page.keyboard.press("ArrowRight");
  await expectPlaced(page, tooltip, { x: -1, y: -1 }, "keyboard");
});
