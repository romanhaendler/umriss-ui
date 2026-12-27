/* What is drawn, measured: names on stacked bars, labels under a pan and in a
   narrow plot, the label of a drag, the tooltip and the key at large type. */

import { test, expect, type Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";

const fixture = fixtures(import.meta.url);
let open: Awaited<ReturnType<typeof fixture>>;
test.beforeAll(async () => {
  open = await fixture("plan");
});
test.beforeEach(() => test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)"));

const DRAWN = "[data-schedule-plot] canvas";
async function show(page: Page, query: string, width = 1280) {
  await page.setViewportSize({ width, height: 800 });
  await open(page, query);
  await page.locator(DRAWN).first().waitFor();
  await frames(page);
}
const frames = (page: Page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
const boxes = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((found) => found.map((el) => ({ text: el.textContent ?? "", ...(el.getBoundingClientRect().toJSON() as { left: number; right: number; top: number; bottom: number; width: number; height: number }) })));
const apart = (found: { left: number; right: number }[]) => {
  const sorted = [...found].sort((a, b) => a.left - b.left);
  sorted.slice(1).forEach((box, i) => expect(box.left).toBeGreaterThanOrEqual(sorted[i]!.right - 0.5));
};
const bigType = (page: Page) => page.addStyleTag({ content: "html { font-size: 200% }" }).then(() => frames(page));

test("a name ends where a later bar lies over it, also in a chain", async ({ page }) => {
  await show(page, "?case=chain");
  const labels = await boxes(page, "[data-bar-label]");
  expect(labels).toHaveLength(3);
  apart(labels);
});

/* Where every label of a band stands, by its text. */
const places = async (page: Page, band: string) => new Map((await boxes(page, `${band} [data-schedule-overlay='time label']`)).map((box) => [box.text, box.left]));

for (const [name, width, step] of [["hours", 360, 2], ["hours", 1000, 3]] as const) {
  test(`time labels run with a pan and do not hop at the edges, ${width} px`, async ({ page }) => {
    await show(page, `?case=${name}`, width);
    const plot = (await page.locator("[data-schedule-plot]").boundingBox())!;
    await page.mouse.move(plot.x + plot.width / 2, plot.y + plot.height / 2);
    let before = await places(page, "[data-schedule-ticks]");
    for (let i = 0; i < 60; i++) {
      await page.mouse.wheel(step, 0);
      await frames(page);
      const now = await places(page, "[data-schedule-ticks]");
      for (const [text, left] of now) if (before.has(text)) expect(Math.abs(left - before.get(text)!), `${text} at pan ${i}`).toBeLessThanOrEqual(step + 1.5);
      before = now;
    }
  });
}

for (const hours of [8, 10, 20]) {
  test(`the grid keeps its step while a narrow plot pans a span of ${hours} hours`, async ({ page }) => {
    await show(page, `?case=hours&hours=${hours}`, 320);
    const plot = (await page.locator("[data-schedule-plot]").boundingBox())!;
    await page.mouse.move(plot.x + plot.width / 2, plot.y + plot.height / 2);
    const gaps = new Set<number>();
    for (let i = 0; i < 80; i++) {
      await page.mouse.wheel(2, 0);
      await frames(page);
      const lines = await page.locator("[data-schedule-ticks] [data-line]").evaluateAll((found) => found.map((el) => el.getBoundingClientRect().left).sort((a, b) => a - b));
      if (lines.length > 1) gaps.add(Math.round((lines[1]! - lines[0]!) / 4));
    }
    expect([...gaps]).toHaveLength(1);
  });
}

for (const width of [320, 360]) {
  test(`months are named on a phone at every span, ${width} px`, async ({ page }) => {
    await show(page, "?case=months", width);
    const plot = (await page.locator("[data-schedule-plot]").boundingBox())!;
    await page.mouse.move(plot.x + plot.width / 2, plot.y + plot.height / 2);
    await page.keyboard.down("Control");
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, i < 20 ? -25 : 50);
      await frames(page);
      const found = await boxes(page, "[data-schedule-ticks] [data-schedule-overlay='time label']");
      expect(found.length, `zoom step ${i}`).toBeGreaterThanOrEqual(1);
      apart(found);
    }
    await page.keyboard.up("Control");
  });
}

for (const [width, hours] of [[1280, 1954], [1280, 2626], [360, 672]] as const) {
  test(`no two dates stand on one another, ${hours} hours at ${width} px`, async ({ page }) => {
    await show(page, `?case=weeks&tz=Asia/Kathmandu&days=40&hours=${hours}`, width);
    const plot = (await page.locator("[data-schedule-plot]").boundingBox())!;
    await page.mouse.move(plot.x + plot.width / 2, plot.y + plot.height / 2);
    for (let i = 0; i < 60; i++) {
      const found = (await boxes(page, "[data-schedule-days] [data-schedule-overlay='day label']")).filter((box) => box.text !== "").sort((a, b) => a.left - b.left);
      found.slice(1).forEach((box, j) => expect(box.left, `${i}: ${found[j]!.text} ${found[j]!.left}..${found[j]!.right} ${box.text} ${box.left}`).toBeGreaterThanOrEqual(found[j]!.right - 0.5));
      await page.mouse.wheel(1, 0);
      await frames(page);
    }
  });
}

test("the label of a drag stays inside a narrow plot", async ({ page }) => {
  await show(page, "?case=ghost", 360);
  const plot = (await page.locator("[data-schedule-plot]").boundingBox())!;
  const grab = (await page.locator('[data-bar-label="Cut"]').count()) ? (await page.locator('[data-bar-label="Cut"]').boundingBox())! : { x: plot.x + plot.width / 24, width: plot.width / 8, y: plot.y + 50, height: 20 };
  await page.mouse.move(grab.x + grab.width / 2 + 4, grab.y + grab.height / 2);
  await page.mouse.down();
  await page.mouse.move(grab.x + grab.width / 2 + plot.width / 4, grab.y + grab.height / 2, { steps: 5 });
  await frames(page);
  const [label] = await boxes(page, "[data-ghost]");
  expect(label!.text).toContain("Violated dependency");
  expect(label!.left).toBeGreaterThanOrEqual(plot.x - 0.5);
  expect(label!.right).toBeLessThanOrEqual(plot.x + plot.width + 0.5);
  await page.keyboard.press("Escape");
});

test("a tooltip with more findings than fit the window counts the rest, inside it", async ({ page }) => {
  await show(page, "?case=crowd", 360);
  await bigType(page);
  const plot = (await page.locator("[data-schedule-plot]").boundingBox())!;
  await page.mouse.move(plot.x + plot.width / 2, plot.y + 44);
  const tip = page.locator("[data-schedule-tooltip]");
  await expect(tip).toContainText("more");
  const box = (await tip.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);
  expect(box.y + box.height).toBeLessThanOrEqual(800);
  expect(await tip.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
});

test("at large type the table's key is whole and the glyphs grow", async ({ page }) => {
  await show(page, "?case=marks", 360);
  const before = (await page.locator("[data-now]").boundingBox())!;
  await bigType(page);
  const key = page.getByRole("button", { name: "Show data" });
  expect(await key.evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])).toEqual([0, 0]);
  expect((await page.locator("[data-now]").boundingBox())!.width).toBeGreaterThan(before.width * 1.5);
});

test("the corner's words share one inset and one line", async ({ page }) => {
  await show(page, "?case=marks");
  const left = (selector: string) => page.locator(selector).first().evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const box = range.getBoundingClientRect();
    return { left: box.left, middle: box.top + box.height / 2 };
  });
  const key = await left("[data-schedule-overlay='data key']");
  expect(Math.abs(key.left - (await left("[data-lane='press'] [data-schedule-overlay='header label']")).left)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(key.middle - (await left("[data-schedule-ticks] [data-schedule-overlay='time label']")).middle)).toBeLessThanOrEqual(0.25);
});
