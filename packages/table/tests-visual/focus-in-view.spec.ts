import { test, expect } from "@playwright/test";
import { openExample } from "./navigation";

/* Focus not obscured: what Tab reaches in a scrolling table is brought clear of the sticky head and footer. */
test("Tab through a table with a sticky footer never stops behind it @quick", async ({ page, browserName }) => {
  test.skip(browserName === "webkit" && process.platform === "darwin", "on a Mac, WebKit's Tab passes checkboxes and buttons by");
  await openExample(page, "grouping", "the-dispatch-report");
  const example = page.locator('[data-example="the-dispatch-report"]');
  await example.getByRole("checkbox", { name: "Select all" }).focus();
  const hidden: string[] = [];
  let reached = 0;
  for (let n = 0; n < 40; n++) {
    await page.keyboard.press("Tab");
    const covered = await page.evaluate(() => {
      const e = document.activeElement!;
      const foot = e.closest("table")?.tFoot?.rows[0]?.cells[0];
      if (!foot || !e.closest("tbody")) return null;
      const box = e.getBoundingClientRect();
      return box.bottom > foot.getBoundingClientRect().top + 1 ? (e.getAttribute("aria-label") ?? e.tagName) : "";
    });
    if (covered !== null) reached++;
    if (covered) hidden.push(covered);
  }
  expect(reached).toBeGreaterThan(0);
  expect(hidden).toEqual([]);
});

test("Shift+Tab back up the table never stops behind its sticky head @quick", async ({ page, browserName }) => {
  test.skip(browserName === "webkit" && process.platform === "darwin", "on a Mac, WebKit's Tab passes checkboxes and buttons by");
  await openExample(page, "grouping", "the-dispatch-report");
  const example = page.locator('[data-example="the-dispatch-report"]');
  await example.locator("tbody input[type=checkbox]").last().focus();
  const hidden: string[] = [];
  let reached = 0;
  for (let n = 0; n < 40; n++) {
    await page.keyboard.press("Shift+Tab");
    const covered = await page.evaluate(() => {
      const e = document.activeElement!;
      const head = e.closest("table")?.tHead;
      if (!head || !e.closest("tbody")) return null;
      const bottom = Math.max(...Array.from(head.rows[head.rows.length - 1]!.cells, (c) => c.getBoundingClientRect().bottom));
      return e.getBoundingClientRect().top < bottom - 1 ? (e.getAttribute("aria-label") ?? e.tagName) : "";
    });
    if (covered !== null) reached++;
    if (covered) hidden.push(covered);
  }
  expect(reached).toBeGreaterThan(0);
  expect(hidden).toEqual([]);
});

/* The same without WebKit's chance: a focus no browser scrolls for, and a press on a control half behind the footer. */
test("a control behind the sticky footer is scrolled to on focus by key, and stays put under a press @quick", async ({ page }) => {
  await openExample(page, "grouping", "the-dispatch-report");
  const example = page.locator('[data-example="the-dispatch-report"]');
  await example.getByRole("checkbox", { name: "Select all" }).focus();
  await page.keyboard.press("Tab");
  /* Puts a row's checkbox across the footer's top edge and says how far the area then is scrolled. */
  const halfBehind = () =>
    example.locator("table").evaluate((table: HTMLTableElement) => {
      const area = table.parentElement!;
      const box = table.tBodies[0]!.querySelectorAll<HTMLInputElement>("input[type=checkbox]");
      const target = box[box.length - 1]!;
      area.scrollTop = 0;
      const foot = table.tFoot!.rows[0]!.cells[0]!.getBoundingClientRect().top;
      const at = target.getBoundingClientRect();
      area.scrollTop = at.top + at.height / 2 - foot;
      target.setAttribute("data-target", "");
      return area.scrollTop;
    });
  const scrolled = () => example.locator("table").evaluate((table) => table.parentElement!.scrollTop);
  const target = example.locator("[data-target]");

  /* The focus of a press follows its `mousedown` in the same task. */
  const before = await halfBehind();
  await target.evaluate((e: HTMLElement) => {
    e.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    e.focus({ preventScroll: true });
  });
  await expect(target).toBeFocused();
  expect(await scrolled()).toBe(before);

  /* Nor for a focus the application places without a scroll, though it shows as one by key. */
  await target.evaluate((e: HTMLElement) => {
    e.blur();
    e.focus({ preventScroll: true });
  });
  expect(await scrolled()).toBe(before);

  /* That of Tab follows its `keydown` in the same task. */
  await target.evaluate((e: HTMLElement) => {
    e.blur();
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    e.focus({ preventScroll: true });
  });
  await expect.poll(scrolled).toBeGreaterThan(before);

  await target.evaluate((e: HTMLElement) => e.blur());
  const again = await halfBehind();
  /* The mouse aims once the page stands still: the focus before may still be scrolling it. */
  let last = Number.NaN;
  await expect
    .poll(async () => {
      const before = last;
      last = (await target.boundingBox())!.y;
      return last === before;
    })
    .toBe(true);
  const at = (await target.boundingBox())!;
  await page.mouse.click(at.x + at.width / 2, at.y + 2);
  await expect(target).toBeChecked();
  expect(await scrolled()).toBe(again);
});
