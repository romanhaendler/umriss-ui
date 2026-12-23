/* A row header that is a button or a link fills its cell, whatever sizes the column. The fixture is
   built in memory and served to the page: no demo shows these side by side. */

import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";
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
    build: { write: false, rollupOptions: { input: here("fixtures/row-header.html") } },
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
  await page.goto(`${ORIGIN}/row-header.html`);
});

for (const kind of ["button", "link"]) {
  for (const size of ["flex", "width", "neither"]) {
    test(`row header ${kind}, column with ${size}: the value shows whole and follows align`, { tag: "@quick" }, async ({ page }) => {
      const cell = page.getByRole("table", { name: `${kind} ${size}`, exact: true }).getByRole("rowheader");
      const value = cell.getByText("Northfold depot");
      const { needs, has } = await value.evaluate((el) => ({ needs: el.scrollWidth, has: el.clientWidth }));
      expect(has).toBeGreaterThanOrEqual(needs);
      /* Where the text itself ends, not its box: the cell's padding before the cell's edge. */
      const gap = await value.evaluate((el) => {
        const text = document.createRange();
        text.selectNodeContents(el);
        return el.closest("th")!.getBoundingClientRect().right - text.getBoundingClientRect().right;
      });
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThan(16);
    });
  }
}

for (const kind of ["button", "link"]) {
  test(`a row header ${kind} leaves a first column as wide as its \`width\``, { tag: "@quick" }, async ({ page }) => {
    const header = page.getByRole("table", { name: `${kind} width`, exact: true }).getByRole("columnheader", { name: "Name" });
    expect((await header.boundingBox())!.width).toBeCloseTo(220, 0);
  });
}

test("a tree column is as wide as its `width`, fold and indent included", { tag: "@quick" }, async ({ page }) => {
  const header = page.locator('[aria-label="tree width"]').getByRole("columnheader", { name: "Name" });
  expect((await header.boundingBox())!.width).toBeCloseTo(220, 0);
});

test("a tree column follows align past its fold", { tag: "@quick" }, async ({ page }) => {
  const value = page.locator('[aria-label="tree end"]').getByText("Northfold depot");
  const gap = await value.evaluate((el) => {
    const text = document.createRange();
    text.selectNodeContents(el);
    return el.closest("th")!.getBoundingClientRect().right - text.getBoundingClientRect().right;
  });
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThan(16);
});
