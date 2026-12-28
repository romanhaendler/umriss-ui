/* What a chart holds stays inside it: long names, many series, a narrow
   screen. Boxes are measured, not pictures. */

import { test, expect, type Locator, type Page } from "@playwright/test";
import { openExample, openScenario, standstill } from "./navigation";

const LONG = "Coolant supply temperature at the inlet of the injection moulding machine in hall seven";
const PHONE = { width: 360, height: 800 };

async function example(page: Page, pageId: string, exampleId: string): Promise<Locator> {
  await openExample(page, pageId, exampleId);
  const stage = page.locator(`[data-example="${exampleId}"] .exampleStage`);
  await stage.scrollIntoViewIfNeeded();
  return stage;
}

async function hover(page: Page, chart: Locator, fx = 0.6): Promise<void> {
  const box = (await chart.locator(".uc-plot").first().boundingBox())!;
  await page.mouse.move(box.x + box.width * fx, box.y + box.height * 0.4);
  await expect(chart.locator(".uc-tooltip").first()).toHaveCSS("opacity", "1");
  await standstill(page);
}

const boxOf = async (l: Locator) => (await l.boundingBox())!;

test("a long name wraps inside the tooltip, which stays in the chart", async ({ page }) => {
  const stage = await example(page, "line", "multi-series");
  await hover(page, stage);
  await stage.locator(".uc-tooltip-name").first().evaluate((e, name) => (e.textContent = name), LONG);
  await hover(page, stage, 0.61);
  const [tip, plot, value] = await Promise.all(
    [".uc-tooltip", ".uc-plot", ".uc-tooltip-value"].map((s) => boxOf(stage.locator(s).first())),
  );
  expect(tip!.x).toBeGreaterThanOrEqual(plot!.x - 0.5);
  expect(tip!.x + tip!.width).toBeLessThanOrEqual(plot!.x + plot!.width + 0.5);
  expect(value!.x + value!.width).toBeLessThanOrEqual(tip!.x + tip!.width);
});

test("a tooltip taller than its chart keeps the nearest rows and counts the rest", async ({ page }) => {
  const stage = await example(page, "line", "multi-series");
  await stage.locator(".uc-root").first().evaluate((e) => (e.style.height = "120px"));
  await standstill(page);
  await hover(page, stage);
  const [tip, plot] = await Promise.all([".uc-tooltip", ".uc-plot"].map((s) => boxOf(stage.locator(s).first())));
  expect(tip!.height).toBeLessThanOrEqual(plot!.height);
  await expect(stage.locator(".uc-tooltip-more")).toHaveText(/^\+\d+ more$/);
});

test("the empty message stands on a ground of its own", async ({ page }) => {
  const stage = await example(page, "chart", "empty");
  await expect(stage.locator(".uc-empty-ground").first()).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

test("a title longer than its axis is cut to it", async ({ page }) => {
  await page.setViewportSize(PHONE);
  const stage = await example(page, "line", "multi-series");
  await stage.locator(".uc-axis-title").evaluateAll((all, name) => all.forEach((e) => (e.textContent = name)), `${LONG} ${LONG}`);
  for (const axis of await stage.locator(".uc-axis:has(> .uc-axis-title)").all()) {
    const [band, title] = [await boxOf(axis), await boxOf(axis.locator(".uc-axis-title"))];
    expect(title.width).toBeLessThanOrEqual(band.width + 0.5);
    expect(title.height).toBeLessThanOrEqual(band.height + 0.5);
  }
});

test("limit labels along x leave the time axis its ticks", async ({ page }) => {
  await page.setViewportSize(PHONE);
  const stage = await example(page, "limitline", "along-time");
  expect(await stage.locator(".uc-axis-x .uc-tick-label").count()).toBeGreaterThanOrEqual(2);
});

test("a long legend entry keeps its chip and stays in the chart", async ({ page }) => {
  await page.setViewportSize(PHONE);
  const stage = await example(page, "line", "multi-series");
  const entry = stage.locator(".uc-legend-item").first();
  await entry.evaluate((e) => (e.lastChild!.textContent = "Instandhaltungskoordinationsbeauftragtenverzeichnis".repeat(2)));
  const [item, chip, root] = [await boxOf(entry), await boxOf(entry.locator("> :first-child")), await boxOf(stage.locator(".uc-root").first())];
  expect(chip.width).toBeGreaterThanOrEqual(10);
  expect(item.x + item.width).toBeLessThanOrEqual(root.x + root.width + 0.5);
  await expect(entry).toHaveCSS("text-align", "left");
});

test("the data table keeps its first column while scrolled sideways", async ({ page }) => {
  await page.setViewportSize(PHONE);
  const stage = await example(page, "tooltip", "data-table");
  await stage.getByRole("button", { name: "Show data" }).first().click();
  const panel = stage.locator(".uc-data-panel").first();
  await panel.locator("thead th").evaluateAll((all, name) => all.slice(1).forEach((e) => (e.textContent = name)), LONG);
  await panel.evaluate((e) => (e.scrollLeft = 400));
  const [left, first] = [await boxOf(panel), await boxOf(panel.locator("tbody th").first())];
  expect(Math.abs(first.x - left.x)).toBeLessThanOrEqual(1);
});

for (const [pageId, exampleId] of [
  ["axis", "a-trend-with-pens"],
  ["legend", "beside-the-plot"],
] as const) {
  test(`${pageId}/${exampleId} is not cut off on a phone`, async ({ page }) => {
    await page.setViewportSize(PHONE);
    const stage = await example(page, pageId, exampleId);
    expect(await stage.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
  });
}

test("names cut on a phone keep four characters", async ({ page }) => {
  await page.setViewportSize(PHONE);
  for (const [pageId, exampleId] of [
    ["bar", "waterfall"],
    ["boxplot", "detailed"],
    ["pareto", "shares-not-counts"],
    ["matrix", "correlation-read"],
  ] as const) {
    const stage = await example(page, pageId, exampleId);
    const cut = (await stage.locator(".uc-tick .uc-tick-label").allTextContents()).flatMap((l) => l.split("\n")).filter((l) => l.endsWith("…"));
    expect(cut.filter((l) => l.length < 5), `${pageId}/${exampleId}`).toEqual([]);
  }
  await openScenario(page, "hold-the-tile-length-in-control");
  const all = await page.locator('[data-scenario="hold-the-tile-length-in-control"] .uc-tick-label').allTextContents();
  expect(all.filter((l) => l.endsWith("…") && l.length < 5)).toEqual([]);
});

test("nothing here is one quiet line: small, regular, secondary", async ({ page }) => {
  const stage = await example(page, "chart", "empty");
  const line = stage.locator(".uc-empty").first();
  const look = await line.evaluate((el) => {
    const probe = el.appendChild(document.createElement("i"));
    probe.style.color = "var(--u-color-text-secondary)";
    const secondary = getComputedStyle(probe).color;
    probe.remove();
    const { color, fontSize, fontWeight } = getComputedStyle(el);
    return { color: color === secondary, fontSize, fontWeight };
  });
  expect(look).toEqual({ color: true, fontSize: "12.5px", fontWeight: "400" });
});
