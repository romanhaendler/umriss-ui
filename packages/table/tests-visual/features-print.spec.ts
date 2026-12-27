/* What stands on the sheets of a printed table (Chromium only: `page.pdf()` is). */

import { test, expect, type Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";
import { overprinted, sheets } from "@umriss-ui/demo/checks/sheets";

let open: Awaited<ReturnType<ReturnType<typeof fixtures>>>;
test.beforeAll(async () => {
  open = await fixtures(import.meta.url)("print");
});

test.beforeEach(({ browserName }) => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
  test.skip(browserName !== "chromium", "page.pdf() is Chromium's");
});

const whole = async (page: Page, options?: Parameters<typeof sheets>[1]) => {
  const printed = await sheets(page, options);
  return { ...printed, all: printed.text.join("\n") };
};

test("columns wider than the sheet wrap, and every one is on it", async ({ page }) => {
  await open(page, "?case=wide");
  const printed = await whole(page);
  /* A head wraps in its column, so its words are looked for one by one. */
  for (const word of ["customer", "destination", "carrier", "note", "due", "quantity", "driver"]) expect(printed.all.toLowerCase()).toContain(word);
  expect(printed.all.match(/17\/03\/2026/g)).toHaveLength(3);
  expect(printed.all).toContain("3,000");
  expect(printed.all).not.toContain("…");
  expect(overprinted(printed)).toEqual([]);
});

test("a virtualised table prints the rows it has rendered, says which, and no blank sheet", async ({ page }) => {
  await open(page, "?case=virtual&n=300");
  const printed = await whole(page);
  expect(printed.text).toHaveLength(1);
  const rendered = printed.all.match(/SH-\d+/g)!.length;
  expect(printed.all).toContain(`1–${rendered} of 300`);
  /* The scroll box's height does not hold: what follows stands below the rows. */
  expect(overprinted(printed)).toEqual([]);
});

test("a paged table says which rows it prints, and shows no button", async ({ page }) => {
  await open(page, "?case=paged&n=30");
  const printed = await whole(page);
  expect(printed.all).toContain("1–10 of 30");
  expect(printed.all).not.toContain("Page 1");
  expect(printed.all).not.toMatch(/\bRows\b/);
});

test("the total stands once, after the last row", async ({ page }) => {
  await open(page, "?case=plain&n=90");
  const printed = await whole(page);
  expect(printed.text.length).toBeGreaterThan(1);
  expect(printed.all.match(/90,000/g)).toHaveLength(1);
  expect(printed.text.at(-1)).toContain("90,000");
  /* The head, on the other hand, on every sheet. */
  for (const sheet of printed.text) expect(sheet.toUpperCase()).toContain("QUANTITY");
});

test("an empty table's head and message stay inside the sheet", async ({ page }) => {
  await open(page, "?case=empty");
  await page.emulateMedia({ media: "print" });
  await page.setViewportSize({ width: 700, height: 900 });
  const frame = (await page.getByRole("table").locator("xpath=../..").boundingBox())!;
  const table = (await page.getByRole("table").boundingBox())!;
  expect(table.width).toBeLessThanOrEqual(frame.width + 1);
});

/* A group's line, or a row with an open detail, is not the last thing of a sheet:
   one of the gaps would put it there. */
for (const gap of [0, 20, 40, 60, 80]) {
  test(`a group's line goes with its first row (${gap} px before)`, async ({ page }) => {
    await open(page, `?case=grouped&n=72&gap=${gap}`);
    const { text } = await whole(page);
    for (const sheet of text) expect(sheet.trimEnd().split("\n").at(-1)).not.toMatch(/Hall \d/);
  });

  test(`a row with an open detail goes with it (${gap} px before)`, async ({ page }) => {
    await open(page, `?case=detail&n=30&gap=${gap}`);
    const closed = page.getByRole("button", { name: /^Expand SH-/ });
    await expect(closed).toHaveCount(30);
    while ((await closed.count()) > 0) await closed.first().click();
    const { text } = await whole(page);
    for (const sheet of text) {
      for (const [, id] of sheet.matchAll(/^\s*(SH-\d+)\b/gm)) expect(sheet).toContain(`Detail of ${id}`);
    }
  });
}

test("a long table in a card prints every row and its total", async ({ page }) => {
  await open(page, "?case=card&n=200&gap=700");
  const { all } = await whole(page);
  for (const n of [1001, 1100, 1199, 1200]) expect(all.match(new RegExp(`SH-${n}\\b`, "g"))).toHaveLength(3);
  expect(all.match(/200,000/g)).toHaveLength(3);
});
