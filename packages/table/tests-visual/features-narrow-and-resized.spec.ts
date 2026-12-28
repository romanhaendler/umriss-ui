/* Where there is little room or the room changes: the selection's line in a narrow toolbar, dragged columns
   in a growing frame, a detail and what reaches out of it, a Row draft under a search. */

import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";

test.skip(({ colorScheme }) => colorScheme === "dark", "Layout only once (light)");

const fixture = fixtures(import.meta.url);
let open: Awaited<ReturnType<typeof fixture>>;
test.beforeAll(async () => {
  open = await fixture("narrow-and-resized");
});

const table = (page: Page, name: string) => page.getByRole("table", { name, exact: true });
const box = async (target: Locator) => (await target.boundingBox())!;
const widths = (heads: Locator) => heads.evaluateAll((cells) => cells.map((c) => Math.round(c.getBoundingClientRect().width)));
const drag = async (page: Page, head: Locator, by: number) => {
  const grip = await box(head.locator('span[role="presentation"]'));
  const [x, y] = [grip.x + grip.width / 2, grip.y + grip.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + by, y, { steps: 3 });
  await page.mouse.up();
};

for (const name of ["Tools300", "Tools260"]) {
  test(`${name}: the first tick leaves the rows where they are`, { tag: "@quick" }, async ({ page }) => {
    await open(page, "?show=narrow");
    const row = table(page, name).locator("tbody tr").first();
    const before = (await box(row)).y;
    await row.getByRole("checkbox").check();
    await expect.poll(async () => Math.abs((await box(row)).y - before)).toBeLessThan(1);
  });
}

test("the caller's button stays where the selection's line appears", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?show=narrow");
  await table(page, "Callers").getByRole("checkbox").nth(1).check();
  await expect(page.getByRole("button", { name: "Assign to me" })).toBeVisible();
});

test("a dragged column leaves the last flex column to its right filling the frame", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?show=flex");
  const heads = table(page, "Flex").locator("th[data-column]");
  const fills = async () => {
    const [t, frame] = [await box(table(page, "Flex")), await table(page, "Flex").evaluate((el) => el.parentElement!.clientWidth)];
    return Math.abs(t.width - frame);
  };
  const edge = async () => {
    const b = await box(heads.nth(1));
    return b.x + b.width;
  };
  const before = await edge();
  await drag(page, heads.nth(1), -40);
  expect(Math.abs((await edge()) - (before - 40))).toBeLessThan(1);
  await expect.poll(fills).toBeLessThan(1);
  await page.getByRole("button", { name: "Widen" }).click();
  await expect.poll(fills).toBeLessThan(1);
  await page.getByRole("button", { name: "Columns" }).click();
  await page.getByRole("dialog").getByRole("checkbox", { name: "Qty" }).uncheck();
  await expect.poll(fills).toBeLessThan(1);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Reload" }).click();
  await expect.poll(fills).toBeLessThan(1);
  await page.getByRole("button", { name: "Columns" }).click();
  await page.getByRole("button", { name: "Fit all columns" }).click();
  await expect.poll(fills).toBeLessThan(1);
});

test("Escape gives a drag with a flex column back", async ({ page }) => {
  await open(page, "?show=flex");
  const heads = table(page, "Flex").locator("th[data-column]");
  const before = await widths(heads);
  const grip = await box(heads.nth(1).locator('span[role="presentation"]'));
  await page.mouse.move(grip.x + 2, grip.y + 2);
  await page.mouse.down();
  await page.mouse.move(grip.x - 50, grip.y + 2);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(() => widths(heads)).toEqual(before);
});

test("with a Row draft open, a search without a match keeps the columns", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?show=draft");
  const heads = page.getByRole("grid", { name: "Draft" }).locator("th[data-column]");
  await page.getByRole("grid", { name: "Draft" }).getByRole("gridcell", { name: "Depot 1" }).click();
  await page.keyboard.type("x");
  const before = await widths(heads);
  await page.getByRole("searchbox").fill("zzz");
  await expect(page.getByRole("grid", { name: "Draft" })).toContainText("Save or discard this row first");
  expect(await widths(heads)).toEqual(before);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText("Save or discard this row first")).toBeHidden();
});

test("a selected row's pinned cell has the line of the others at high contrast", { tag: "@quick" }, async ({ page }) => {
  await page.emulateMedia({ contrast: "more" });
  await open(page, "?show=selected");
  const rows = table(page, "Selected").locator("tbody tr");
  await rows.nth(0).getByRole("checkbox").check();
  const line = (row: number) => rows.nth(row).locator("th").evaluate((c) => getComputedStyle(c).borderBottomColor);
  await expect.poll(async () => (await line(0)) === (await line(1))).toBe(true);
});

test("a list reaching out of a detail is whole, and a wide detail scrolls", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?show=details");
  const folds = table(page, "Details").locator("button[aria-expanded]");
  await folds.nth(2).click();
  await folds.nth(0).click();
  const list = page.getByTestId("list");
  expect(
    await list.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left + 10, r.bottom - 4));
    }),
  ).toBe(true);
  const wide = page.getByText("Wide", { exact: true }).locator("..");
  await expect.poll(() => wide.evaluate((view) => [view.scrollWidth > view.clientWidth, getComputedStyle(view).overflowX])).toEqual([true, "auto"]);
});

test("a dragged column of the outer table leaves a table in its detail alone", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?show=outer");
  await table(page, "Outer").locator("button[aria-expanded]").click();
  const inner = table(page, "Inner").locator("thead tr > *");
  const before = await widths(inner);
  await drag(page, table(page, "Outer").locator("th[data-column]").first(), 30);
  await expect.poll(() => widths(inner)).toEqual(before);
});
