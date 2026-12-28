/* A tooltip and a data table with more to say than there is room for. Boxes
   are measured, not pictures. */

import { test, expect, type Locator, type Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";

let open: (page: Page, query?: string) => Promise<void>;
test.beforeAll(async () => {
  open = await fixtures(import.meta.url)("interaction");
});

const boxOf = async (l: Locator) => (await l.boundingBox())!;

async function hover(page: Page, query: string, share = 0.45): Promise<Locator> {
  await open(page, query);
  const plot = page.locator(".uc-plot");
  await expect(plot.locator(".uc-tick-label").first()).toBeVisible();
  const box = await boxOf(plot);
  await page.mouse.move(box.x + box.width * share, box.y + box.height * 0.5);
  const tip = plot.locator(".uc-tooltip");
  await expect(tip).toHaveCSS("opacity", "1");
  return tip;
}

/** The tooltip and all it shows lie inside the plot, and no name is crushed. */
async function fits(tip: Locator) {
  const bad = await tip.evaluate((el) => {
    const plot = el.parentElement!.getBoundingClientRect();
    const own = el.getBoundingClientRect();
    const out: string[] = [];
    if (own.left < plot.left - 1 || own.right > plot.right + 1 || own.top < plot.top - 1 || own.bottom > plot.bottom + 1)
      out.push(`tooltip ${Math.round(own.width)}x${Math.round(own.height)} leaves ${Math.round(plot.width)}x${Math.round(plot.height)}`);
    for (const cell of el.querySelectorAll<HTMLElement>(".uc-tooltip-name, .uc-tooltip-value")) {
      const r = cell.getBoundingClientRect();
      if (r.height === 0) continue;
      if (r.right > own.right + 0.5 || cell.scrollWidth > cell.clientWidth + 1) out.push(`runs out: ${cell.textContent}`);
      const ch = parseFloat(getComputedStyle(cell).fontSize) / 2;
      if (cell.matches(".uc-tooltip-name") && (cell.textContent ?? "").length > 6 && r.width < 6 * ch - 1) out.push(`crushed ${Math.round(r.width)}: ${cell.textContent}`);
    }
    return out;
  });
  expect(bad).toEqual([]);
}

for (const which of ["state", "long", "boxes"]) {
  for (const [name, query] of [
    ["700", "w=700&h=300"],
    ["360", "w=344&h=300"],
    ["200 high", "w=344&h=216"],
    ["German", "w=344&h=300&de"],
    ["200 % text", "w=700&h=500&large"],
  ]) {
    test(`a tooltip with long ${which} content stays inside its chart, ${name}`, async ({ page }) => {
      await fits(await hover(page, `?case=${which}&${query}`));
    });
  }
}

test("the count of hidden series stands above the total", async ({ page }) => {
  const tip = await hover(page, "?case=stack&w=700&h=300");
  const more = await boxOf(tip.locator(".uc-tooltip-more"));
  const total = await boxOf(tip.getByText("Total", { exact: true }));
  expect(more.y).toBeLessThan(total.y);
  await fits(tip);
});

test("in a low chart the limits give way before the total", async ({ page }) => {
  const tip = await hover(page, "?case=stack&w=700&h=140");
  await expect(tip.getByText("Lower limit")).toBeHidden();
  await expect(tip.getByText("Total", { exact: true })).toBeVisible();
  await fits(tip);
});

test("the tooltip of grouped bars stands beside their markers, not over one", async ({ page }) => {
  const tip = await hover(page, "?case=bars&w=700&h=300", 0.45);
  const plot = page.locator(".uc-plot");
  const head = await tip.locator(".uc-tooltip-head").textContent();
  const tick = await boxOf(plot.locator(".uc-axis-x .uc-tick-label", { hasText: new RegExp(`^${head}$`) }));
  const next = await boxOf(plot.locator(".uc-axis-x .uc-tick-label", { hasText: new RegExp(`^${Number(head) + 1}$`) }));
  // Two bars of 40 % of the step each: the second one's marker stands 0.2 steps right of the place.
  const marker = tick.x + tick.width / 2 + (next.x - tick.x) * 0.2;
  expect((await boxOf(tip)).x).toBeGreaterThanOrEqual(marker + 11);
});

test("a date in the data table does not break, the table scrolls", async ({ page }) => {
  await open(page, "?case=table&w=360&h=300");
  await page.locator(".uc-data-key").click();
  const panel = page.locator(".uc-data-panel");
  const heights = await panel.locator("tbody th").evaluateAll((all) => all.map((e) => e.getBoundingClientRect().height));
  expect(Math.max(...heights)).toBeLessThan(30);
  expect(await panel.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeGreaterThan(0);
});

/** The pixels of an image at a URL, or of the plot on screen, at the points asked for. */
async function pixels(page: Page, url: string, points: [number, number][]): Promise<number[][]> {
  return page.evaluate(
    async ([src, at]) => {
      const image = new Image();
      image.src = src as string;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      return (at as [number, number][]).map(([x, y]) => Array.from(ctx.getImageData(Math.round(x * image.width), Math.round(y * image.height), 1, 1).data));
    },
    [url, points] as const,
  );
}

test("the range band lies under every bar", async ({ page }) => {
  await open(page, "?case=bars&w=700&h=300");
  const plot = page.locator(".uc-plot");
  await expect(plot.locator(".uc-tick-label").first()).toBeVisible();
  const box = await boxOf(plot);
  // The fourth group's bars: a column of the plot just above the axis.
  const tick = await boxOf(plot.locator(".uc-axis-x .uc-tick-label", { hasText: /^3$/ }));
  const at = { x: tick.x + tick.width / 2, y: tick.y - 20 };
  const shot = async () => {
    const data = (await page.screenshot({ clip: { x: at.x - 20, y: at.y, width: 40, height: 1 } })).toString("base64");
    return pixels(page, `data:image/png;base64,${data}`, [[0.25, 0.5], [0.75, 0.5]]);
  };
  const before = await shot();
  await page.mouse.move(box.x + 100, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 40, box.y + 40, { steps: 4 });
  expect(await shot()).toEqual(before);
  expect((await boxOf(plot.locator(".uc-range-fill"))).width).toBeGreaterThan(100);
  await page.mouse.up();
});

test("the picture of a chart with the table open has its axes", async ({ page }) => {
  await open(page, "?case=bars&w=700&h=300");
  await expect(page.locator(".uc-tick-label").first()).toBeVisible();
  const picture = () => page.evaluate(() => (window as unknown as { png: () => Promise<string> }).png());
  const all: [number, number][] = Array.from({ length: 400 }, (_, i) => [0.001 + (i % 20) / 400, 0.15 + Math.floor(i / 20) / 30]);
  const closed = await pixels(page, await picture(), all);
  await page.locator(".uc-data-key").click();
  await expect(page.locator(".uc-data-panel")).toBeVisible();
  expect(await pixels(page, await picture(), all)).toEqual(closed);
  await expect(page.locator(".uc-plot")).toBeHidden();
});

test("an axis title answers no reading, and keeps its tip", async ({ page }) => {
  await open(page, "?case=titled");
  const title = page.locator(".uc-axis-x .uc-axis-title");
  await expect(title).toBeVisible();
  const box = await boxOf(title);
  // The lower half of the x title, well under the plot area.
  const at = { x: box.x + box.width / 2, y: box.y + box.height - 3 };
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.getAttribute("title"), at)).toContain("Minutes");
  await page.mouse.move(at.x, at.y);
  await page.mouse.click(at.x, at.y);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(page.locator(".uc-tooltip")).toHaveCSS("opacity", "0");
  expect(await page.evaluate(() => (window as unknown as { picked: number[] }).picked)).toEqual([]);
});
