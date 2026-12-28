/* What a screen reader is told: a live region is heard only where it stood
   empty before its words came, so each test notes the empty regions first and
   reads what comes into those. */

import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openExample } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Behaviour only once (light)");

const LIVE = '[aria-live]:not([aria-live="off"]), [role="status"]:not([aria-live="off"])';

/** Listens to the regions that stand empty now. */
const listen = (page: Page) =>
  page.evaluate((live) => {
    const heard: string[] = [];
    (window as unknown as { heard: string[] }).heard = heard;
    for (const region of document.querySelectorAll(live)) {
      if (region.textContent !== "") continue;
      new MutationObserver(() => region.textContent && heard.push(region.textContent)).observe(region, { childList: true, characterData: true, subtree: true });
    }
  }, LIVE);

const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: string[] }).heard);

test("the first step of the pager says its range", async ({ page }) => {
  await openExample(page, "pagination", "page-through-shipments");
  const next = page.getByRole("button", { name: "Next page" }).first();
  await next.focus();
  await listen(page);
  await page.keyboard.press("Enter");
  await expect.poll(() => heard(page)).toContainEqual(expect.stringMatching(/^11–20 of /));
});

test("a loading branch is said, and so are its rows", async ({ page }) => {
  await openExample(page, "tree-rows", "folders-that-load-on-opening");
  const fold = page.getByRole("button", { name: "Unfold rows under Reports" });
  await fold.focus();
  await listen(page);
  await page.keyboard.press("Enter");
  await expect.poll(() => heard(page)).toEqual(["Loading rows under Reports", "Rows under Reports loaded"]);
});

test("the offer to select all that match is said", async ({ page }) => {
  await openExample(page, "server-mode", "select-all-that-match");
  const example = page.locator('[data-example="select-all-that-match"]');
  await example.getByRole("checkbox", { name: "Select all on this page" }).check({ force: true });
  const said = page.locator("[data-umriss-announcer]");
  await expect(said).toContainText("Select all 12,400 that match");
});

test("a column's head is named by its label, and its filter button says that it is on", async ({ page }) => {
  await openExample(page, "filter", "list-filter");
  const example = page.locator('[data-example="list-filter"]');
  await expect(example.getByRole("columnheader", { name: "Service", exact: true })).toBeVisible();
  await example.getByRole("button", { name: "Filter Service", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Filter Service" });
  await panel.getByRole("checkbox").first().focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Escape");
  await expect(example.getByRole("button", { name: "Filter Service, active", exact: true })).toBeVisible();
  await expect(example.getByRole("columnheader", { name: "Service", exact: true })).toBeVisible();
});

test("moving, hiding and pinning a column are said", async ({ page }) => {
  await openExample(page, "columnmenu", "show-hide-and-arrange");
  await page.getByRole("button", { name: "Columns" }).first().click();
  const menu = page.getByRole("dialog", { name: "Arrange columns" });
  const said = page.locator("[data-umriss-announcer]");
  const second = menu.getByRole("listitem").filter({ has: page.getByRole("checkbox") }).nth(1);
  const name = (await second.locator("label").innerText()).trim();
  await second.getByRole("button", { name: `Move ${name} backward` }).focus();
  await page.keyboard.press("Enter");
  await expect(said).toHaveText(new RegExp(`^${name}: moved from place 2 to place 3 of \\d+$`));
  await menu.getByRole("checkbox", { name }).focus();
  await page.keyboard.press("Space");
  await expect(said).toHaveText(`${name} hidden`);
  await page.keyboard.press("Space");
  await expect(said).toHaveText(`${name} shown`);
  await menu.getByRole("button", { name: `Pin ${name} to end` }).focus();
  await page.keyboard.press("Enter");
  await expect(said).toHaveText(`${name} pinned at the end`);
  await page.keyboard.press("Enter");
  await expect(said).toHaveText(`${name} no longer pinned`);
});
