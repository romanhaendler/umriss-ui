/* Flex widths and "Fit all columns", measured in the browser: the share
   arithmetic and the head's markup stand in tests-unit/flexWidths.test.tsx.
   Run against the example "Columns that share the width". */

import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openExample } from "./navigation";

test.beforeEach(({ colorScheme }, testInfo) => {
  testInfo.skip(colorScheme === "dark", "Layout only once (light)");
});

const example = (page: Page, id: string) => page.locator(`[data-example="${id}"]`);
const widthOf = async (page: Page, name: string) =>
  (await example(page, "columns-that-share-the-width").getByRole("columnheader", { name }).boundingBox())!.width;

test.beforeEach(async ({ page }) => {
  await openExample(page, "width-and-pinning", "columns-that-share-the-width");
});

test("two flex columns beside a fixed one split the rest equally and keep minWidth", { tag: "@quick" }, async ({ page }) => {
  const table = example(page, "columns-that-share-the-width");
  const frame = (await table.locator("table").boundingBox())!.width;
  const fixed = await widthOf(page, "Customer");
  const customer = await widthOf(page, "Customer");
  const note = await widthOf(page, "Note");
  expect(Math.abs(customer - note)).toBeLessThan(2);
  expect(fixed + customer + note).toBeGreaterThan(frame - 2);

  await page.setViewportSize({ width: 420, height: 800 });
  expect(await widthOf(page, "Customer")).toBeGreaterThanOrEqual(139);
  expect(await widthOf(page, "Note")).toBeGreaterThanOrEqual(159);
});

test("dragging a flex column's grip fixes its width, and it stays when the frame changes", async ({ page }) => {
  const table = example(page, "columns-that-share-the-width");
  const head = table.getByRole("columnheader", { name: "Customer" });
  const box = (await head.boundingBox())!;
  const grip = head.locator("span[role='presentation']");
  await grip.hover();
  const gripBox = (await grip.boundingBox())!;
  const from = gripBox.x + gripBox.width / 2;
  await page.mouse.down();
  await page.mouse.move(from - 40, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  const dragged = await widthOf(page, "Customer");
  expect(Math.abs(dragged - (box.width - 40))).toBeLessThan(2);
  await page.setViewportSize({ width: 900, height: 800 });
  expect(Math.abs((await widthOf(page, "Customer")) - dragged)).toBeLessThan(2);
});

test("Fit all columns sets every column to its content", async ({ page }) => {
  const table = example(page, "columns-that-share-the-width");
  const before = await widthOf(page, "Customer");
  await table.getByRole("button", { name: "Columns", exact: true }).click();
  await page.getByRole("button", { name: "Fit all columns" }).click();
  await page.keyboard.press("Escape");
  const fitted = await widthOf(page, "Customer");
  expect(fitted).toBeLessThan(before);
  expect((await widthOf(page, "Note")) + 2).toBeGreaterThan(await widthOf(page, "Customer"));
});

test("fitting an already fitted column leaves its width as it is", { tag: "@quick" }, async ({ page }) => {
  const table = example(page, "columns-that-share-the-width");
  const fit = async () => {
    await table.getByRole("button", { name: "Columns", exact: true }).click();
    await page.getByRole("button", { name: "Fit all columns" }).click();
    await page.keyboard.press("Escape");
  };
  await fit();
  const once = await widthOf(page, "Customer");
  await fit();
  expect(await widthOf(page, "Customer")).toBe(once);
});

test("a flex column's value uses the whole column when it is wide and gives way to `minWidth` when it is narrow", { tag: "@quick" }, async ({ page }) => {
  const table = example(page, "columns-that-share-the-width");
  /* The longest note needs more than the 20rem an unsized column stops at. */
  const value = table.getByText("Leave with the neighbour");
  const cut = () => value.evaluate((el) => ({ needs: el.scrollWidth, has: el.clientWidth }));
  expect((await cut()).needs).toBeGreaterThan(320);
  expect((await cut()).needs).toBeLessThanOrEqual((await cut()).has);

  await page.setViewportSize({ width: 420, height: 800 });
  await expect.poll(() => widthOf(page, "Note")).toBeLessThan(162);
  expect(await widthOf(page, "Customer")).toBeLessThan(142);
  expect((await cut()).needs).toBeGreaterThan((await cut()).has);
});

test("a flex column that carries the tree shows its values whole", { tag: "@quick" }, async ({ page }) => {
  await openExample(page, "tree-rows", "regions-and-places");
  const value = example(page, "regions-and-places").getByText("Netherlands", { exact: true });
  const { needs, has } = await value.evaluate((el) => ({ needs: el.scrollWidth, has: el.clientWidth }));
  expect(has).toBeGreaterThan(100);
  expect(needs).toBeLessThanOrEqual(has);
});
