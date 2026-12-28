/* The alarm list where room is short or content is hard on it: boxes and the real pointer. */

import { test, expect, webkit } from "@playwright/test";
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

/* A row is a fraction of a pixel tall there. */
test("@quick a low pane shows three whole alarms with type at 140 %", async ({ page }) => {
  await page.addInitScript(() => addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = "140%")));
  await list(page, "?pane=230", 360);
  await expect.poll(() => wholeRows(page)).toBeGreaterThanOrEqual(3);
});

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

test("in WebKit, which clips at the value's edge, a mark and its ring stand inside the value", async () => {
  const browser = await webkit.launch();
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await list(page);
  const out = await page.evaluate(() =>
    Array.from(document.querySelectorAll('tbody [role="img"]'), (mark) => {
      const box = mark.getBoundingClientRect();
      const value = mark.closest("td, th")!.firstElementChild!.getBoundingClientRect();
      const ring = getComputedStyle(mark).outlineStyle === "solid" ? 3 : 0;
      return Math.max(value.top - (box.top - ring), box.bottom + ring - value.bottom, value.left - (box.left - ring), 0);
    }).filter((over) => over > 0.25),
  );
  await browser.close();
  expect(out).toEqual([]);
});

test("a shelve that ends another day keeps its lifecycle word whole", async ({ page }) => {
  await list(page, "?de", 2000);
  const cut = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("tbody td span[title]")).filter((word) => word.scrollWidth > word.clientWidth || word.getBoundingClientRect().right > word.closest("td")!.firstElementChild!.getBoundingClientRect().right + 0.5).length);
  expect(cut).toBe(0);
});

test("a short name keeps its badges 8 px beside it", async ({ page }) => {
  await list(page);
  const name = page.locator("tbody th span:has(> span) > span").first();
  await expect(name).toHaveText("Door");
  expect(await name.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return node.getBoundingClientRect().width - range.getBoundingClientRect().width;
  })).toBeLessThan(1);
});

test("the first long press on a cut name shows it whole", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 360, height: 800 } });
  const page = await context.newPage();
  await open(page, "?flood");
  const name = page.locator("tbody th span:has(> span) > span").first();
  await name.waitFor();
  await name.evaluate((node) => (node.textContent = "Coolant level low on the main spindle of the horizontal machining centre"));
  const box = (await name.boundingBox())!;
  const touch = await context.newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + 20, y: box.y + box.height / 2 }] });
  await expect(page.getByRole("tooltip")).toBeVisible();
  await context.close();
});

test("the shelve button closes the panel it opened, and Tab past it closes it too", async ({ page }) => {
  await list(page, "?reason");
  await page.locator("tbody tr[data-alarm-id] input[type=checkbox]").first().check();
  const button = page.getByRole("button", { name: /^Shelve/ }).first();
  const panel = page.getByRole("dialog");
  await button.click();
  await expect(panel).toBeVisible();
  await button.click();
  await expect(panel).toHaveCount(0);
  await button.click();
  await panel.getByRole("textbox").fill("Sensor fault");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(panel).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
});

test("the mark stays readable while it flashes, and forced colours draw the lifecycle edge", async ({ page }) => {
  await list(page);
  const pale = await page.locator("[data-flashing] > span").first().evaluate((shape) => Math.min(...shape.getAnimations().flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().map((frame) => Number(frame.opacity ?? 1)))));
  expect(pale).toBeGreaterThanOrEqual(0.5);
  await page.emulateMedia({ forcedColors: "active" });
  const edge = await page.locator('tbody tr[data-lifecycle="active-unacknowledged"][data-availability="in-service"] td').first().evaluate((cell) => getComputedStyle(cell).borderLeftWidth);
  expect(edge).toBe("3px");
});
