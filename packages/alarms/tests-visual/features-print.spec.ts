/* What stands on the sheets of a printed alarm list (Chromium only: `page.pdf()` is). */

import { test, expect } from "@playwright/test";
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

for (const gap of [0, 500]) {
  test(`a list longer than a sheet prints every alarm, and what follows after it (${gap} px before)`, async ({ page }) => {
    await open(page, `?gap=${gap}`);
    const printed = await sheets(page);
    const all = printed.text.join("\n");
    expect(new Set(all.match(/number \d+ of/g)).size).toBe(30);
    expect(overprinted(printed)).toEqual([]);
    /* The paragraph stands below the last alarm, on its sheet or a later one. */
    const last = printed.words.at(-1)!;
    const after = last.find((word) => word.text === "After")!;
    expect(last.filter((word) => word !== after && word.top > after.top + 2 && !["the", "list."].includes(word.text))).toEqual([]);
  });
}

test("long names leave every column on a portrait sheet", async ({ page }) => {
  await open(page, "?long");
  const printed = await sheets(page);
  const head = printed.words[0]!.map((word) => word.text.toUpperCase());
  expect(head).toContain("FREQUENCY");
  /* 30 rows, one occurrence each, at the right edge. */
  expect(printed.words.flat().filter((word) => word.text === "1" && word.left > 500)).toHaveLength(30);
  expect(overprinted(printed)).toEqual([]);
});

/* One of the gaps would leave the title at the foot of a sheet, its rows on the next. */
for (const gap of [860, 880, 900, 920, 940]) {
  test(`the list's title is not parted from its rows (${gap} px before)`, async ({ page }) => {
    await open(page, `?gap=${gap}`);
    const { text } = await sheets(page);
    for (const sheet of text) if (/active alarms/.test(sheet)) expect(sheet).toContain("number 30 of");
  });
}
