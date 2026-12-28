/* A lane's or group's name that the header column cuts shows its whole text, by
   pointer and by key; one that is whole is no tab stop. Light only. */

import { test, expect, type Locator, type Page } from "@playwright/test";
import { openExample } from "./navigation";

test.beforeEach(async ({ page }) => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
  await page.setViewportSize({ width: 390, height: 800 });
  await openExample(page, "lane-groups", "a-group");
});

const names = (page: Page) => page.locator('[data-example="a-group"] [data-schedule-overlay="header label"]');
const inColumn = (name: Locator) =>
  name.evaluate((el) => {
    const [row, column] = [el.parentElement!, el.closest("[data-schedule-headers]")!].map((box) => box.getBoundingClientRect());
    return row!.top >= column!.top - 1 && row!.top < column!.bottom - 10;
  });
const isCut = (name: Locator) => name.evaluate((el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight);

test("a whole name is no tab stop", async ({ page }) => {
  await expect(names(page)).toHaveCount(5);
  for (const name of await names(page).all()) {
    expect(await isCut(name)).toBe(false);
    await expect(name).not.toHaveAttribute("tabindex");
  }
});

test("a cut lane name and group name show their whole text by pointer and by key", async ({ page }) => {
  await page.addStyleTag({ content: "html { font-size: 250% }" });
  /* The group's head first: showing the lane below it pans the head out of the column. */
  for (const [row, text] of [["groupHead", "Developers"], ["lane", "Arjun Mehta"]] as const) {
    const name = names(page).and(page.locator(`[data-row="${row}"] > *`)).first();
    await expect.poll(() => isCut(name)).toBe(true);
    await expect(name).toHaveAttribute("data-cut");
    const tip = page.getByRole("tooltip").filter({ hasText: text });

    await name.hover();
    await expect(tip).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(tip).toBeHidden();

    /* By key: back one stop and forth again, which makes it the names' stop. */
    await name.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(name).toBeFocused();
    await expect(tip).toBeVisible();
    await page.keyboard.press("Escape");
  }
});

test("the cut names are one tab stop, and the arrows walk them", async ({ page }) => {
  await page.addStyleTag({ content: "html { font-size: 250% }" });
  const cut = page.locator('[data-example="a-group"] [data-cut]');
  await expect.poll(() => cut.count()).toBeGreaterThanOrEqual(3);
  const stops = page.locator('[data-example="a-group"] [data-cut][tabindex="0"]');
  await expect(stops).toHaveCount(1);
  const texts = await cut.allTextContents();

  await cut.first().focus();
  const scrolled = await page.evaluate(() => scrollY);
  for (const [key, at] of [["ArrowDown", 1], ["ArrowDown", 2], ["ArrowUp", 1], ["End", texts.length - 1], ["Home", 0], ["ArrowDown", 1]] as const) {
    await page.keyboard.press(key);
    await expect(cut.nth(at)).toBeFocused();
    /* In sight: the column clips a name whose row is panned out of it. */
    await expect.poll(() => inColumn(cut.nth(at))).toBe(true);
    await expect(page.getByRole("tooltip").filter({ hasText: texts[at]! })).toBeVisible();
    await expect(stops).toHaveCount(1);
  }
  /* The page stays where it is, but for showing the focused name. */
  expect(Math.abs((await page.evaluate(() => scrollY)) - scrolled)).toBeLessThan(200);

  /* The column and the plot stay in step: the column itself is never left scrolled. */
  expect(await page.locator('[data-example="a-group"] [data-schedule-headers]').evaluate((el) => el.scrollTop)).toBe(0);

  /* One Tab leaves the names - past fold buttons only - and Shift+Tab is back at the one last focused. */
  await page.keyboard.press("Tab");
  await expect(page.locator('[data-example="a-group"] [data-cut]:focus')).toHaveCount(0);
  await page.keyboard.press("Shift+Tab");
  await expect(cut.nth(1)).toBeFocused();

  /* A focused name that becomes whole hands the stop to another one, keeps the
     focus until it leaves, and is then no stop. */
  const name = await cut.nth(1).elementHandle();
  await name!.evaluate((el) => ((el as HTMLElement).parentElement!.style.fontSize = "4px"));
  await expect.poll(() => cut.count()).toBe(texts.length - 1);
  await expect(stops).toHaveCount(1);
  expect(await name!.evaluate((el) => el === document.activeElement)).toBe(true);
  await page.keyboard.press("Tab");
  expect(await name!.evaluate((el) => el === document.activeElement)).toBe(false);
  expect(await name!.getAttribute("tabindex")).toBeNull();
});
