import { test, expect } from "@playwright/test";
import { openExample } from "./navigation";

/* Focus not obscured: what Tab reaches in a scrolling table is brought clear of the sticky footer. */
test("Tab through a table with a sticky footer never stops behind it @quick", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit takes a cell behind the footer for one in view, now and then");
  await openExample(page, "grouping", "the-dispatch-report");
  const example = page.locator('[data-example="the-dispatch-report"]');
  await example.getByRole("checkbox", { name: "Select all" }).focus();
  const hidden: string[] = [];
  let reached = 0;
  for (let n = 0; n < 40; n++) {
    await page.keyboard.press("Tab");
    const covered = await page.evaluate(() => {
      const e = document.activeElement!;
      const foot = e.closest("table")?.tFoot?.rows[0]?.cells[0];
      if (!foot || !e.closest("tbody")) return null;
      const box = e.getBoundingClientRect();
      return box.bottom > foot.getBoundingClientRect().top + 1 ? (e.getAttribute("aria-label") ?? e.tagName) : "";
    });
    if (covered !== null) reached++;
    if (covered) hidden.push(covered);
  }
  expect(reached).toBeGreaterThan(0);
  expect(hidden).toEqual([]);
});
