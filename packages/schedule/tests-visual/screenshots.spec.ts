/* Screenshot comparisons of the demo of @umriss-ui/schedule, light and dark.
   One load, two pictures: the light project photographs, switches the system to
   dark and photographs again, so the dark project skips this file. The clock is
   frozen.

   The same two kinds of picture as in the other demos: one per example with
   the code COLLAPSED, one per page from the head down to the first example.
   Both derived, not enumerated (`pages.ts`). */

import { test, expect, type Locator, type Page, type TestInfo } from "@playwright/test";
import { EXAMPLE_ADDRESSES, PAGES, SCENARIO_IDS } from "./pages";
import { aloneStage, drawn, open, openExample, openScenario } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "the light project takes the dark picture too");

/* `name` without its theme: each baseline carries its project's name twice. */
async function bothThemes(page: Page, testInfo: TestInfo, target: Locator, name: string) {
  const project = testInfo.project;
  const light = project.name;
  // Soft, so that a different light picture does not hide the dark one.
  await expect.soft(target).toHaveScreenshot(`${name}-${light}.png`);
  // The other engines' quick projects compare no picture.
  if (light !== "schedule-light") return;
  await page.emulateMedia({ colorScheme: "dark" });
  // The demo follows the system by setting this, and the canvases repaint on it.
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await drawn(page);
  // Playwright appends the project's name to the file, with no option per call.
  project.name = "schedule-dark";
  try {
    await expect(target).toHaveScreenshot(`${name}-${project.name}.png`);
  } finally {
    project.name = light;
  }
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-03-17T10:30:00"));
});

/* Not the API index: its content is text, which the guards hold (ADR-0044). */
for (const pageId of PAGES.filter((one) => one !== "api")) {
  test(`Page head ${pageId}`, { tag: "@quick" }, async ({ page }, testInfo) => {
    await open(page, pageId);
    const target = page.locator(`[data-block="${pageId}"] .pageHead`);
    await target.scrollIntoViewIfNeeded();
    await bothThemes(page, testInfo, target, `page-${pageId}`);
  });
}

/* One per scenario: the whole screen with its marks, the code folded away. */
for (const scenarioId of SCENARIO_IDS) {
  test(`Scenario ${scenarioId}`, { tag: "@quick" }, async ({ page }, testInfo) => {
    await openScenario(page, scenarioId);
    const target = await aloneStage(page, scenarioId);
    await bothThemes(page, testInfo, target, `scenario-${scenarioId}`);
  });
}

/* A plan while it reloads: stale and dimmed. The example ends its reload by a
   timer, so the page's timers are stopped before Reload is pressed. */
test("Example schedule--loading reloading", async ({ page }, testInfo) => {
  await openExample(page, "schedule", "loading");
  const target = page.locator('[data-example="loading"]');
  await target.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    window.setTimeout = (() => 0) as unknown as typeof window.setTimeout;
  });
  await target.getByRole("button", { name: "Reload" }).click();
  await expect(target.locator("[aria-busy='true']")).toHaveCount(2);
  await page.mouse.move(0, 0);
  await bothThemes(page, testInfo, target, `example-schedule--loading--reloading`);
});

/* The plan opened as a table, to be compared by eye with the chart's open data table. */
test("Example tooltip--read-the-plan-as-a-table open", async ({ page }, testInfo) => {
  await openExample(page, "tooltip", "read-the-plan-as-a-table");
  const target = page.locator('[data-example="read-the-plan-as-a-table"]');
  await target.scrollIntoViewIfNeeded();
  await target.getByRole("button", { name: "Show data" }).click();
  await expect(target.getByRole("table")).toBeVisible();
  await page.mouse.move(0, 0);
  await bothThemes(page, testInfo, target, `example-tooltip--read-the-plan-as-a-table--open`);
});

for (const { pageId, exampleId, name } of EXAMPLE_ADDRESSES) {
  test(`Example ${name}`, async ({ page }, testInfo) => {
    await openExample(page, pageId, exampleId);
    const target = page.locator(`[data-example="${exampleId}"]`);
    await target.scrollIntoViewIfNeeded();
    await expect(target.locator(".codeBlock")).toBeHidden();
    await bothThemes(page, testInfo, target, `example-${name}`);
  });
}
