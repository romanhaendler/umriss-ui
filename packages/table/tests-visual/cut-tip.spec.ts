/* The tip of a cut value under a real pointer and real keys. The fixture is built in memory and served to
   the page: no demo shows a table with cut values in a modal, in a popover and in the window's corner. */

import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { build } from "vite";

test.skip(({ colorScheme }) => colorScheme === "dark", "Layout only once (light)");

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const ORIGIN = "http://fixture.test";
const files = new Map<string, string | Uint8Array>();

test.beforeAll(async () => {
  const built = await build({
    configFile: here("../vite.demo.config.ts"),
    root: here("fixtures"),
    publicDir: false,
    logLevel: "error",
    build: { write: false, rollupOptions: { input: here("fixtures/cut-tip.html") } },
  });
  for (const file of (built as { output: { fileName: string; code?: string; source?: string | Uint8Array }[] }).output) {
    files.set(`/${file.fileName}`, file.code ?? file.source!);
  }
});

test.beforeEach(async ({ page }) => {
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const type = path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : "text/html";
    const body = files.get(path);
    return body === undefined ? route.fulfill({ status: 404 }) : route.fulfill({ contentType: type, body: Buffer.from(body) });
  });
  await page.clock.install();
  await page.goto(`${ORIGIN}/cut-tip.html`);
});

const table = (page: Page, name: string) => page.getByRole("table", { name, exact: true });
const note = (page: Page, name: string, row: number) => table(page, name).getByRole("cell", { name: new RegExp(`^Row ${row}:`) });
const tipOf = (page: Page) => page.getByRole("tooltip");
const box = async (target: Locator) => (await target.boundingBox())!;

test("the tip stays while the pointer goes onto it and rests there", { tag: "@quick" }, async ({ page }) => {
  const cell = note(page, "In the corner", 1);
  await cell.hover();
  await expect(tipOf(page)).toBeVisible();
  const from = await box(cell);
  const to = await box(tipOf(page));
  const x = from.x + 20;
  await page.mouse.move(x, from.y + from.height / 2);
  await page.mouse.move(x, to.y + to.height / 2, { steps: 12 });
  await page.clock.runFor(600);
  await expect(tipOf(page)).toHaveText(/^Row 1:/);
  await page.mouse.move(5, 200);
  await expect(tipOf(page)).toHaveCount(0);
});

test("a click on the tip clears the way to the row under it", { tag: "@quick" }, async ({ page }) => {
  await note(page, "In the corner", 1).hover();
  await expect(tipOf(page)).toBeVisible();
  const tip = await box(tipOf(page));
  await page.mouse.click(tip.x + 20, tip.y + tip.height / 2);
  await expect(tipOf(page)).toHaveCount(0);
  await expect(table(page, "In the corner").locator('[aria-current="true"]')).toHaveCount(0);
});

for (const [place, button] of [
  ["In a modal", "Open the modal"],
  ["In a panel", "Open the panel"],
] as const) {
  test(`${place.toLowerCase()} the first Escape hides the tip, the next one closes what the table stands in`, { tag: "@quick" }, async ({ page }) => {
    await page.getByRole("button", { name: button }).click();
    await note(page, place, 2).hover();
    await expect(tipOf(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tipOf(page)).toHaveCount(0);
    /* Past the exit of a modal that would have closed. */
    await page.clock.runFor(400);
    await expect(table(page, place)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(table(page, place)).toHaveCount(0);
  });
}

test("in the window's corner the tip stands whole in the window and leaves its cell to the click", { tag: "@quick" }, async ({ page }) => {
  const window = page.viewportSize()!;
  for (const row of [1, 4]) {
    const cell = note(page, "In the corner", row);
    await cell.hover();
    await expect(tipOf(page)).toHaveText(new RegExp(`^Row ${row}:`));
    const tip = await box(tipOf(page));
    const own = await box(cell);
    expect(tip.x).toBeGreaterThanOrEqual(0);
    expect(tip.x + tip.width).toBeLessThanOrEqual(window.width);
    expect(tip.y + tip.height).toBeLessThanOrEqual(window.height);
    expect(tip.y >= own.y + own.height || tip.y + tip.height <= own.y).toBe(true);
    await cell.click();
    await expect(table(page, "In the corner").getByRole("row").nth(row)).toHaveAttribute("aria-current", "true");
    await page.mouse.move(5, 200);
    await expect(tipOf(page)).toHaveCount(0);
  }
});

test("Tab reaches a cut column name that nothing else makes a stop, and the tip shows it whole", { tag: "@quick" }, async ({ page, browserName }) => {
  await page.getByRole("button", { name: "Open the panel" }).focus();
  const head = table(page, "In the corner").getByRole("columnheader", { name: "Gross weight in kilograms" });
  /* Safari's Tab passes buttons over unless Alt is held. */
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  for (let i = 0; i < 4 && !(await head.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press(tab);
  await expect(head).toBeFocused();
  await expect(tipOf(page)).toHaveText("Gross weight in kilograms");
});

/* Without motion: the tip grows as it comes, and its place is measured. */
async function openWide(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${ORIGIN}/cut-tip.html?wide`);
  /* A cut column name is a tab stop once it is measured, in the fonts it keeps. */
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole("table", { name: "Plain", exact: true }).getByRole("columnheader", { name: "Gross weight in kilograms" })).toHaveAttribute("tabindex", "0");
}

/* The tip at its cell. The clock runs by itself: set forward, it would overtake the frame that tells of the scroll. */
async function standsAt(page: Page, cell: Locator, text: string | RegExp) {
  await expect(cell).toBeFocused();
  /* Asked again: a scroll that comes after the tip puts it off once more. */
  await expect(async () => {
    await expect(tipOf(page)).toHaveText(text, { timeout: 1000 });
    const own = await box(cell);
    const tip = (await tipOf(page).boundingBox({ timeout: 1000 }))!;
    expect(Math.abs(tip.x - own.x)).toBeLessThan(2);
    expect(tip.y >= own.y + own.height || tip.y + tip.height <= own.y).toBe(true);
  }).toPass({ timeout: 10_000 });
}
const areaOf = (page: Page, role: "table" | "grid", name: string) => page.getByRole(role, { name, exact: true }).locator("..");

test("Tab to a cut column name out of view: the tip stands once it is scrolled there, and a scroll by the reader hides it", { tag: "@quick" }, async ({ page, browserName }) => {
  await openWide(page);
  await page.getByRole("button", { name: "Before" }).focus();
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  const area = areaOf(page, "table", "Plain");
  await expect.poll(() => area.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await standsAt(page, table(page, "Plain").getByRole("columnheader", { name: "Gross weight in kilograms" }), "Gross weight in kilograms");
  await area.hover({ position: { x: 20, y: 60 } });
  await page.mouse.wheel(-60, 0);
  await expect(tipOf(page)).toHaveCount(0);
});

test("a cut cell walked to out of view has its tip at its new place", { tag: "@quick" }, async ({ page }) => {
  await openWide(page);
  const grid = page.getByRole("grid", { name: "Grid" });
  await grid.getByRole("rowheader", { name: "FP-1" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => areaOf(page, "grid", "Grid").evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await standsAt(page, grid.getByRole("gridcell", { name: /^Row 1:/ }), /^Row 1:/);
  for (let row = 2; row <= 4; row++) await page.keyboard.press("ArrowDown");
  await expect.poll(() => areaOf(page, "grid", "Grid").evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await standsAt(page, grid.getByRole("gridcell", { name: /^Row 4:/ }), /^Row 4:/);
});

test("under CSS zoom the tip stands at its cell", { tag: "@quick" }, async ({ page }) => {
  await page.evaluate(() => (document.body.style.zoom = "1.25"));
  const cell = note(page, "In the corner", 1);
  await cell.focus();
  await cell.hover();
  await expect(tipOf(page)).toBeVisible();
  await tipOf(page).evaluate((tip) => Promise.all(tip.getAnimations().map((each) => each.finished)));
  const [a, b] = [await box(cell), await box(tipOf(page))];
  const gap = b.y > a.y ? b.y - (a.y + a.height) : a.y - (b.y + b.height);
  expect(gap).toBeGreaterThanOrEqual(2);
  expect(gap).toBeLessThanOrEqual(8);
  /* Inside the window, at its cell's start or pushed in from the right. */
  expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width - 7);
  expect(Math.min(Math.abs(b.x - a.x), Math.abs(b.x + b.width - (page.viewportSize()!.width - 8 * 1)))).toBeLessThanOrEqual(3);
});
