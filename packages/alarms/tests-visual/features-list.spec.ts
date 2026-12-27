/* Layout, paper and focus of the list and the banner: boxes and the real
   focus, which jsdom has neither of. */

import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { openExample } from "./navigation";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-03-17T10:30:00"));
});

const stage = async (page: Page, pageId: string, exampleId: string): Promise<Locator> => {
  await openExample(page, pageId, exampleId);
  const example = page.locator(`[data-example="${exampleId}"]`);
  await example.locator("table tbody tr, section").first().waitFor({ state: "visible" });
  return example;
};

const box = async (locator: Locator) => (await locator.boundingBox())!;

test("@quick A long alarm name ends in an ellipsis, keeps its badges and stands whole in a tip", async ({ page }) => {
  const example = await stage(page, "trips-and-floods", "a-trip-of-forty-alarms");
  const alarm = example.locator("tbody th span:has(> span + span)").first();
  const name = alarm.locator("> span").first();
  await name.evaluate((node) => (node.textContent = "Coolant level low on the main spindle of the horizontal machining centre"));
  expect(await name.evaluate((node) => getComputedStyle(node).textOverflow)).toBe("ellipsis");
  expect(await name.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
  const cell = await box(alarm.locator("xpath=ancestor::th"));
  const badge = await box(alarm.locator("> span").last());
  expect(badge.x + badge.width).toBeLessThanOrEqual(cell.x + cell.width);
  await name.hover();
  await expect(page.getByRole("tooltip")).toBeVisible();
});

/* The baseline of a text: a box of no height set into its line stands on it. */
const baselines = (row: Locator) =>
  row.evaluate((tr) =>
    Array.from(tr.querySelectorAll<HTMLElement>(":scope > td, :scope > th"), (cell) => {
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        const parent = text.parentElement!;
        if (!text.textContent!.trim() || parent.closest('[role="img"]') || parent.getBoundingClientRect().width < 2) continue;
        /* In a span of its own: in a flex box a bare probe would be an item. */
        const wrap = document.createElement("span");
        const probe = document.createElement("span");
        probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
        parent.insertBefore(wrap, text);
        wrap.append(probe, text);
        const y = probe.getBoundingClientRect().bottom - tr.getBoundingClientRect().top;
        wrap.replaceWith(text);
        return Math.round(y * 2) / 2;
      }
      return null;
    }).filter((y): y is number => y !== null),
  );

test("@quick The texts of a row stand on one line", async ({ page }) => {
  const example = await stage(page, "alarmlist", "show-the-alerts");
  const rows = example.locator("tbody tr[data-alarm-id]");
  for (let i = 0; i < (await rows.count()); i++) {
    const at = await baselines(rows.nth(i));
    expect(Math.max(...at) - Math.min(...at), `row ${i}: ${at.join(" ")}`).toBeLessThanOrEqual(0.5);
  }
});

test("@quick A badge does not lift the name beside it off the row's line", async ({ page }) => {
  const example = await stage(page, "trips-and-floods", "a-trip-of-forty-alarms");
  const at = await baselines(example.locator("tbody tr[data-alarm-id]").first());
  expect(Math.max(...at) - Math.min(...at), at.join(" ")).toBeLessThanOrEqual(0.5);
});

test("@quick On paper a long name is whole", async ({ page }) => {
  const example = await stage(page, "alarmlist", "show-the-alerts");
  const name = example.locator("tbody th span span").first();
  await name.evaluate((node) => (node.textContent = "Coolant level low on the main spindle of the horizontal machining centre, hall two, line four"));
  await page.emulateMedia({ media: "print" });
  const text = await box(name);
  const cell = await box(name.locator("xpath=ancestor::th/*[1]"));
  expect(text.height).toBeGreaterThan(30);
  expect(text.y + text.height).toBeLessThanOrEqual(cell.y + cell.height + 1);
  expect(text.x + text.width).toBeLessThanOrEqual(cell.x + cell.width + 1);
});

test("@quick In a narrow list the actions wrap as one group, at the end", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const example = await stage(page, "alarmlist", "offer-snoozing-to-the-operator");
  const shelve = await box(example.getByRole("button", { name: "Shelve", exact: true }));
  const unshelve = await box(example.getByRole("button", { name: "Unshelve", exact: true }));
  expect(shelve.y).toBe(unshelve.y);
  const bar = await box(example.getByRole("button", { name: "Shelve", exact: true }).locator("xpath=../.."));
  expect(shelve.x + shelve.width).toBeCloseTo(bar.x + bar.width, 0);
});

test("@quick The banner's actions stand together at the end of their line", async ({ page }) => {
  const example = await stage(page, "alarmbanner", "banner-over-the-list");
  for (const width of [1100, 375]) {
    await page.setViewportSize({ width, height: 800 });
    const banner = example.locator("section").first();
    const all = await box(banner);
    const acknowledge = await box(banner.getByRole("button", { name: "Acknowledge" }));
    const open = await box(banner.getByRole("button", { name: "Open list" }));
    expect(acknowledge.y).toBe(open.y);
    expect(all.x + all.width - (open.x + open.width)).toBeLessThan(16);
  }
});

test("@quick On the as-of day the list shows the time alone and fits 952 px", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const example = await stage(page, "alarmlist", "acknowledge-alerts");
  const table = example.locator("table").first();
  await expect(table).not.toContainText(/2026/);
  await table.evaluate((node) => {
    const list = node.parentElement!.parentElement!.parentElement!.parentElement!;
    list.style.width = "952px";
  });
  expect(await table.evaluate((node) => node.parentElement!.scrollWidth - node.parentElement!.clientWidth)).toBeLessThanOrEqual(0);
});

test("@quick A centring parent does not move the list's or the banner's texts", async ({ page }) => {
  const example = await stage(page, "alarmbanner", "banner-over-the-list");
  await page.addStyleTag({ content: "[data-example] { text-align: center }" });
  for (const root of [example.locator("section").first(), example.locator("table").first().locator("xpath=ancestor::div[.//section or contains(@class,'_list_')][1]")]) {
    expect(await root.evaluate((node) => getComputedStyle(node).textAlign)).toBe("start");
  }
});

test("@quick On paper the marks keep their shape, the name stands whole and nothing is left to press", async ({ page }) => {
  const example = await stage(page, "alarmbanner", "banner-over-the-list");
  await page.emulateMedia({ media: "print" });
  const shape = example.locator('[role="img"][data-priority] > span').first();
  expect(await shape.evaluate((node) => getComputedStyle(node).getPropertyValue("print-color-adjust") || getComputedStyle(node).getPropertyValue("-webkit-print-color-adjust"))).toBe("exact");
  expect(await shape.evaluate((node) => getComputedStyle(node).animationName)).toBe("none");
  await expect(example.getByRole("button", { name: "Open list" })).toBeHidden();
  await expect(example.getByRole("button", { name: "Acknowledge", exact: true }).first()).toBeHidden();
  expect(await example.locator("tbody th span span").first().evaluate((node) => getComputedStyle(node).whiteSpace)).toBe("normal");
});

test("@quick Shelving through the menu leaves the focus in the bar", async ({ page }) => {
  const example = await stage(page, "alarmlist", "offer-snoozing-to-the-operator");
  await example.locator("tbody input[type=checkbox]").first().press("Space");
  const shelve = example.getByRole("button", { name: /Shelve 1 alarm/ });
  await shelve.focus();
  await shelve.press("Enter");
  await page.getByRole("menuitem").first().press("Enter");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.activeElement!.closest("[data-example]") !== null)).toBe(true);
});

test("@quick Acknowledging everything there is leaves the focus in the list", async ({ page }) => {
  const example = await stage(page, "alarmlist", "acknowledge-alerts");
  await example.locator("thead input[type=checkbox]").press("Space");
  const acknowledge = example.getByRole("button", { name: /^Acknowledge \d+ alarms$/ });
  await acknowledge.focus();
  await acknowledge.press("Enter");
  await expect(example.getByRole("button", { name: "Acknowledge", exact: true })).toBeDisabled();
  await expect.poll(() => page.evaluate(() => document.activeElement!.closest("[data-example] table") !== null)).toBe(true);
});

const isCut = (name: Locator) => name.evaluate((node) => node.scrollWidth > node.clientWidth);
const height = async (row: Locator) => (await box(row)).height;

test("@quick A name beside its badges stands whole on a phone, in a row as high as the others", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const example = await stage(page, "trips-and-floods", "a-trip-of-forty-alarms");
  const rows = example.locator("tbody tr[data-alarm-id]");
  const name = rows.first().locator("th > * > span > span").first();
  await expect(name).toHaveText("Boiler feed pump tripped");
  expect(await isCut(name)).toBe(false);
  expect(await height(rows.first())).toBe(await height(rows.nth(1)));
});

test("@quick A long name takes the room a wide table has to spare", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  const example = await stage(page, "trips-and-floods", "a-trip-of-forty-alarms");
  const name = example.locator("tbody tr[data-alarm-id]").nth(1).locator("th > * > span > span").first();
  await name.evaluate((node) => (node.textContent = "Coolant level low on the main spindle of the machining centre"));
  expect((await box(name)).width).toBeGreaterThan(320);
  expect(await isCut(name)).toBe(false);
});

test("@quick The shelve panel stays at its button when the buttons beside it change their words", async ({ page }) => {
  const example = await stage(page, "alarmlist", "ask-for-a-reason-when-snoozing");
  const boxes = example.locator("tbody").getByRole("checkbox");
  await boxes.nth(1).click();
  const button = example.locator('button[aria-haspopup="dialog"]');
  await button.click();
  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();
  const right = async (locator: Locator) => (await box(locator)).x + (await box(locator)).width;
  const start = await right(button);
  /* The keyboard's tick, which is no press outside the panel; then what a longer
     "Acknowledge 2 alarms" beside it does - this example has no such button. */
  await boxes.nth(0).evaluate((node: HTMLElement) => node.click());
  await button.evaluate((node) => node.parentElement!.append("Acknowledge 2 alarms"));
  expect(start - (await right(button))).toBeGreaterThan(50);
  await expect(async () => expect(Math.abs((await right(panel)) - (await right(button)))).toBeLessThanOrEqual(1)).toPass({ timeout: 3000 });
});
