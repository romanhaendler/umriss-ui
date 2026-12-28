/* What stands on the sheets of a printed chart (Chromium only: `page.pdf()` is). */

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

test("an open data table prints every row, without the plot and the key", async ({ page }) => {
  await open(page, "?case=table");
  const plot = page.locator(".uc-plot");
  const screen = await plot.boundingBox();
  await page.getByRole("button", { name: "Show data" }).click();
  const printed = await sheets(page);
  const all = printed.text.join("\n");
  expect(all.match(/^\s*\d+\s+1\d\d\s*$/gm)).toHaveLength(60);
  expect(all).not.toContain("Hide data");
  expect(all).toContain("After the chart.");
  expect(overprinted(printed)).toEqual([]);
  await page.getByRole("button", { name: "Hide data" }).click();
  await expect.poll(() => plot.boundingBox()).toEqual(screen);
});

test("a legend at the side prints every name, and what follows after it", async ({ page }) => {
  await open(page, "?case=legend");
  const root = page.locator(".uc-root");
  const screen = await root.boundingBox();
  const printed = await sheets(page);
  const all = printed.text.join("\n");
  expect(new Set(all.match(/Line \d+ of eighteen/g)).size).toBe(18);
  expect(overprinted(printed)).toEqual([]);
  await expect.poll(() => root.boundingBox()).toEqual(screen);
});

/** The canvases and the labels' colour as the chart's own print listener left them. */
async function printedPicture(page: Page) {
  /* Not while the chart still draws itself for the first time. */
  await expect(page.locator(".uc-tick-label").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => new Promise((done) => setTimeout(done, 200))));
  await page.evaluate(() => {
    matchMedia("print").addEventListener("change", (event) => {
      if (!event.matches) return;
      const canvases = [...document.querySelectorAll("canvas")].map((canvas) => canvas.toDataURL());
      (window as unknown as { printed: string[] }).printed = [...canvases, getComputedStyle(document.querySelector(".uc-tick-label")!).color];
    });
  });
  await page.pdf({ format: "A4" });
  return page.evaluate(() => (window as unknown as { printed: string[] }).printed);
}

test("printed from a dark page, a chart is the one printed from a light page", async ({ page }) => {
  await open(page, "?case=limit");
  const light = await printedPicture(page);
  await open(page, "?case=limit");
  const picture = () => page.locator("canvas.uc-layer-series").evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());
  const onLight = await picture();
  /* The charts hear an attribute of <html> change, and draw anew. */
  await page.evaluate(() => (document.documentElement.style.colorScheme = "dark"));
  await expect.poll(picture).not.toBe(onLight);
  expect(await printedPicture(page)).toEqual(light);
});

test("axis lines and ticks are printed without background graphics", async ({ page }) => {
  await open(page, "?case=limit");
  await page.emulateMedia({ media: "print" });
  for (const part of [".uc-axis-line", ".uc-tick-mark"]) {
    await expect(page.locator(part).first()).toHaveCSS("print-color-adjust", "exact");
  }
});

for (const side of ["top", "bottom"]) {
  test(`a legend ${side} prints every name, and the plot keeps its height`, async ({ page }) => {
    await open(page, `?case=many-${side}`);
    const root = page.locator(".uc-root");
    await expect(page.locator(".uc-tick-label").first()).toBeVisible();
    const screen = await root.boundingBox();
    const plot = await page.locator(".uc-plot").boundingBox();
    await page.evaluate(() => {
      matchMedia("print").addEventListener("change", (event) => {
        if (!event.matches) return;
        const legend = document.querySelector(".uc-legend")!;
        const height = document.querySelector(".uc-plot")!.getBoundingClientRect().height;
        (window as unknown as { paper: number[] }).paper = [legend.scrollHeight - legend.clientHeight, height];
      });
    });
    const printed = await sheets(page);
    expect(new Set(printed.text.join("\n").match(/Station number \d+ of sixty/g)).size).toBe(60);
    expect(overprinted(printed)).toEqual([]);
    const [hidden, height] = await page.evaluate(() => (window as unknown as { paper: number[] }).paper);
    expect(hidden).toBeLessThanOrEqual(0);
    expect(height).toBeGreaterThanOrEqual(plot!.height - 1);
    await expect.poll(() => root.boundingBox()).toEqual(screen);
  });
}

test("two charts side by side print at one height", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await open(page, "?case=pair");
  await expect(page.locator(".uc-tick-label").first()).toBeVisible();
  const heights = (part: string) => page.locator(part).evaluateAll((all) => all.map((element) => (element as HTMLElement).offsetHeight));
  await expect.poll(async () => (await heights(".uc-plot"))[1]).toBeGreaterThan(0);
  const legend = (await heights(".uc-legend"))[1]!;
  const plot = (await heights(".uc-plot"))[1]!;
  await page.emulateMedia({ media: "print" });
  await expect.poll(async () => (await heights(".uc-legend"))[1]).toBeGreaterThan(legend);
  await expect.poll(async () => (await heights(".uc-plot")).map((height) => Math.abs(height - plot) <= 1)).toEqual([true, true]);
});
