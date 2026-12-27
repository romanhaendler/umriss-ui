/* Stat: the history takes its height, tiles in a row stand alike and the
   edge is a card's. Measured boxes. */

import { test, expect, type Locator } from "@playwright/test";
import { openExample } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Geometry does not change with the theme: once (light)");

const part = (of: Locator, name: string) => of.locator(`[class*="_${name}_"]`).first();
const box = async (target: Locator) => (await target.boundingBox())!;
const css = (target: Locator, property: string, pseudo?: string) =>
  target.evaluate((node, [property, pseudo]) => getComputedStyle(node, pseudo).getPropertyValue(property!), [property, pseudo] as const);

test("A tile's history takes its stylesheet height, and the figures' height beside them", { tag: "@quick" }, async ({ page }) => {
  await openExample(page, "stat", "history");
  const tile = page.locator('[data-example="history"] [role="group"]');
  await tile.evaluate((node) => (node.style.width = "240px"));
  expect((await box(part(tile, "history"))).height).toBe(32);
  await tile.evaluate((node) => {
    node.parentElement!.style.maxWidth = "none";
    node.style.width = "480px";
  });
  const figures = await box(part(tile, "figures"));
  expect((await box(part(tile, "history"))).height).toBeCloseTo(figures.height, 0);
  /* A long figure is cut before the history is squeezed out. */
  await part(tile, "value").evaluate((node) => (node.textContent = "123,456,789,012,345,678"));
  expect((await box(part(tile, "history"))).width).toBeGreaterThanOrEqual(96);
});

test("Histories in one row of tiles stand on one line", async ({ page }) => {
  await openExample(page, "stat", "a-service-overview");
  const tiles = page.locator('[data-example="a-service-overview"] [role="group"]');
  await part(tiles.nth(0), "label").evaluate((node) => (node.textContent = "A label that is long enough to take a second line in its tile"));
  const foot = async (index: number) => {
    const line = await box(part(tiles.nth(index), "history"));
    return line.y + line.height;
  };
  expect((await box(tiles.nth(0))).y).toBeCloseTo((await box(tiles.nth(1))).y, 0);
  expect(await foot(0)).toBeCloseTo(await foot(1), 0);
});

test("A tile's edge is drawn outside like a card's, and none in a widget", async ({ page }) => {
  await openExample(page, "stat", "against-limits");
  const tile = page.locator('[data-example="against-limits"] [role="group"]').first();
  for (const verdict of ["ok", "warning", "alarm"]) {
    await tile.evaluate((node, verdict) => node.setAttribute("data-verdict", verdict), verdict);
    expect(await css(tile, "border-top-width")).toBe("0px");
    expect(await css(tile, "box-shadow")).toMatch(/0px 0px 0px 1px/);
  }
  await tile.evaluate((node) => node.parentElement!.setAttribute("data-widget-body", ""));
  expect(await css(tile, "box-shadow")).toBe("none");
});

test("A middle dot parts the freshness word from its age", async ({ page }) => {
  await openExample(page, "stat", "freshness");
  const word = page.locator('[data-example="freshness"] [class*="_word_"]').first();
  expect(await css(word, "content", "::after")).toBe('"·"');
});

test("A tile and a meter keep their case and weight under an ancestor's", async ({ page }) => {
  const under = (target: Locator) =>
    target.evaluate((node) => Object.assign(node.parentElement!.style, { textTransform: "uppercase", fontWeight: "700" }));
  await openExample(page, "stat", "say-how-far-the-source-vouches");
  const stage = page.locator('[data-example="say-how-far-the-source-vouches"]');
  await under(stage);
  const tile = stage.locator('[role="group"]').first();
  for (const name of ["value", "unit"]) expect(await css(part(tile, name), "text-transform"), name).toBe("none");
  expect(await css(part(stage, "quality"), "font-weight")).not.toBe("700");
  await openExample(page, "stat", "freshness");
  const fresh = page.locator('[data-example="freshness"]');
  await under(fresh);
  for (const name of ["verdict", "asOf", "age"]) expect(await css(part(fresh, name), "font-weight"), name).not.toBe("700");
  await openExample(page, "meter", "a-share");
  const meter = page.locator('[data-example="a-share"]');
  await under(meter);
  const figure = part(meter, "meterLabel");
  expect(await css(figure, "text-transform")).toBe("none");
  expect(await css(figure, "font-weight")).toBe("400");
});
