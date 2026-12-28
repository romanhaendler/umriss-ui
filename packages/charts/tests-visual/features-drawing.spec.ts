/* What is drawn: the picture says what the screen says, marks at the ends of the
   domain are whole, and forced colours keep the axes. */

import { test, expect, type Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";

let open: Awaited<ReturnType<ReturnType<typeof fixtures>>>;
test.beforeAll(async () => {
  open = await fixtures(import.meta.url)("drawing");
});
test.beforeEach(() => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
});

/** Records every text written on any canvas from now on. */
const recordText = (page: Page) =>
  page.addInitScript(() => {
    const written: { text: string; width: number; onScreen: boolean }[] = [];
    Object.assign(window, { written });
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, max) {
      written.push({ text, width: this.measureText(text).width, onScreen: this.canvas.classList.contains("uc-layer-series") });
      fill.call(this, text, x, y, max);
    };
  });
const written = (page: Page) => page.evaluate(() => (window as unknown as { written: { text: string; width: number; onScreen: boolean }[] }).written);

test("a text cut on screen is cut in the picture, and written once", async ({ page }) => {
  await recordText(page);
  await open(page, "?case=picture&w=300");
  await expect(page.locator(".uc-limit-label")).toBeVisible();
  const room = await page.locator(".uc-axis-x .uc-axis-title, .uc-limit-label, .uc-axis-y .uc-axis-title").evaluateAll((els) =>
    els.map((el) => Math.max(el.clientWidth, el.clientHeight)),
  );
  await page.evaluate(() => window.picture!());
  const long = (await written(page)).filter((t) => t.text.startsWith("Response"));
  expect(long).toHaveLength(3);
  for (const t of long) {
    expect(t.text.endsWith("…")).toBe(true);
    expect(t.width).toBeLessThanOrEqual(Math.max(...room) + 1);
  }
});

test("the picture's matrix writes the numbers the screen writes", async ({ page }) => {
  await recordText(page);
  await open(page, "?case=matrix");
  await expect(page.locator(".uc-tick-label").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // Drawn twice: the frame after the fonts.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const before = await written(page);
  await page.evaluate(() => window.picture!());
  const after = (await written(page)).slice(before.length).map((t) => t.text).filter((t) => /^\d+$/.test(t));
  const screen = before.filter((t) => t.onScreen).map((t) => t.text);
  const cells = 24 * 7;
  // The last frame's texts, one per cell that has room.
  const last = screen.length === 0 ? [] : screen.slice(-(screen.length % cells || cells));
  expect(after.filter((t) => Number(t) >= 10)).toEqual(expect.arrayContaining(last));
  expect(after.length >= last.length && after.length - last.length < 40).toBe(true);
});

/** The height in device pixels of the series colour in one column of the canvas. */
const inked = (page: Page, share: number) =>
  page.locator("canvas.uc-layer-series").evaluate((canvas: HTMLCanvasElement, share) => {
    const x = Math.round(canvas.width * share);
    const data = canvas.getContext("2d")!.getImageData(x, 0, 1, canvas.height).data;
    const runs: number[] = [];
    let run = 0;
    for (let y = 0; y <= canvas.height; y++) {
      const [r = 0, g = 0, b = 0, a = 0] = data.slice(y * 4, y * 4 + 4);
      if (a > 200 && Math.max(r, g, b) - Math.min(r, g, b) > 80) run++;
      else if (run > 0) {
        runs.push(run);
        run = 0;
      }
    }
    return runs;
  }, share);

for (const ratio of [1, 2]) {
  test.describe(`at a pixel ratio of ${ratio}`, () => {
    test.use({ deviceScaleFactor: ratio });

    test("a course on an end of the domain is as thick as elsewhere", async ({ page }) => {
      await open(page, "?case=ends");
      await expect.poll(async () => (await inked(page, 0.55)).length).toBe(2);
      for (const run of await inked(page, 0.55)) expect(run).toBeGreaterThanOrEqual(6 * ratio - 1);
    });
  });
}

test("forced colours keep the axis lines and tick marks", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "?case=bars");
  const ink = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.cssText = "forced-color-adjust:none;background:CanvasText";
    return getComputedStyle(probe).backgroundColor;
  });
  for (const part of [".uc-axis-y > .uc-axis-line", ".uc-axis-y .uc-tick-mark", ".uc-axis-x .uc-tick-mark"]) {
    const el = page.locator(part).first();
    await expect(el, part).toHaveCSS("forced-color-adjust", "none");
    await expect(el, part).toHaveCSS("background-color", ink);
  }
});

test.describe("at a pixel ratio of 3", () => {
  test.use({ deviceScaleFactor: 3 });

  test("a course of many points has its lowest and highest per device pixel", async ({ page }) => {
    await page.addInitScript(() => {
      const count = { lines: 0 };
      Object.assign(window, { count });
      const to = Path2D.prototype.lineTo;
      Path2D.prototype.lineTo = function (x, y) {
        count.lines++;
        to.call(this, x, y);
      };
    });
    await open(page, "?case=points");
    const width = (await page.locator(".uc-plot").boundingBox())!.width;
    // Two points per CSS pixel would be the most one column each could give; three columns give more.
    await expect.poll(() => page.evaluate(() => (window as unknown as { count: { lines: number } }).count.lines)).toBeGreaterThan(8 * width);
  });
});

test("two thousand bars are one even surface", async ({ page }) => {
  await open(page, "?case=dense");
  const canvas = page.locator('[aria-label="Many bars"] canvas.uc-layer-series');
  await expect(page.locator('[aria-label="Many bars"] .uc-tick-label').first()).toBeVisible();
  const colours = await canvas.evaluate((el: HTMLCanvasElement) => {
    const y = Math.round(el.height * 0.6);
    const row = el.getContext("2d")!.getImageData(Math.round(el.width * 0.2), y, Math.round(el.width * 0.6), 1).data;
    const seen = new Set<string>();
    for (let i = 0; i < row.length; i += 4) seen.add(row.slice(i, i + 4).join(","));
    return [...seen];
  });
  expect(colours).toEqual(["37,99,235,255"]);
});

test("loading bars stand on the base line, and a matrix waits as a field of cells", async ({ page }) => {
  await open(page, "?case=bars&loading");
  const base = (await page.locator(".uc-axis-x > .uc-axis-line").first().boundingBox())!;
  const silhouette = (await page.locator(".uc-silhouette").boundingBox())!;
  expect(Math.abs(silhouette.y + silhouette.height - base.y)).toBeLessThanOrEqual(1);
  await open(page, "?case=matrix&loading");
  await expect(page.locator('.uc-silhouette[data-shape="cells"]')).toBeVisible();
});

test("the fifth series colour is lighter on a dark ground", async ({ page }) => {
  const fifth = () =>
    page.locator(".uc-root").evaluate((root) => {
      const probe = root.appendChild(document.createElement("i"));
      probe.style.color = "var(--uc-series-5)";
      return getComputedStyle(probe).color;
    });
  await open(page, "?case=bars");
  await expect.poll(fifth).toBe("rgb(124, 58, 237)");
  await open(page, "?case=bars&dark");
  await expect.poll(fifth).toBe("rgb(139, 92, 246)");
});
