/* The alarm list where room is short or content is hard on it: boxes and the real pointer. */

import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";

let open: Awaited<ReturnType<ReturnType<typeof fixtures>>>;
test.beforeAll(async () => {
  open = await fixtures(import.meta.url)("list");
});

test.beforeEach(() => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
});

const list = async (page: Page, query = "", width = 1280) => {
  await page.setViewportSize({ width, height: 800 });
  await open(page, query);
  await page.locator("tbody tr[data-alarm-id]").first().waitFor();
};

/* The rows seen whole between the head and the lower end of what scrolls them. */
const wholeRows = (page: Page) =>
  page.evaluate(() => {
    const head = document.querySelector("thead th")!.getBoundingClientRect();
    const area = document.querySelector("table")!.parentElement!.getBoundingClientRect();
    return Array.from(document.querySelectorAll("tbody tr[data-alarm-id]"), (tr) => tr.getBoundingClientRect()).filter((box) => box.top >= head.bottom - 1 && box.bottom <= area.bottom + 1).length;
  });

for (const [query, width] of [["?pane=230&de", 360], ["?pane=230", 360], ["?pane=170&de", 900]] as const) {
  test(`@quick a low pane shows the head and three whole alarms, and scrolls (${query}, ${width})`, async ({ page }) => {
    await list(page, query, width);
    await expect.poll(() => wholeRows(page)).toBeGreaterThanOrEqual(3);
    expect(await page.locator("[data-pane]").evaluate((pane) => pane.scrollHeight > pane.clientHeight)).toBe(true);
  });
}

/* The badges against the name's text: flush under it where they wrap, 8 px beside it else. */
const badges = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll("tbody tr[data-alarm-id]"), (tr) => {
      const [name, ...rest] = Array.from(tr.querySelector("th span:has(> span)")!.children);
      const range = document.createRange();
      range.selectNodeContents(name!);
      const lines = [...range.getClientRects()];
      const text = { left: Math.min(...lines.map((r) => r.left)), right: Math.max(...lines.map((r) => r.right)), bottom: Math.max(...lines.map((r) => r.bottom)) };
      const row = tr.getBoundingClientRect();
      let end = text.right;
      let line = lines.at(-1)!.top;
      return rest.map((badge) => {
        const box = badge.getBoundingClientRect();
        const wrapped = box.top > line + box.height / 2;
        const gap = Math.round(box.left - (wrapped ? text.left : end));
        end = box.right;
        line = box.top;
        return { gap, wanted: wrapped ? 0 : 8, inside: box.top >= row.top && box.bottom <= row.bottom - 1 };
      });
    }).flat(),
  );

/* 700 px is a portrait sheet; at 620 the badges wrap under the name. */
for (const [media, width] of [["print", 700], ["print", 620], ["screen", 1280], ["screen", 360]] as const) {
  test(`@quick badges stand 8 px beside the name, flush under it, inside their row (${media}, ${width})`, async ({ page }) => {
    await list(page, "?flood", width);
    await page.emulateMedia({ media });
    const all = await badges(page);
    expect(all.length).toBeGreaterThan(9);
    expect(all.filter((badge) => badge.gap !== badge.wanted || !badge.inside)).toEqual([]);
  });
}

test("a name of two lines has air above and below on paper", async ({ page }) => {
  await list(page, "?flood", 620);
  await page.emulateMedia({ media: "print" });
  const air = await page.evaluate(() =>
    Array.from(document.querySelectorAll("tbody tr[data-alarm-id]"), (tr) => {
      const row = tr.getBoundingClientRect();
      const boxes = Array.from(tr.querySelectorAll("th span:has(> span) > span"), (s) => s.getBoundingClientRect());
      return Math.min(Math.min(...boxes.map((b) => b.top)) - row.top, row.bottom - Math.max(...boxes.map((b) => b.bottom)));
    }),
  );
  expect(Math.min(...air)).toBeGreaterThanOrEqual(4);
});

/* The development warning stands in the production build of a fixture no more, so the measure
   it takes is taken here: no value of a cell is taller than its box. */
for (const [width, size] of [[1280, "100%"], [360, "100%"], [768, "200%"]] as const) {
  test(`no cell of the list is taller than a row (${width}, text ${size})`, async ({ page }) => {
    await list(page, "?flood", width);
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    const tall = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("tbody td > div, tbody th > div")).filter((value) => value.scrollHeight > value.clientHeight + 1).length);
    expect(tall).toBe(0);
    await list(page, "", width);
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    expect(await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("tbody td > div, tbody th > div")).filter((value) => value.scrollHeight > value.clientHeight + 1).length)).toBe(0);
  });
}
