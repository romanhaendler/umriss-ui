/* What the table looks like where features meet: stripes under a selection, a detail beside columns wider
   than the view, a footer that sticks. The fixture is built in memory and served to the page. */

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
    build: { write: false, rollupOptions: { input: here("fixtures/table-look.html") } },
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
  await page.goto(`${ORIGIN}/table-look.html`);
});

const table = (page: Page, name: string) => page.getByRole("table", { name, exact: true });
/* The rows of data, in order, and the grounds of their cells once their transitions have run. */
const rows = (page: Page, name: string) => table(page, name).locator("tbody tr").filter({ has: page.getByRole("checkbox") });
const grounds = (row: Locator) =>
  row.evaluate(async (tr) => {
    await Promise.all(tr.getAnimations({ subtree: true }).map((a) => a.finished));
    return [...new Set([...tr.querySelectorAll("th, td")].map((c) => getComputedStyle(c).backgroundColor))];
  });
const box = async (target: Locator) => (await target.boundingBox())!;

for (const name of ["Stripes", "Virtual"]) {
  test(`${name.toLowerCase()} rows: a selected row and the hovered one look so on striped rows too`, { tag: "@quick" }, async ({ page }) => {
    const [odd, even] = [rows(page, name).nth(0), rows(page, name).nth(1)];
    const plain = await grounds(even);
    await even.hover();
    const hovered = await grounds(even);
    await odd.hover();
    expect(hovered).toEqual(await grounds(odd));
    expect(hovered).not.toEqual(plain);
    await table(page, name).getByRole("checkbox").first().check();
    await page.mouse.move(0, 0);
    const selected = await grounds(odd);
    expect(selected).toHaveLength(1);
    expect(await grounds(even)).toEqual(selected);
  });
}

test("an open detail leaves the stripes of the rows below it", { tag: "@quick" }, async ({ page }) => {
  const shades = async () => Promise.all([0, 1, 2, 3].map((i) => grounds(rows(page, "Stripes").nth(i))));
  const before = await shades();
  await rows(page, "Stripes").nth(1).getByRole("button").click();
  await page.mouse.move(0, 0);
  expect(await shades()).toEqual(before);
});

test("an open detail stays in view as the table scrolls sideways, and scrolls inside itself", { tag: "@quick" }, async ({ page }) => {
  const wide = table(page, "Wide");
  await wide.getByRole("button", { name: /^(expand|collapse)/i }).first().click();
  await wide.getByRole("button", { name: /^(expand|collapse)/i }).nth(1).click();
  const scroller = wide.locator("..");
  await scroller.evaluate((el) => (el.scrollLeft = 400));
  const view = await box(scroller);
  const first = await box(wide.getByTestId("detail").first());
  expect(first.x).toBeGreaterThanOrEqual(view.x);
  expect(first.x).toBeLessThan(view.x + 40);
  const own = await wide.getByTestId("detail").nth(1).evaluate((el) => {
    const around = el.parentElement!;
    return { width: around.getBoundingClientRect().width, scrolls: around.scrollWidth > around.clientWidth };
  });
  expect(own.width).toBeCloseTo(view.width, 0);
  expect(own.scrolls).toBe(true);
  /* The table is no wider than its columns. */
  expect(await scroller.evaluate((el) => el.scrollWidth)).toBeLessThan(960);
});

test("a footer that sticks draws its line itself", { tag: "@quick" }, async ({ page }) => {
  const line = await table(page, "Totals")
    .locator("tfoot td")
    .nth(1)
    .evaluate((td) => {
      const after = getComputedStyle(td, "::after");
      return [after.content, after.borderTopWidth, after.borderTopStyle];
    });
  expect(line).toEqual(['""', "1px", "solid"]);
});

test("a footer value stands on one line, cut with the tip of a cut cell", { tag: "@quick" }, async ({ page }) => {
  const totals = table(page, "Totals");
  const foot = await box(totals.locator("tfoot tr"));
  expect(foot.height).toBeCloseTo((await box(totals.locator("tbody tr").first())).height, 0);
  expect((await box(totals.getByRole("columnheader", { name: "When" }))).width).toBeCloseTo(90, 0);
  const cell = totals.locator('tfoot td[data-footer="range"]');
  await cell.hover();
  /* What is seen, whole: the word for the screen reader is not part of it. */
  await expect(page.getByRole("tooltip")).toHaveText(/^\d\d\/\d\d\/2026, \d\d:\d\d.+2026, \d\d:\d\d$/);
});

test("an edited cell and a pinned one keep their lines", { tag: "@quick" }, async ({ page }) => {
  await page.locator(`table[aria-label="Editing"]`).getByRole("gridcell", { name: "Depot 2" }).dblclick();
  const clip = (cell: Locator) => cell.evaluate((el) => getComputedStyle(el).backgroundClip);
  await expect(page.locator(`table[aria-label="Editing"]`).getByRole("textbox")).toBeVisible();
  expect(await clip(page.locator(`table[aria-label="Editing"]`).locator("tbody td").filter({ has: page.getByRole("textbox") }))).toBe("padding-box");
  expect(await clip(table(page, "Totals").locator("tbody tr").first().locator("td").last())).toBe("padding-box");
});

test("in a narrow table the page steps stand centred and the toolbar's buttons on one edge", { tag: "@quick" }, async ({ page }) => {
  const nav = await box(page.getByRole("navigation"));
  const steps = await box(page.getByRole("button", { name: "First page" }));
  const last = await box(page.getByRole("button", { name: "Last page" }));
  expect((steps.x + last.x + last.width) / 2).toBeCloseTo(nav.x + nav.width / 2, 0);
  const search = await box(page.getByLabel("Search table"));
  const add = await box(page.getByRole("button", { name: /new row|add row/i }));
  expect(add.y).toBeGreaterThan(search.y);
  expect(add.x).toBeCloseTo(search.x, 0);
});

test("on paper the rows are as wide as the footer", { tag: "@quick" }, async ({ page }) => {
  await page.emulateMedia({ media: "print" });
  const totals = table(page, "Totals");
  const shown = (cells: Locator) => cells.evaluateAll((all) => all.filter((c) => getComputedStyle(c).display !== "none").length);
  expect(await shown(totals.locator("tfoot tr > *"))).toBe(await shown(totals.locator("tbody tr").first().locator("> *")));
});

test("at a large root font the selection box keeps its edge", { tag: "@quick" }, async ({ page }) => {
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  const checkbox = table(page, "Stripes").getByRole("checkbox").nth(1);
  const room = await checkbox.evaluate((el) => {
    const drawn = el.nextElementSibling ?? el;
    return el.closest("td")!.getBoundingClientRect().right - drawn.getBoundingClientRect().right;
  });
  expect(room).toBeGreaterThanOrEqual(2);
});
