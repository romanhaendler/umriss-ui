/* What jsdom could not prove (table-demo, Testing Decisions).

   `umriss-table` moved these guarantees to "the package's demo": jsdom knows no
   layout, no real focus movement and no computed colour. Here they become facts
   – does the row header really stick, is the gesture really quiet, does the
   focus really stay, and does the column menu really move what stands on the
   screen. Only in the light project. */

import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { openExample } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Behaviour tests only once (light)");

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-03-17T10:30:00"));
});

const example = (page: Page, id: string) => page.locator(`[data-example="${id}"]`);
const x = async (where: Locator) => (await where.boundingBox())!.x;

/* ---------------- The sticky row header sticks ---------------- */

test("the row header sticks while scrolling sideways, behind selection and expander, and nothing covers it", async ({ page }) => {
  await openExample(page, "width-and-pinning", "sticky-parts");
  const table = example(page, "sticky-parts");
  const area = table.locator("table").locator("..");
  const first = table.locator("tbody tr").first();
  const selection = first.locator("td").nth(0);
  const expander = first.locator("td").nth(1);
  const header = first.locator("th[scope='row']");

  expect(await area.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(200);
  const before = { selection: await x(selection), expander: await x(expander), header: await x(header) };

  await area.evaluate((el) => {
    el.scrollLeft = 300;
  });

  expect(Math.abs((await x(selection)) - before.selection)).toBeLessThan(1);
  expect(Math.abs((await x(expander)) - before.expander)).toBeLessThan(1);
  expect(Math.abs((await x(header)) - before.header)).toBeLessThan(1);

  // Behind the two control cells, not over them.
  const expanderBox = (await expander.boundingBox())!;
  expect(await x(header)).toBeGreaterThanOrEqual(expanderBox.x + expanderBox.width - 1);

  // The cell "Line" has wandered underneath it – and lies under it.
  const line = first.locator("td").nth(2);
  const headerBox = (await header.boundingBox())!;
  expect((await line.boundingBox())!.x).toBeLessThan(headerBox.x);
  const onTop = await page.evaluate(
    ({ px, py }) => document.elementFromPoint(px, py)?.closest("th, td")?.getAttribute("scope") ?? null,
    { px: headerBox.x + headerBox.width / 2, py: headerBox.y + headerBox.height / 2 },
  );
  expect(onTop).toBe("row");
});

test("a sticky header row looks the same scrolled down as at rest", async ({ page }) => {
  await openExample(page, "width-and-pinning", "sticky-parts");
  const table = example(page, "sticky-parts");
  const area = table.locator("table").locator("..");
  const head = (await table.locator("thead").boundingBox())!;
  // The header row and the pixel row of its line beneath the cell.
  // Whole pixel rows: a fractional clip would take in a row of the scrolled rows below.
  const y0 = Math.floor(head.y);
  const clip = { x: head.x, y: y0, width: head.width, height: Math.floor(head.y + head.height) + 1 - y0 };
  const shot = () => page.screenshot({ clip });

  const rowHeight = await table.locator("tbody tr").first().evaluate((el) => el.getBoundingClientRect().height);
  expect(await area.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(rowHeight * 2);
  const atRest = await shot();

  for (const by of [Math.round(rowHeight / 2), Math.round(rowHeight * 1.5)]) {
    await area.evaluate((el, top) => {
      el.scrollTop = top;
    }, by);
    expect(await shot()).toEqual(atRest);
  }
});

/* ---------------- Pinned to both sides ---------------- */

test("both blocks stay while the hours scroll, each against its edge, and the shadow shows only over content", async ({ page }) => {
  await openExample(page, "width-and-pinning", "pinned-both-sides");
  const table = example(page, "pinned-both-sides");
  const area = table.locator("table").locator("..");
  const first = table.locator("tbody tr").first();
  const cells = {
    selection: first.locator("td").first(),
    machine: first.locator("th[scope='row']"),
    verdict: first.locator("td").nth(-2),
    actions: first.locator("td").last(),
  };
  const xs = async () =>
    Object.fromEntries(await Promise.all(Object.entries(cells).map(async ([k, c]) => [k, await x(c)] as const)));
  const shadow = (cell: Locator) => cell.evaluate((el) => getComputedStyle(el, "::before").visibility);

  const before = await xs();
  expect(await shadow(cells.machine)).toBe("hidden");
  expect(await shadow(cells.verdict)).toBe("visible");

  await area.evaluate((el) => {
    el.scrollLeft = 200;
  });
  const after = await xs();
  for (const key of Object.keys(before)) expect(Math.abs(after[key]! - before[key]!)).toBeLessThan(1);
  await expect.poll(() => shadow(cells.machine)).toBe("visible");

  // The machine stands right behind the selection; the verdict right before the actions.
  const selection = (await cells.selection.boundingBox())!;
  expect(Math.abs(after.machine! - (selection.x + selection.width))).toBeLessThan(1);
  const verdict = (await cells.verdict.boundingBox())!;
  expect(Math.abs(after.actions! - (verdict.x + verdict.width))).toBeLessThan(1);

  // An hour that scrolled under the machine lies under it.
  const machine = (await cells.machine.boundingBox())!;
  const onTop = await page.evaluate(
    ({ px, py }) => document.elementFromPoint(px, py)?.closest("th, td")?.getAttribute("scope") ?? null,
    { px: machine.x + machine.width / 2, py: machine.y + machine.height / 2 },
  );
  expect(onTop).toBe("row");

  await area.evaluate((el) => {
    el.scrollLeft = el.scrollWidth;
  });
  await expect.poll(() => shadow(cells.verdict)).toBe("hidden");
});

/* ---------------- Pinning in the column menu ---------------- */

test("the column menu pins a column to the end: it sticks there, and the focus stays on its key", async ({ page }) => {
  await openExample(page, "width-and-pinning", "pinned-both-sides");
  const table = example(page, "pinned-both-sides");
  await table.getByRole("button", { name: "Columns" }).click();
  const menu = page.getByRole("dialog", { name: "Show, hide and arrange columns" });

  /* The entry wanders to the end block in the list, and an element that has
     been moved loses the focus in the browser. */
  await menu.getByRole("button", { name: "Pin Area to end" }).click();
  await expect(menu.getByRole("button", { name: "Unpin Area" })).toBeFocused();
  const heads = table.locator("thead th");
  await expect(heads.nth(-3)).toHaveText("Area");
  await expect(heads.nth(-2)).toHaveText("Temperature (°C)");

  await page.keyboard.press("Escape");
  const area = table.locator("table").locator("..");
  const head = heads.nth(-3);
  const before = await x(head);
  await area.evaluate((el) => {
    el.scrollLeft = 200;
  });
  expect(Math.abs((await x(head)) - before)).toBeLessThan(1);

  // And back: unpinned, it scrolls with the hours again.
  await table.getByRole("button", { name: "Columns" }).click();
  await menu.getByRole("button", { name: "Unpin Area" }).click();
  await expect(menu.getByRole("button", { name: "Pin Area to end" })).toBeFocused();
  await expect(table.locator("thead th").nth(2)).toHaveText("Area");
});

/* ---------------- The quiet gesture ---------------- */

test("a row action rests in the secondary type and stands in the accent when its row is meant", async ({ page }) => {
  await openExample(page, "rowactions", "two-actions");
  const table = example(page, "two-actions");

  /* The colours of the tokens, resolved by the browser – not copied out. */
  const colorOf = (token: string) =>
    page.evaluate((t) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${t})`;
      document.body.appendChild(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    }, token);
  const resting = await colorOf("--u-color-text-secondary");
  const accent = await colorOf("--u-color-accent-text");
  expect(resting).not.toBe(accent);

  const colorOfLocator = (where: Locator) => where.evaluate((el) => getComputedStyle(el).color);
  const open = table.getByRole("button", { name: "Open: INV-26-0318" });
  const other = table.getByRole("button", { name: "Open: INV-26-0309" });

  await page.mouse.move(0, 0);
  await expect.poll(() => colorOfLocator(open)).toBe(resting);

  await table.locator("tbody tr").first().locator("th").hover();
  await expect.poll(() => colorOfLocator(open)).toBe(accent);
  await expect.poll(() => colorOfLocator(other)).toBe(resting);

  await page.mouse.move(0, 0);
  await table.getByRole("button", { name: "Forward: INV-26-0309" }).focus();
  await expect.poll(() => colorOfLocator(other)).toBe(accent);
  await expect.poll(() => colorOfLocator(open)).toBe(resting);
});

/* ---------------- The focus in the column menu ---------------- */

test("after “move forward” the focus stands on the button of the column that moved, at the end of the list on its neighbour", async ({ page }) => {
  await openExample(page, "columnmenu", "show-hide-and-arrange");
  await example(page, "show-hide-and-arrange").getByRole("button", { name: "Columns" }).click();
  const menu = page.getByRole("dialog", { name: "Show, hide and arrange columns" });

  /* The element wanders to its new place in the DOM, and an element that has
     been moved loses the focus in the browser – exactly what jsdom cannot do. */
  await menu.getByRole("button", { name: "Move Actual (k€) forward" }).click();
  await expect(menu.getByRole("button", { name: "Move Actual (k€) forward" })).toBeFocused();

  /* Once more: Actual now stands directly behind the sticky row header, "move
     forward" is disabled, and the focus goes to "move backward". */
  await page.keyboard.press("Enter");
  await expect(menu.getByRole("button", { name: "Move Actual (k€) forward" })).toBeDisabled();
  await expect(menu.getByRole("button", { name: "Move Actual (k€) backward" })).toBeFocused();
});

/* ---------------- The download ---------------- */

test("Export downloads shipments.csv, and in it stands the filtered set in the visible order", async ({ page }) => {
  await openExample(page, "export", "download-a-file");
  const table = example(page, "download-a-file");
  await table.getByPlaceholder("Search customer").fill("North");
  await table.getByRole("columnheader", { name: "Parcels" }).getByRole("button", { name: "Parcels", exact: true }).click();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    table.getByRole("button", { name: "Export" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("shipments.csv");

  const text = (await readFile((await download.path())!, "utf8")).replace(/^﻿/, "");
  expect(text.trim().split(/\r?\n/)).toEqual([
    "Shipment,Customer,Parcels,Weight (kg)",
    "FP-1004249,Northbay Books,2,18.4",
    "FP-1004223,Northgate Florists,6,41.25",
  ]);
});

/* ---------------- The error this package exists for ---------------- */

test("reordering in the column menu moves head, body and foot on the screen", async ({ page }) => {
  await openExample(page, "columnmenu", "show-hide-and-arrange");
  const table = example(page, "show-hide-and-arrange");
  const amountHeader = table.getByRole("columnheader", { name: "Actual (k€)" });
  const lineHeader = table.getByRole("columnheader", { name: "Budget (k€)" });
  const amountCell = table.locator("tbody tr").first().getByRole("cell", { name: "138", exact: true });
  const sum = table.locator("tfoot [data-footer='sum']");

  expect(await x(amountHeader)).toBeGreaterThan(await x(lineHeader));

  await table.getByRole("button", { name: "Columns" }).click();
  await page.getByRole("button", { name: "Move Actual (k€) forward" }).click();
  await page.keyboard.press("Escape");

  /* Not only in the model: on the screen, in all three parts. */
  expect(await x(amountHeader)).toBeLessThan(await x(lineHeader));
  expect(Math.abs((await x(amountCell)) - (await x(amountHeader)))).toBeLessThan(1);
  expect(Math.abs((await x(sum)) - (await x(amountHeader)))).toBeLessThan(1);
});

test("dragging an entry by its grip in the column menu reorders the header", async ({ page }) => {
  await openExample(page, "columnmenu", "show-hide-and-arrange");
  const table = example(page, "show-hide-and-arrange");
  const amountHeader = table.getByRole("columnheader", { name: "Actual (k€)" });
  const lineHeader = table.getByRole("columnheader", { name: "Budget (k€)" });
  expect(await x(amountHeader)).toBeGreaterThan(await x(lineHeader));

  await table.getByRole("button", { name: "Columns" }).click();
  const entries = page.getByRole("dialog").locator("li[data-column]");
  const grip = entries.filter({ hasText: "Actual (k€)" }).locator("[data-grip]");
  const target = entries.filter({ hasText: "Budget (k€)" });
  const from = (await grip.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, to.y + 2, { steps: 8 });
  await page.mouse.up();

  expect(await x(amountHeader)).toBeLessThan(await x(lineHeader));
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("a date filter kept in the URL stands, with its rows, after a reload", async ({ page }) => {
  await openExample(page, "view", "keep-the-view-in-the-url");
  const table = example(page, "keep-the-view-in-the-url");
  await expect(table.locator("tbody tr")).toHaveCount(3);

  /* What a filter set by hand leaves in the address: JSON, with the bounds as text. */
  const view = JSON.stringify({ conditions: { due: { from: new Date(2026, 2, 1), to: new Date(2026, 2, 14) } } });
  await page.evaluate((json) => {
    const url = new URL(window.location.href);
    url.searchParams.set("view", json);
    window.history.replaceState(null, "", url);
  }, view);

  for (let round = 0; round < 2; round++) {
    await page.reload();
    await expect(table.locator("tbody tr")).toHaveCount(2);
    await expect(table.locator("tbody")).toContainText("Corrin Travel");
    await expect(table.locator("tbody")).not.toContainText("Fenwright Legal");
    await expect(page.locator("[data-role='url-view']")).toContainText("conditions");
  }
});

/* ---------------- A range of rows marks no text ---------------- */

test("a Shift-click range in the selection column ticks the rows between and leaves no text marked", async ({ page }) => {
  await openExample(page, "selection", "selection");
  const rows = example(page, "selection").locator("tbody tr");
  const box = (n: number) => rows.nth(n).locator("td").first().locator("label");

  await box(0).click();
  await box(4).click({ modifiers: ["Shift"] });

  await expect(example(page, "selection").locator("tbody tr[data-selected]")).toHaveCount(5);
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
});

/* ---------------- The page size's list cuts no option ---------------- */

for (const id of ["page-through-shipments", "fill-a-pane"]) {
  test(`the page size's list shows every size whole beside its check, ${id}`, async ({ page }) => {
    await openExample(page, "pagination", id);
    const field = example(page, id).getByRole("combobox", { name: "Rows per page" });
    const listbox = page.getByRole("listbox", { name: "Rows per page" });
    const count = await field.locator("option").count();
    for (let index = 0; index < count; index++) {
      await field.click();
      await listbox.getByRole("option").nth(index).click();
      await expect(listbox).toBeHidden();
      await field.click();
      await expect(listbox.getByRole("option").nth(index)).toHaveAttribute("aria-selected", "true");
      await expect(listbox.locator("svg")).toHaveCount(1);
      const cut = await listbox.getByRole("option").evaluateAll((options) =>
        options.filter((option) => option.firstElementChild!.scrollWidth > option.firstElementChild!.clientWidth).map((option) => option.textContent),
      );
      expect(cut).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(listbox).toBeHidden();
    }
  });
}

/* ---------------- Actions wider than their card wrap in its head ---------------- */

test("a card's head wraps actions that are wider than the card", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await openExample(page, "first-table", "search-and-page-from-a-header-of-your-own");
  const stage = example(page, "search-and-page-from-a-header-of-your-own");
  const card = (await stage.locator("section").first().boundingBox())!;
  const button = (await stage.getByRole("button", { name: "Show all" }).boundingBox())!;
  expect(button.x + button.width).toBeLessThanOrEqual(card.x + card.width);
});

/* ---------------- The head's two buttons keep to themselves ---------------- */

test("a sort button ends where its filter button begins", async ({ page }) => {
  await openExample(page, "filter", "list-filter");
  const overlaps = await example(page, "list-filter").locator("thead th").evaluateAll((heads) =>
    heads.flatMap((head) => {
      const [sort, filter] = [...head.querySelectorAll("button")];
      return filter ? [sort!.getBoundingClientRect().right - filter.getBoundingClientRect().left] : [];
    }),
  );
  expect(overlaps.length).toBeGreaterThan(0);
  for (const by of overlaps) expect(by).toBeLessThanOrEqual(0.5);
});
