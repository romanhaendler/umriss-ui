/* What the table measures of itself, where the demo has no example: in a window that opens with a scale, and
   under CSS zoom and scale. */

import { test, expect } from "@playwright/test";
import { fixture } from "./fixtures";

test.skip(({ colorScheme }) => colorScheme === "dark", "Layout only once (light)");

let open: Awaited<ReturnType<typeof fixture>>;
test.beforeAll(async () => {
  open = await fixture("measure");
});

for (const [shape, query] of [["plain", ""], ["at a width that left a remainder", "&free&w=301"], ["scaled", "&scale=0.9"], ["zoomed", "&zoom=1.25"]] as const) {
  for (const button of ["Open the modal", "Open the panel"]) {
    test(`${button}, ${shape}: a table with a sticky head opens and knows its head's height`, { tag: "@quick" }, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await open(page, `?case=overlay${query}`);
      await page.getByRole("button", { name: button }).click();
      const table = page.getByRole("table", { name: "Orders" });
      await expect(table).toBeVisible();
      await page.waitForTimeout(600);
      expect(errors).toEqual([]);
      await expect(table).toBeVisible();
      const [held, head] = await table.evaluate((el: HTMLTableElement) => [parseFloat(el.style.getPropertyValue("--_table-head")), el.tHead!.offsetHeight]);
      expect(Math.abs(held! - head!)).toBeLessThan(0.5);
    });
  }
}

for (const [shape, query, factor] of [["zoomed in", "&zoom=1.25", 1.25], ["zoomed out", "&zoom=0.8", 0.8], ["scaled", "&scale=0.8", 0.8]] as const) {
  test(`${shape}, pinned columns stand edge to edge and a dragged column follows the pointer`, { tag: "@quick" }, async ({ page }) => {
    await open(page, `?case=pins${query}`);
    const table = page.getByRole("table", { name: "Pinned" });
    await table.evaluate((el) => (el.parentElement!.scrollLeft = 150));
    const heads = table.locator("thead tr > *");
    /* Selection, detail and the pinned column. */
    const gaps = () =>
      heads.evaluateAll((all) => {
        const boxes = all.slice(0, 3).map((cell) => cell.getBoundingClientRect());
        return [boxes[1]!.left - boxes[0]!.right, boxes[2]!.left - boxes[1]!.right];
      });
    await expect.poll(async () => Math.max(...(await gaps()).map(Math.abs))).toBeLessThan(1);

    const note = table.getByRole("columnheader", { name: /^Note/ });
    const grip = (await note.locator('[class*="grip"], [class*="resize"]').first().boundingBox())!;
    const before = (await note.boundingBox())!.width;
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
    await page.mouse.down();
    await page.mouse.move(grip.x + grip.width / 2 + 80 * factor, grip.y + grip.height / 2, { steps: 4 });
    await page.mouse.up();
    expect(Math.abs((await note.boundingBox())!.width - before - 80 * factor)).toBeLessThan(5); // WebKit rounds a zoomed layout by a few px
  });
}
