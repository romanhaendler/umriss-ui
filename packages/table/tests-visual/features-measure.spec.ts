/* What the table measures of itself, where the demo has no example: in a window that opens with a scale, and
   under CSS zoom and scale. */

import { test, expect } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";

test.skip(({ colorScheme }) => colorScheme === "dark", "Layout only once (light)");

let open: Awaited<ReturnType<ReturnType<typeof fixtures>>>;
test.beforeAll(async () => {
  test.setTimeout(120_000);
  open = await fixtures(import.meta.url)("measure");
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
      /* What the head holds is its laid-out height, once the window has opened. */
      const off = () => table.evaluate((el: HTMLTableElement) => Math.abs(parseFloat(el.style.getPropertyValue("--_table-head")) - el.tHead!.offsetHeight));
      await expect.poll(off).toBeLessThan(0.5);
      await expect(table).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
}

for (const [shape, query, factor] of [["zoomed in", "&zoom=1.25", 1.25], ["zoomed out", "&zoom=0.8", 0.8], ["scaled", "&scale=0.8", 0.8]] as const) {
  test(`${shape}, pinned columns leave no gap and a dragged column follows the pointer`, { tag: "@quick" }, async ({ page }) => {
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
    /* At a fractional scale a pin starts up to three of the screen's pixels under the one before it. */
    await expect.poll(async () => Math.max(...(await gaps()))).toBeLessThanOrEqual(0);
    expect(Math.min(...(await gaps()))).toBeGreaterThan(-3);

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

test("walking left, the active cell stands clear of the pinned column", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=walk");
  const table = page.getByRole("grid", { name: "Walk" });
  const pin = table.getByRole("rowheader", { name: "Order 1", exact: true });
  await pin.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  for (let i = 0; i < 2; i++) await page.keyboard.press("ArrowLeft");
  const cell = page.locator("td:focus");
  await expect(cell).toContainText("k number 2");
  expect((await cell.boundingBox())!.x).toBeGreaterThanOrEqual((await pin.boundingBox())!.x + (await pin.boundingBox())!.width - 1);
});

test("a table shown after being mounted hidden keeps the group header under the column heads", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=hidden");
  const show = (shown: boolean) => page.locator("#panel").evaluate((el, on) => (el.style.display = on ? "" : "none"), shown);
  await show(true);
  await expect.poll(() => page.locator("table").evaluate((el: HTMLTableElement) => el.style.getPropertyValue("--_table-head"))).toBe("36px");
  /* Hidden, rendered - nothing to measure - and shown again. */
  await show(false);
  await page.getByRole("button", { name: "Render" }).click();
  await show(true);
  const table = page.getByRole("table", { name: "Hidden" }).or(page.getByRole("treegrid", { name: "Hidden" }));
  await table.evaluate((el) => (el.parentElement!.scrollTop = 150));
  const head = (await table.locator("thead").boundingBox())!;
  const headCell = (await table.locator("thead th").first().boundingBox())!;
  await expect.poll(async () => (await table.locator('tr[data-line="header"] > *').first().boundingBox())!.y).toBeGreaterThanOrEqual(headCell.y + head.height - 1);
});

test("an editor shows its whole value, inside the frame, and the row does not move", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=editors");
  const grid = page.getByRole("grid", { name: "Editors" });
  const row = grid.locator("tbody tr").first();
  const height = (await row.boundingBox())!.height;
  const frame = (await grid.locator("..").boundingBox())!;
  for (let i = 0; i < 5; i++) {
    await row.locator("td").nth(i).click();
    const control = row.locator("td").nth(i).locator("input, select, button[aria-haspopup]").first();
    await expect(control).toBeVisible();
    /* A select's text reports no overflow: its own width, laid out with no other, is what it needs. */
    const cut = await control.evaluate((el: HTMLElement) => {
      if (el instanceof HTMLInputElement) return el.scrollWidth - el.clientWidth;
      const copy = el.cloneNode(true) as HTMLElement;
      copy.style.cssText = "position:absolute;width:max-content;visibility:hidden";
      el.parentElement!.append(copy);
      const need = copy.offsetWidth - el.offsetWidth;
      copy.remove();
      return need;
    });
    expect(cut, `column ${i}`).toBeLessThanOrEqual(1);
    const box = (await control.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width + 1);
    expect(box.x).toBeGreaterThanOrEqual(frame.x - 1);
    expect((await row.boundingBox())!.height).toBe(height);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
  }
});

for (const mode of ["cell", "row"] as const) {
  for (const update of ["moveRow", "removeRow"] as const) {
    test(`${mode} mode, ${update} while typing: no other row is typed into`, { tag: "@quick" }, async ({ page }) => {
      await open(page, `?case=live${mode === "row" ? "&row" : ""}`);
      const grid = page.getByRole("grid", { name: "Live" });
      await grid.getByRole("rowheader", { name: "R3" }).click();
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.type("half");
      await page.evaluate((name) => (window as unknown as Record<string, () => void>)[name]!(), update);
      await expect(grid.getByRole("rowheader", { name: "R3" })).toHaveCount(0);
      expect(await grid.evaluate((el) => el.contains(document.activeElement))).toBe(true);
      await page.keyboard.type(" done x");
      await page.keyboard.press("Enter");
      await expect(grid.getByRole("textbox")).toHaveCount(0);
      await expect(page.locator("output")).toHaveText(mode === "cell" && update === "moveRow" ? "R3 half" : "");
    });
  }
}
