/* Meter, ProgressBar and Sparkline: the drawing stays in its box and the
   empty track is there to see. Measured boxes. */

import { test, expect, type Locator } from "@playwright/test";
import { openExample } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Geometry does not change with the theme: once (light)");

const part = (of: Locator, name: string) => of.locator(`[class*="_${name}_"]`).first();
const box = async (target: Locator) => (await target.boundingBox())!;
const css = (target: Locator, property: string, pseudo?: string) =>
  target.evaluate((node, [property, pseudo]) => getComputedStyle(node, pseudo).getPropertyValue(property!), [property, pseudo] as const);

test("A filling line keeps to its box at every height", async ({ page }) => {
  await openExample(page, "stat", "history");
  const line = page.locator('[data-example="history"] [class*="_history_"]');
  for (const height of [8, 12, 32]) {
    await line.evaluate((node, height) => ((node as HTMLElement).style.height = `${height}px`), height);
    const outer = await box(line);
    const inner = await box(line.locator("svg"));
    expect(inner.y).toBeCloseTo(outer.y, 0);
    expect(inner.height).toBeCloseTo(outer.height, 0);
  }
});

test("The empty track has an inset hairline", async ({ page }) => {
  for (const [name, example] of [["meter", "a-share"], ["progressbar", "how-far"]] as const) {
    await openExample(page, name, example);
    const track = page.locator(`[data-example="${example}"] [class*="_track_"]`).first();
    expect(await css(track, "box-shadow"), name).toContain("inset");
  }
});

test("Meter and ProgressBar are siblings: one figure size, and a track as long at 100 % as at 99 %", async ({ page }) => {
  const sizes: string[] = [];
  for (const [name, example, label] of [["meter", "a-share", "meterLabel"], ["progressbar", "how-far", "label"]] as const) {
    await openExample(page, name, example);
    const stage = page.locator(`[data-example="${example}"]`);
    const figure = stage.locator(`[class*="_${label}_"]`).first();
    const track = stage.locator('[class*="_track_"]').first();
    /* The German figures, five characters at the most. */
    await figure.evaluate((node) => (node.textContent = "99 %"));
    const before = (await box(track)).width;
    await figure.evaluate((node) => (node.textContent = "100 %"));
    expect((await box(track)).width, name).toBeCloseTo(before, 1);
    sizes.push(await css(figure, "font-size"));
  }
  expect(sizes[0]).toBe(sizes[1]);
});

test("A sparkline sits on the middle of its cell, its end point as large as a filling line's", async ({ page }) => {
  await openExample(page, "sparkline", "in-a-table");
  const line = page.locator('[data-example="in-a-table"] td [class*="_sparkline_"]').first();
  expect(await css(line, "vertical-align")).toBe("middle");
  expect(await line.locator("circle").getAttribute("r")).toBe("2.5");
});
