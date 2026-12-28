/* A keystroke goes into the record and field it was meant for, while the data move - typed with real keys. */

import { test, expect, type Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";

const fixture = fixtures(import.meta.url);

test.skip(({ colorScheme }) => colorScheme === "dark", "Behaviour only once (light)");

let open: Awaited<ReturnType<typeof fixture>>;
test.beforeAll(async () => {
  test.setTimeout(120_000);
  open = await fixture("typing");
});

const log = (page: Page) => page.evaluate(() => window.log);
const focusCell = async (page: Page, id: string, column: string) => {
  await page.waitForFunction(([i, c]) => (window.focusCell?.(i!, c!), !!window.focusCell), [id, column]);
  await expect(page.locator("td:focus, th:focus")).toBeVisible();
};
const cell = (page: Page, id: string, column: number) => page.locator(`tr[data-motion="${id}"] > *`).nth(column);
const frames = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
const focusedRow = (page: Page) => page.evaluate(() => document.activeElement!.closest("tr")?.dataset.motion);

/* In ticks: Firefox takes a single one no further than a page. */
const wheelAway = async (page: Page) => {
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 200);
};

for (const delay of [0, 30, 100]) {
  test(`entry down a column while the server reloads after every save, ${delay} ms a key`, { tag: "@quick" }, async ({ page }) => {
    await open(page, "?case=server");
    await focusCell(page, "R1", "qty");
    for (const value of ["11", "22", "33", "44", "55"]) {
      await page.keyboard.type(value, { delay });
      await page.keyboard.press("Enter", { delay });
    }
    await expect.poll(() => log(page)).toEqual([11, 22, 33, 44, 55].map((v, i) => [`R${i + 1}`, "qty", v]));
    for (const [i, v] of [11, 22, 33, 44, 55].entries()) await expect(cell(page, `R${i + 1}`, 2)).toHaveText(String(v));
  });

  for (const mode of ["", "&row"]) {
    test(`typing into a row that is re-sorted out of the window every 100 ms, ${delay} ms a key${mode}`, { tag: "@quick" }, async ({ page }) => {
      await open(page, `?case=virtual${mode}`);
      await cell(page, "R3", 1).click();
      await page.keyboard.press("ControlOrMeta+a");
      await page.evaluate(() => {
        let tick = 0;
        (window as unknown as { timer: number }).timer = window.setInterval(() => window.move("R3", tick++ % 2 ? 25 : 2995), 100);
      });
      await page.keyboard.type("a long comment typed", { delay });
      await page.evaluate(() => clearInterval((window as unknown as { timer: number }).timer));
      await page.keyboard.press("Enter");
      const value = "a long comment typed";
      await expect.poll(() => log(page)).toEqual([mode ? ["R3", { name: value }] : ["R3", "name", value]]);
    });
  }

  test(`a cell the focus only rests on is not followed when it is re-sorted, ${delay} ms a key`, { tag: "@quick" }, async ({ page }) => {
    await open(page, "?case=virtual");
    await cell(page, "R3", 1).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("half", { delay });
    await page.mouse.move(300, 150);
    await wheelAway(page);
    await expect.poll(() => focusedRow(page)).not.toBe("R3");
    await expect.poll(() => log(page)).toEqual([["R3", "name", "half"]]);
    const rested = (await focusedRow(page))!;
    await page.evaluate((id) => window.move(id, 2505), rested);
    await page.keyboard.type(" done", { delay });
    await page.keyboard.press("Enter");
    await frames(page);
    expect(await log(page)).toEqual([["R3", "name", "half"]]);
    expect(await focusedRow(page)).not.toBe(rested);
  });

  for (const [query, keys, value] of [
    ["", "-5", -5],
    ["", ".5", 0.5],
    ["", "+5", 5],
    ["", "-.5", -0.5],
    ["", "x7", 7],
    ["?de", "-5", -5],
    ["?de", ",5", 0.5],
    ["?de", "+5", 5],
    ["?row", "-5", -5],
  ] as const) {
    test(`typed over a number while another row updates: ${keys} ${query}, ${delay} ms a key`, { tag: "@quick" }, async ({ page }) => {
      await open(page, query);
      await focusCell(page, "R3", "qty");
      await page.evaluate(() => {
        let n = 0;
        window.setInterval(() => window.patch("R5", { qty: ++n }), 50);
      });
      await page.keyboard.type(keys, { delay });
      await page.keyboard.press("Enter");
      await expect.poll(() => log(page)).toEqual([query === "?row" ? ["R3", { qty: value }] : ["R3", "qty", value]]);
    });
  }
}

for (const mode of ["", "&row"] as const) {
  test(`a click puts the caret where it was, and marks nothing ${mode}`, { tag: "@quick" }, async ({ page }) => {
    await open(page, `?case=plain${mode}`);
    for (const [column, before] of [[1, "na"], [2, "3"]] as const) {
      /* Where the text of the cell ends after `before`: the place a person aims at. */
      const point = await cell(page, "R3", column).evaluate((td, n) => {
        const walker = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        range.setStart(walker.nextNode()!, 0);
        range.setEnd(walker.currentNode, n);
        const box = range.getBoundingClientRect();
        return { x: box.right, y: box.top + box.height / 2 };
      }, before.length);
      await page.mouse.click(point.x, point.y);
      const field = page.locator("td input:focus");
      expect(await field.evaluate((i: HTMLInputElement) => [i.selectionStart, i.selectionEnd])).toEqual([before.length, before.length]);
      await page.keyboard.press("Escape");
    }
  });
}

/* The cell writes "3,000.50" over a field that holds "3,000.5": the caret goes behind as many of the field's own characters. */
for (const [query, before] of [["", "3,00"], ["&de", "3.00"]] as const) {
  test(`a click in a number written with a group separator puts the caret at that digit ${query}`, { tag: "@quick" }, async ({ page }) => {
    await open(page, `?case=plain&formatted${query}`);
    const point = await cell(page, "R3", 2).evaluate((td, n) => {
      const walker = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      range.setStart(walker.nextNode()!, 0);
      range.setEnd(walker.currentNode, n);
      const box = range.getBoundingClientRect();
      return { x: box.right, y: box.top + box.height / 2 };
    }, before.length);
    await page.mouse.click(point.x, point.y);
    expect(await page.locator("td input:focus").evaluate((i: HTMLInputElement) => i.selectionStart)).toBe(before.length);
  });
}

for (const [column, name] of [[3, "Apply"], [4, "day"]] as const) {
  test(`Enter in the picker's panel commits and goes one row down, by ${name}`, { tag: "@quick" }, async ({ page }) => {
    await open(page, "?case=plain");
    await focusCell(page, "R3", column === 3 ? "at" : "day");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    if (name === "Apply") {
      await page.getByRole("button", { name: "Apply" }).focus();
      await page.keyboard.press("Enter");
    }
    await expect.poll(() => focusedRow(page)).toBe("R4");
    expect(await log(page)).toHaveLength(1);
    await expect(cell(page, "R4", column)).toBeFocused();
  });
}

/* Enter goes to the row that stood below when it was pressed, wherever a report puts the edited one. */
for (const delay of [0, 30]) {
  test(`Enter goes below in a virtual table although the report re-sorts the row away, ${delay} ms a key`, { tag: "@quick" }, async ({ page }) => {
    await open(page, "?case=virtual");
    await focusCell(page, "R3", "qty");
    await page.keyboard.type("2995", { delay });
    await page.keyboard.press("Enter", { delay });
    await expect.poll(() => focusedRow(page)).toBe("R4");
    await page.keyboard.type("2996", { delay });
    await page.keyboard.press("Enter", { delay });
    await expect.poll(() => focusedRow(page)).toBe("R5");
    await expect(page.locator("td:focus")).toBeInViewport();
    await page.keyboard.press("Shift+Enter");
    await expect(page.locator("td input:focus")).toBeVisible();
    await page.keyboard.press("Shift+Enter");
    await expect.poll(() => focusedRow(page)).toBe("R2");
    expect(await log(page)).toEqual([
      ["R3", "qty", 2995],
      ["R4", "qty", 2996],
    ]);
  });
}

test("a sign alone, a letter alone: nothing is reported over a number", { tag: "@quick" }, async ({ page }) => {
  await open(page);
  await focusCell(page, "R3", "qty");
  await page.keyboard.type("x");
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await page.keyboard.type("-");
  await expect(page.getByRole("textbox")).toHaveValue("-");
  await page.keyboard.press("Enter");
  expect(await log(page)).toEqual([]);
  await expect(cell(page, "R3", 2)).toHaveText("30");
});

test("an invalid draft scrolled out of a virtual window: a click elsewhere scrolls back to it, and no key drops it", { tag: "@quick" }, async ({ page }) => {
  for (const mode of ["", "&row"]) {
    await open(page, `?case=virtual&validate${mode}`);
    await cell(page, "R3", 1).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("a");
    await page.mouse.move(300, 150);
    await wheelAway(page);
    await expect(page.locator('tr[data-motion="R3"]')).toHaveCount(0);
    await page.locator("tbody tr[data-motion]").nth(6).locator("td").first().click();
    await expect(page.locator('tr[data-motion="R3"] input').first()).toBeFocused();
    await page.keyboard.type("b");
    await page.keyboard.press("Escape");
    expect(await log(page)).toEqual([]);
  }
});

for (const query of ["", "&de"]) {
  test(`a row draft whose row left the page says so under the head, with Save and Discard ${query}`, { tag: "@quick" }, async ({ page }) => {
    const [save, discard] = query ? ["Speichern", "Verwerfen"] : ["Save", "Discard"];
    await page.setViewportSize({ width: 360, height: 700 });
    await open(page, `?case=pages&row&validate${query}`);
    await cell(page, "R2", 1).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("z");
    await page.getByRole("columnheader", { name: /Quantity/ }).getByRole("button").first().click();
    await page.getByRole("columnheader", { name: /Quantity/ }).getByRole("button").first().click();
    await expect(page.locator('tr[data-motion="R2"]')).toHaveCount(0);
    const line = page.locator("tbody").first();
    const button = line.getByRole("button", { name: save, exact: true });
    await expect(button).toBeInViewport();
    const head = (await page.locator("thead").boundingBox())!;
    const box = (await line.boundingBox())!;
    expect(Math.abs(box.y - head.y - head.height)).toBeLessThan(2);
    await expect(line.getByRole("button", { name: discard, exact: true })).toBeInViewport();
    await button.click();
    await expect(line).toContainText("Name: Too short");
    await line.getByRole("button", { name: discard, exact: true }).click();
    await expect(line.getByRole("button", { name: discard, exact: true })).toHaveCount(0);
    expect(await log(page)).toEqual([]);
  });
}

test("a time typed into a date-time cell is reported on a click elsewhere, Escape in the panel drops it", { tag: "@quick" }, async ({ page }) => {
  await open(page);
  const set = async () => {
    await cell(page, "R2", 3).click();
    await page.getByRole("spinbutton", { name: "Hour" }).click();
    await page.keyboard.type("11");
  };
  await set();
  await page.keyboard.press("Escape");
  await cell(page, "R4", 0).click();
  await frames(page);
  expect(await log(page)).toEqual([]);
  await set();
  await cell(page, "R4", 0).click();
  await expect.poll(async () => (await log(page)).map(([id, column, v]) => [id, column, new Date(v as string).getHours()])).toEqual([["R2", "at", 11]]);
});

test("a date typed into a date cell is reported on a click elsewhere", { tag: "@quick" }, async ({ page }) => {
  await open(page);
  await cell(page, "R2", 4).click();
  await page.getByRole("textbox").click();
  await page.keyboard.type("05/03/2026");
  await cell(page, "R4", 0).click();
  await expect.poll(async () => (await log(page)).map(([id, column, v]) => [id, column, new Date(v as string).getDate()])).toEqual([["R2", "day", 5]]);
});

test("a number the field cannot read is not reported, and empties nothing", { tag: "@quick" }, async ({ page }) => {
  await open(page);
  await focusCell(page, "R3", "qty");
  await page.keyboard.type("1.2.3");
  await page.keyboard.press("Enter");
  await frames(page);
  expect(await log(page)).toEqual([]);
  await expect(cell(page, "R3", 2)).toHaveText("30");
});
