/* Crowded charts: what a chart holds stays inside it, and its ends stay
   readable. Boxes are measured, not pictures. */

import { test, expect, type Locator, type Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";

let open: (page: Page, query?: string) => Promise<void>;
test.beforeAll(async () => {
  open = await fixtures(import.meta.url)("room");
});

async function chart(page: Page, query: string): Promise<Locator> {
  await open(page, query);
  const root = page.locator(".uc-root");
  await expect(root.locator(".uc-tick-label, .uc-empty-ground").first()).toBeVisible();
  return root;
}

const boxOf = async (l: Locator) => (await l.boundingBox())!;

/** Every box of `parts` lies inside the box of `outer`. */
async function inside(parts: Locator, outer: Locator) {
  const room = await boxOf(outer);
  for (const part of await parts.all()) {
    const box = await boxOf(part);
    const text = await part.textContent();
    expect(box.x, `${text} left`).toBeGreaterThanOrEqual(room.x - 1);
    expect(box.x + box.width, `${text} right`).toBeLessThanOrEqual(room.x + room.width + 1);
    expect(box.y, `${text} top`).toBeGreaterThanOrEqual(room.y - 1);
    expect(box.y + box.height, `${text} bottom`).toBeLessThanOrEqual(room.y + room.height + 1);
  }
}

for (const side of ["top", "bottom"]) {
  test(`a long legend ${side} takes two fifths of the chart and scrolls`, async ({ page }) => {
    const root = await chart(page, `?case=series&side=${side}&w=240&h=200`);
    const legend = root.locator(".uc-legend");
    expect((await boxOf(legend)).height).toBeLessThanOrEqual(200 * 0.4 + 4);
    expect(await legend.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeGreaterThan(0);
    await inside(root.locator(".uc-tick-label, .uc-plot"), root);
  });
}

for (const [w, h] of [
  [700, 220],
  [300, 190],
  [160, 120],
]) {
  test(`six limits at ${w} x ${h}: labels inside the chart, apart, and two numbers on the axis`, async ({ page }) => {
    const root = await chart(page, `?case=limits&w=${w}&h=${h}`);
    const labels = root.locator(".uc-limit-label");
    await expect(labels).toHaveCount(6);
    await inside(labels, root);
    const tops = (await Promise.all((await labels.all()).map(boxOf))).map((b) => b.y).sort((a, b) => a - b);
    for (let i = 1; i < tops.length; i++) expect(tops[i]! - tops[i - 1]!).toBeGreaterThanOrEqual(12);
    expect(await root.locator(".uc-axis-y .uc-tick-label").count()).toBeGreaterThanOrEqual(2);
  });
}

test("a label moved more than a line from its limit is tied to it", async ({ page }) => {
  const root = await chart(page, "?case=limits&w=700&h=220");
  await expect(root.locator(".uc-limit-leader").first()).toBeVisible();
});

test("limits at the ends of an axis leave it its numbers", async ({ page }) => {
  const root = await chart(page, "?case=ends&w=700");
  const numbers = await root.locator(".uc-axis-y .uc-tick-label").allTextContents();
  expect(numbers).toContain("0");
  expect(numbers).toContain("10");
  const plot = await boxOf(root.locator(".uc-plot"));
  for (const label of await root.locator(".uc-limit-label").all()) expect((await boxOf(label)).x).toBeGreaterThan(plot.x + plot.width / 2);
});

test("a long word of an empty chart stays inside it", async ({ page }) => {
  const root = await chart(page, "?case=empty&w=180");
  await inside(root.locator(".uc-empty-ground"), root);
});

test("a long series name leaves its numbers and the caption in sight", async ({ page }) => {
  const root = await chart(page, "?case=table&w=340&h=240");
  await root.getByRole("button", { name: "Show data" }).click();
  const panel = root.locator(".uc-data-panel");
  const room = await boxOf(panel);
  const value = await boxOf(panel.locator("tbody td").first());
  expect(value.x + value.width).toBeLessThanOrEqual(room.x + room.width + 0.5);
  await expect(panel.locator("thead th").nth(1)).toHaveAttribute("title", /hall seven$/);
  // Wider than the panel now: the caption does not scroll away.
  await panel.locator("tbody td").evaluateAll((all) => all.forEach((e) => (e.textContent = "1".repeat(60))));
  await panel.evaluate((e) => (e.scrollLeft = 300));
  await inside(panel.locator("caption > span"), panel);
});

test("the legend's chips grow with the type, and the data key stays as high as its text", async ({ page }) => {
  const root = await chart(page, "?case=bar&w=700");
  const key = await boxOf(root.locator(".uc-data-key"));
  const item = await boxOf(root.locator(".uc-legend-item[data-bar]"));
  expect(key.height).toBeLessThan(item.height * 0.8);
  const steps = root.locator(".uc-legend-steps");
  const before = (await boxOf(steps)).width;
  await page.evaluate(() => (document.documentElement.style.fontSize = "32px"));
  expect((await boxOf(steps)).width).toBeGreaterThan(before * 1.5);
});

test.describe("a legend under a finger", () => {
  // Firefox knows no `isMobile`; the pads of a coarse pointer are Chromium's and WebKit's to show.
  test.use({ hasTouch: true, isMobile: true });
  test.skip(({ browserName }) => browserName === "firefox");

  test("of one row below the plot scrolls by nothing", async ({ page }) => {
    const root = await chart(page, "?case=pair&w=700&h=300");
    const legend = root.locator(".uc-legend");
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    expect(await legend.evaluate((e) => e.scrollHeight - e.clientHeight)).toBe(0);
  });
});
