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
const isCut = (name: Locator) => name.evaluate((el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight);

test("a whole name is no tab stop", async ({ page }) => {
  for (const name of await names(page).all()) {
    expect(await isCut(name)).toBe(false);
    await expect(name).not.toHaveAttribute("tabindex");
  }
});

test("a cut lane name and group name show their whole text by pointer and by key", async ({ page }) => {
  await page.addStyleTag({ content: "html { font-size: 250% }" });
  for (const [row, text] of [["lane", "Arjun Mehta"], ["groupHead", "Developers"]] as const) {
    const name = names(page).and(page.locator(`[data-row="${row}"] > *`)).first();
    await expect.poll(() => isCut(name)).toBe(true);
    await expect(name).toHaveAttribute("tabindex", "0");
    const tip = page.getByRole("tooltip").filter({ hasText: text });

    await name.hover();
    await expect(tip).toBeVisible();
    if (process.env.TOOLTIP_SHOTS) await page.screenshot({ path: `${process.env.TOOLTIP_SHOTS}/name-${row}.png` });
    await page.mouse.move(0, 0);
    await expect(tip).toBeHidden();

    /* By key: back one stop from the plot's side and forth again. */
    await name.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(name).toBeFocused();
    await expect(tip).toBeVisible();
    await page.keyboard.press("Escape");
  }
});
