/* The tooltip of a low plot stands wholly in the window: it is not cut at the
   plot's edge, and it never lies under the pointer. Light only. */

import { test, expect, type Page } from "@playwright/test";
import { openExample, settle } from "./navigation";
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

async function expectPlaced(page: Page, tooltip: ReturnType<Page["locator"]>, pointer: { x: number; y: number }) {
  await expect(tooltip).toBeVisible();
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
    await expectPlaced(page, tooltip, pointer);
  });
}

for (const [content, id] of [["built-in", "default-tooltip"], ["application's own", "own-tooltip"]] as const) {
  test(`a long line and a long word wrap inside the ${content} tooltip`, async ({ page }) => {
    await openExample(page, "tooltip", id);
    const example = page.locator(`[data-example="${id}"]`);
    await example.locator("[data-schedule-plot]").scrollIntoViewIfNeeded();
    const plot = await plotOf(page, example, DAY_OF_PLAN);
    await page.mouse.move(plot.x(13), plot.y("van-455"));
    const tooltip = example.locator("[data-schedule-tooltip]");
    await expect(tooltip).toBeVisible();
    for (const text of ["Replace the bearing and align the shaft of conveyor 12", "conveyor_12_".repeat(8)]) {
      const { line, box, lines } = await tooltip.evaluate((element, text) => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const node = walker.nextNode()!;
        node.nodeValue = text;
        const range = document.createRange();
        range.selectNodeContents(node);
        const { left, right } = element.getBoundingClientRect();
        const line = range.getBoundingClientRect();
        return { line: { left: line.left, right: line.right }, box: { left, right }, lines: range.getClientRects().length };
      }, text);
      expect(lines, text).toBeGreaterThan(1);
      expect(line.left, text).toBeGreaterThanOrEqual(box.left);
      expect(line.right, text).toBeLessThanOrEqual(box.right);
    }
  });
}

test("a bar at the window's left and right edge keeps its tooltip in the window", async ({ page }) => {
  await page.setViewportSize({ width: 420, height: 700 });
  const { plot, tooltip } = await low(page, "end");
  for (const [x, lane] of [[plot.x(6, 45), "truck-520"], [plot.x(13, 45), "van-455"]] as const) {
    const pointer = { x, y: plot.y(lane) };
    await page.mouse.move(pointer.x, pointer.y);
    await expectPlaced(page, tooltip, pointer);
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
  await expectPlaced(page, tooltip, pointer);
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
  await expectPlaced(page, tooltip, { x: -1, y: -1 });
});

test("a context menu opened on a bar has no tooltip over it", async ({ page }) => {
  await openExample(page, "interactions", "open-a-context-menu");
  const example = page.locator('[data-example="open-a-context-menu"]');
  const element = example.locator("[data-schedule-plot]");
  await element.scrollIntoViewIfNeeded();
  const box = (await element.boundingBox())!;
  const tooltip = example.locator("[data-schedule-tooltip]");
  await page.mouse.move(box.x + box.width / 10, box.y + 22);
  await expect(tooltip).toBeVisible();
  await page.mouse.click(box.x + box.width / 10, box.y + 22, { button: "right" });
  await expect(page.getByRole("menuitem").first()).toBeVisible();
  await expect(tooltip).toHaveCount(0);
});

test("the keys' tooltip goes while its bar is scrolled out of the window or of a panel, and comes back with it", async ({ page }) => {
  const { element, tooltip } = await low(page, "end");
  await element.focus();
  await page.keyboard.press("ArrowRight");
  await expect(tooltip).toBeVisible();
  const place = await tooltip.boundingBox();

  await page.evaluate(() => scrollBy({ top: 1000, behavior: "instant" }));
  await expect(tooltip).toBeHidden();
  await page.evaluate(() => scrollBy({ top: -1000, behavior: "instant" }));
  await expect(tooltip).toBeVisible();
  expect(await tooltip.boundingBox()).toEqual(place);

  const panel = await element.evaluateHandle((plot) => {
    const panel = plot.closest("[role='figure']")!.parentElement!;
    panel.style.cssText = "height: 180px; overflow: auto";
    panel.appendChild(document.createElement("div")).style.height = "900px";
    return panel;
  });
  await panel.evaluate((element) => (element.scrollTop = 300));
  await expect(tooltip).toBeHidden();
  await panel.evaluate((element) => (element.scrollTop = 0));
  await expect(tooltip).toBeVisible();
});

for (const style of ["zoom: 1.5", "transform: scale(0.7)"]) {
  test(`under ${style} the tooltip stands at its bar, for the pointer and for the keys`, async ({ page }) => {
    await openExample(page, "tooltip", "default-tooltip");
    const example = page.locator('[data-example="default-tooltip"]');
    const element = example.locator("[data-schedule-plot]");
    await element.evaluate((plot, style) => {
      plot.closest<HTMLElement>("[role='figure']")!.parentElement!.style.cssText = style;
      plot.scrollIntoView({ block: "center", behavior: "instant" });
    }, style);
    await settle(page);
    const plot = await plotOf(page, example, DAY_OF_PLAN);
    const tooltip = example.locator("[data-schedule-tooltip]");

    /* Below its bar, which lies in its lane, and just right of the point. */
    const expectAt = async (x: number, lane: string) => {
      await expect(tooltip).toBeVisible();
      const tip = (await tooltip.boundingBox())!;
      const row = plot.row(lane);
      expect(Math.abs(tip.x - (x + 12))).toBeLessThan(2);
      expect(tip.y).toBeGreaterThan(plot.y(lane));
      expect(tip.y).toBeLessThan(plot.box.y + row.top + row.height + 12);
    };
    await page.mouse.move(plot.x(13), plot.y("van-455"));
    await expect(tooltip).toContainText("12:00–14:00");
    await expectAt(plot.x(13), "van-455");
    await page.mouse.move(0, 0);
    await expect(tooltip).toHaveCount(0);

    await element.focus();
    await page.keyboard.press("ArrowRight");
    /* Its bar with the lead-in runs from 09:45 to 11:30. */
    await expect(tooltip).toContainText("10:00–11:30");
    await expectAt(plot.x(10, 37.5), "van-402");
  });
}

test("the tooltip keeps its own type under an application's", async ({ page }) => {
  const { plot, tooltip } = await low(page, "end");
  await page.mouse.move(plot.x(10, 45), plot.y("van-402"));
  await expect(tooltip).toBeVisible();
  await page.addStyleTag({ content: "[data-example] { text-transform: uppercase; letter-spacing: 3px; text-align: center; }" });
  await expect(tooltip).toHaveCSS("text-transform", "none");
  await expect(tooltip).toHaveCSS("letter-spacing", "normal");
  await expect(tooltip).toHaveCSS("text-align", "start");
});
