/* A dragged column's edge, a verdict without room, the selection's line on a phone and a neutral mark on a
   tinted row. The fixture is built in memory and served to the page. */

import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { build } from "vite";
import { openExample } from "./navigation";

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
    build: { write: false, rollupOptions: { input: here("fixtures/table-t2.html") } },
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
  await page.goto(`${ORIGIN}/table-t2.html`);
});

const table = (page: Page, name: string) => page.getByRole("table", { name, exact: true });

for (const name of ["Given", "Free"]) {
  test(`${name.toLowerCase()} widths: the dragged edge stays under the pointer`, { tag: "@quick" }, async ({ page }) => {
    const heads = table(page, name).locator("th[data-column]");
    const edges = () => heads.evaluateAll((cells) => cells.map((c) => [c.getBoundingClientRect().left, c.getBoundingClientRect().right]));
    for (const column of [0, 1]) {
      const before = await edges();
      const grip = (await heads.nth(column).locator('span[role="presentation"]').boundingBox())!;
      const [x, y] = [grip.x + grip.width / 2, grip.y + grip.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (const by of [1, 40, -20, 0]) {
        await page.mouse.move(x + by, y);
        await expect.poll(async () => Math.abs((await edges())[column]![1]! - before[column]![1]! - by)).toBeLessThan(1);
        expect(Math.abs((await edges())[column]![0]! - before[column]![0]!)).toBeLessThan(1);
      }
      await page.mouse.up();
    }
  });
}

/* Where the figure and the excess of a row's verdict are, and whether the excess is on the figure's line. */
const verdict = (page: Page, name: string, row: number) =>
  table(page, name)
    .locator("tbody tr")
    .nth(row)
    .locator("[data-verdict]")
    .first()
    .evaluate((mark) => {
      const part = (suffix: string) => mark.querySelector<HTMLElement>(`[class*="_${suffix}_"]`)!;
      const [cell, figure, excess] = [mark.closest("td")!, part("value"), part("excess")];
      const [c, f, e] = [cell, figure, excess].map((el) => el.getBoundingClientRect());
      return {
        room: c!.right - parseFloat(getComputedStyle(cell).paddingRight) - f!.right,
        shown: e!.top < f!.bottom - 1,
        before: f!.left - e!.right,
        cut: figure.scrollWidth > figure.clientWidth,
      };
    });

test("a verdict's figure is flush right and its excess stands before it", { tag: "@quick" }, async ({ page }) => {
  for (const row of [0, 2]) {
    const at = await verdict(page, "Open", row);
    expect(Math.abs(at.room)).toBeLessThan(1);
    expect(at.shown).toBe(true);
    expect(at.before).toBeGreaterThanOrEqual(0);
    expect(at.cut).toBe(false);
  }
});

test("without room the excess goes as a whole, then the figure ends in an ellipsis, and the tip has both", { tag: "@quick" }, async ({ page }) => {
  expect(await verdict(page, "Narrow", 0)).toMatchObject({ shown: false, cut: false });
  expect(await verdict(page, "Narrow", 2)).toMatchObject({ shown: false, cut: true });
  await table(page, "Narrow").locator("tbody tr").nth(0).locator("[data-verdict]").first().hover();
  await expect(page.getByRole("tooltip")).toHaveText("512.5 +212.5");
});

test("a footer without room cuts its figure the same way", async ({ page }) => {
  const total = table(page, "Narrow").locator("tfoot [data-verdict]");
  const at = await total.evaluate((mark) => ({ right: mark.getBoundingClientRect().right, edge: mark.closest("td")!.getBoundingClientRect().right }));
  expect(at.right).toBeLessThan(at.edge);
  await total.hover();
  await expect(page.getByRole("tooltip")).toHaveText("Worst 98,765.5 +98,465.5");
});

test("a negative figure has a true minus, as its excess has", async ({ page }) => {
  await expect(table(page, "Open").locator("tbody tr").nth(0).locator("[data-verdict]").nth(1)).toContainText("\u221212\u221212");
});

test("on a phone the selection's line takes the place of the tools, and the rows stay", { tag: "@quick" }, async ({ page }) => {
  const phone = page.getByTestId("phone");
  const first = async () => (await table(page, "Phone").locator("tbody tr").first().boundingBox())!.y;
  const tick = table(page, "Phone").getByRole("checkbox").nth(1);
  const before = await first();
  await tick.check();
  await expect(phone.getByRole("button", { name: "Archive", exact: true })).toBeVisible();
  await expect(phone.getByRole("searchbox")).toBeHidden();
  expect(Math.abs((await first()) - before)).toBeLessThan(1);
  await tick.uncheck();
  await expect(phone.getByRole("searchbox")).toBeVisible();

  /* With a search set the toolbar has its ratio beside, and the search stays set. */
  await phone.getByRole("searchbox").fill("t");
  const searching = await first();
  await tick.check();
  expect(Math.abs((await first()) - searching)).toBeLessThan(1);
  await tick.uncheck();
  await expect(phone.getByRole("searchbox")).toHaveValue("t");
});

test("on a phone a focus in the tools is not lost to a selection", async ({ page }) => {
  const search = page.getByTestId("phone").getByRole("searchbox");
  await search.focus();
  await table(page, "Phone").getByRole("checkbox").nth(1).evaluate((box: HTMLInputElement) => box.click());
  await expect(search).toBeFocused();
});

test("a neutral badge and a tag are still to be seen on a hovered row", { tag: "@quick" }, async ({ page }) => {
  const row = table(page, "Marks").locator("tbody tr").first();
  await row.hover();
  const grounds = await row.evaluate(async (tr) => {
    await Promise.all(tr.getAnimations({ subtree: true }).map((a) => a.finished));
    const paint = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const painted = (colors: string[]) => {
      for (const color of colors) {
        paint.fillStyle = color;
        paint.fillRect(0, 0, 1, 1);
      }
      return paint.getImageData(0, 0, 1, 1).data.join();
    };
    const hover = getComputedStyle(tr.querySelector("td")!).backgroundColor;
    return [...tr.querySelectorAll("td > div > span")].map((mark) => [painted([hover]), painted([hover, getComputedStyle(mark).backgroundColor])]);
  });
  expect(grounds).toHaveLength(2);
  for (const [under, mark] of grounds) expect(mark).not.toBe(under);
});

test("figures in a group header have the weight of their line, in a face the page loads", async ({ page }) => {
  await openExample(page, "grouping", "one-level");
  const head = page.locator('[data-example="one-level"] tbody tr[class*="groupHeader"]').first();
  const style = (cell: string) => head.locator(cell).first().evaluate((td) => ({ weight: getComputedStyle(td).fontWeight, family: getComputedStyle(td).fontFamily }));
  const figure = await style('td[class*="numeric"]');
  expect(figure.family).toContain("Geist Mono");
  expect(figure.weight).toBe((await style('[class*="groupValue"], [class*="spanText"]')).weight);
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((face) => face.family.includes("Geist Mono") && face.status === "loaded").map((face) => face.weight);
  });
  expect(loaded).toContain(figure.weight);
});

test("the toolbar's count is set in the face of the counts beside it", async ({ page }) => {
  const phone = page.getByTestId("phone");
  await phone.getByRole("searchbox").fill("North");
  const count = phone.getByRole("status");
  await expect(count).not.toBeEmpty();
  expect(await count.evaluate((el) => getComputedStyle(el).fontFamily)).not.toContain("Mono");
});

test("the format demo tells three availabilities apart", async ({ page }) => {
  await openExample(page, "formats", "format");
  await expect(page.getByRole("cell", { name: "99.92%" })).toBeVisible();
});

test("the column menu's parts start on one line", async ({ page }) => {
  await page.getByTestId("panels").getByRole("button", { name: "Columns" }).click();
  const panel = page.getByRole("dialog");
  const starts = await panel.evaluate((root) => {
    const left = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return Math.round(range.getBoundingClientRect().left - root.getBoundingClientRect().left);
    };
    const own = (selector: string) => root.querySelector(selector)!;
    return [
      left(own('[class*="columnGrip"]')),
      left(own('[class*="columnsGroup"]')),
      left(own("h3")),
      Math.round(own('[class*="fitAll"]').getBoundingClientRect().left - root.getBoundingClientRect().left),
    ];
  });
  expect(new Set(starts).size).toBe(1);
});

test("a filter with nothing set offers no reset, keeps the focus after one, and its list shows that it goes on", async ({ page }) => {
  await page.getByTestId("panels").locator('button[aria-haspopup="dialog"]').last().click();
  const panel = page.getByRole("dialog");
  const reset = panel.getByRole("button", { name: "Reset" });
  await expect(reset).toHaveAttribute("aria-disabled", "true");
  await panel.getByRole("checkbox").first().check();
  await expect(reset).not.toHaveAttribute("aria-disabled", "true");
  const edges = await reset.evaluate((el) => {
    const text = document.createRange();
    text.selectNodeContents(el);
    const box = el.closest('[role="dialog"]')!.querySelector('input[type="checkbox"]')!;
    return [text.getBoundingClientRect().left, box.getBoundingClientRect().left];
  });
  expect(Math.abs(edges[0]! - edges[1]!)).toBeLessThan(1);
  await reset.click();
  await expect(reset).toBeFocused();
  const list = panel.locator('[class*="filterContent"]');
  expect(await list.evaluate((el) => [el.scrollHeight > el.clientHeight, getComputedStyle(el).backgroundImage.includes("gradient")])).toEqual([true, true]);
});
