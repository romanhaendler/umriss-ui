/* A plan with nothing in it, and one on its way. Boxes and computed styles. */

import { test, expect, type Page } from "@playwright/test";
import { openExample } from "./navigation";

async function example(page: Page, exampleId: string) {
  await openExample(page, "schedule", exampleId);
  const stage = page.locator(`[data-example="${exampleId}"] .exampleStage`);
  await stage.scrollIntoViewIfNeeded();
  return stage;
}

test("nothing here is one quiet line: small, regular, secondary", async ({ page }) => {
  const stage = await example(page, "no-work-yet");
  const line = stage.locator("[data-schedule-empty]");
  const look = await line.evaluate((el) => {
    const probe = el.appendChild(document.createElement("i"));
    probe.style.color = "var(--u-color-text-secondary)";
    const secondary = getComputedStyle(probe).color;
    probe.remove();
    const { color, fontSize, fontWeight } = getComputedStyle(el);
    return { color: color === secondary, fontSize, fontWeight };
  });
  expect(look).toEqual({ color: true, fontSize: "13px", fontWeight: "400" });
});

test("before the first answer a bar's place stands inside the plot, with an edge under forced colours", { tag: "@quick" }, async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const stage = await example(page, "loading");
  const waiting = stage.locator("[data-schedule-waiting]").last();
  const bar = waiting.locator("span").first();
  await expect(bar).toBeVisible();
  const plot = (await waiting.boundingBox())!;
  const box = (await bar.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(plot.x);
  expect(box.x + box.width).toBeLessThanOrEqual(plot.x + plot.width);
  expect(box.y + box.height).toBeLessThanOrEqual(plot.y + plot.height);
  await expect(bar).toHaveCSS("outline-style", "solid");
});
