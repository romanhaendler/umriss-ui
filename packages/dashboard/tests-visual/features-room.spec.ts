/* The dashboard in the places an application puts it: narrow, scaled, in a
   parent that asks for its width, in a centred host; and what it keeps in view. */

import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openExample, openScenario } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "behaviour tests once only (light)");

const LONG = "Instandhaltungskoordinationsbeauftragtenverzeichnis";
const example = (page: Page, id = "dispatcher") => page.locator(`[data-example="${id}"]`);
const root = (page: Page, id = "dispatcher") => example(page, id).locator("[class*=_root_]");

async function editing(page: Page, id = "dispatcher") {
  await openExample(page, "dashboard", id);
  await example(page, id).getByRole("button", { name: "Edit" }).click();
}

/** Takes a widget's head and moves the pointer by (dx, dy), still held. */
async function hold(page: Page, widget: string, dx: number, dy: number) {
  const head = example(page).locator(`[data-widget="${widget}"] > :first-child`);
  await head.scrollIntoViewIfNeeded();
  const before = (await example(page).locator(`[data-widget="${widget}"]`).boundingBox())!;
  const box = (await head.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 20 + dx, box.y + 10 + dy, { steps: 6 });
  const after = (await example(page).locator(`[data-widget="${widget}"]`).boundingBox())!;
  return { x: after.x - before.x, y: after.y - before.y };
}

test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test("the dragged widget stays under the finger", async ({ page }) => {
    await editing(page);
    const moved = await hold(page, "f1", 0, 30);
    expect(Math.abs(moved.y - 30)).toBeLessThan(3);
    await page.mouse.up();
  });

  test("a long heading stays in its row and leaves the bar free", async ({ page }) => {
    await openExample(page, "dashboard", "dispatcher");
    const heading = example(page).getByRole("heading", { name: "Overview" });
    await heading.evaluate((el, word) => void (el.textContent = `${word} and the ${word} of the whole northern district`), LONG);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(wide).toBeLessThanOrEqual(0);
    await example(page).getByRole("button", { name: "Edit" }).click({ timeout: 3000 });
  });
});

test("a widget moved by key is brought into view", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 420 });
  await editing(page);
  const head = example(page).locator('[data-widget="f1"] > :first-child');
  await head.focus();
  await head.press("End");
  await expect(head).toBeInViewport();
});

test("a long label in the catalogue leaves every entry whole", async ({ page }) => {
  await editing(page);
  await example(page).getByRole("button", { name: "Add widget" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("li strong").first().evaluate((el, word) => void (el.textContent = word), LONG);
  expect(await dialog.evaluate((el) => [...el.querySelectorAll("*")].flatMap((one) => (one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).overflowX === "auto" ? [`${one.className} ${one.scrollWidth}/${one.clientWidth}`] : [])))).toEqual([]);
  /* Polled: the drawer slides in. */
  await expect
    .poll(() => dialog.evaluate((el) => Math.max(...[...el.querySelectorAll("li button")].map((add) => add.getBoundingClientRect().right - el.getBoundingClientRect().right))))
    .toBeLessThanOrEqual(0);
});

test("a cut title is named by a tooltip and its head keeps its height", async ({ page }) => {
  await openExample(page, "dashboard", "dispatcher");
  const card = example(page).locator('[data-widget="f1"]');
  const title = card.getByRole("heading");
  const long = `Orders of the whole northern district, ${LONG}`;
  await title.evaluate((el, text) => void (el.textContent = text), long);
  const before = (await title.boundingBox())!;
  await title.hover();
  await expect(page.getByRole("tooltip")).toBeVisible();
  expect((await title.boundingBox())!.height).toBe(before.height);
});

test("the empty sentence stands clear of the frame, and the frame ends with the widgets", async ({ page }) => {
  await editing(page, "empty");
  const frame = (await root(page, "empty").boundingBox())!;
  const text = (await example(page, "empty").getByText(/This dashboard is empty/).evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect().x;
  }));
  expect(text - frame.x).toBeGreaterThanOrEqual(8);

  await page.setViewportSize({ width: 2400, height: 900 });
  await page.addStyleTag({ content: `[class*=exampleStage] { width: 2100px !important; max-width: none !important; }` });
  expect((await root(page, "empty").boundingBox())!.width).toBeLessThanOrEqual(1562);
});

test("size and lock are read apart", async ({ page }) => {
  await editing(page, "a-widget-every-reader-keeps");
  const locked = example(page, "a-widget-every-reader-keeps").locator('[data-widget="safety"] [class*=_size_]').last();
  expect(await locked.evaluate((el) => getComputedStyle(el, "::before").content)).toContain("·");
});

test("on a scaled wall display the dragged widget stays under the pointer", async ({ page }) => {
  await editing(page);
  await root(page).evaluate((el) => Object.assign((el.parentElement as HTMLElement).style, { transform: "scale(0.8)", transformOrigin: "0 0" }));
  const moved = await hold(page, "f1", 150, 60);
  expect(Math.abs(moved.x - 150)).toBeLessThan(4);
  expect(Math.abs(moved.y - 60)).toBeLessThan(4);
  await page.mouse.up();
});

test("the scenario's scrolling box leaves the outer cards their edge", async ({ page }) => {
  await openScenario(page, "a-dispatchers-day");
  const card = page.locator('[data-callout="4"] [data-widget="f1"]');
  const gap = await card.evaluate((el) => el.getBoundingClientRect().x - el.closest('[data-callout="4"]')!.getBoundingClientRect().x);
  expect(gap).toBeGreaterThanOrEqual(1);
});

test("in a parent that asks for its width the dashboard has one", async ({ page }) => {
  await openExample(page, "dashboard", "dispatcher");
  await root(page).evaluate((el) => {
    const wrap = document.createElement("div");
    wrap.style.display = "inline-block";
    el.before(wrap);
    wrap.append(el);
  });
  expect((await root(page).boundingBox())!.width).toBeGreaterThan(250);
});

test("a centred host leaves the titles where they are", async ({ page }) => {
  await openExample(page, "dashboard", "dispatcher");
  const at = () =>
    example(page).locator('[data-widget="o1"]').getByRole("heading").evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().x;
    });
  const before = await at();
  await root(page).evaluate((el) => void ((el.parentElement as HTMLElement).style.textAlign = "center"));
  expect(await at()).toBe(before);
});
