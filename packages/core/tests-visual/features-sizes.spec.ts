/* Sizes (control-sizes, ADR-0041): what jsdom cannot see - a field's width
   in a real layout. Measured on the Sizes page, at the widths a person meets:
   a phone at 320 px, the desktop at 1280.

   The promises: a field fills the place that gives it a width; in a row it is
   its natural width and holds still whatever it shows - chips, an option, a
   message under it; `chars` fixes it; it is never wider than its place; one
   size for a place reaches every control in it and stops at a dialog. The
   segmented control and the grid's column widths keep the same promises on
   their own pages. */

import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { openExample, standstill } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Behaviour tests only once (light)");

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-03-17T10:30:00"));
});

const box = async (locator: Locator) => {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error("not laid out");
  return rect;
};

const example = (page: Page, id: string) => page.locator(`[data-example="${id}"]`);

test("A field fills the place that gives it a width", async ({ page }) => {
  await openExample(page, "sizes", "fill-the-place");
  const stage = example(page, "fill-the-place");
  const first = await box(stage.getByLabel("First name"));
  const last = await box(stage.getByLabel("Last name"));
  // The ref and the label reach the control; the field is its wrapper.
  const service = await box(stage.getByLabel("Delivery service").locator(".."));
  const note = await box(stage.getByLabel("Note for the driver").locator(".."));
  // Two equal grid cells, and the full column below them.
  expect(Math.abs(first.width - last.width)).toBeLessThanOrEqual(1);
  expect(service.width).toBeGreaterThan(first.width * 2);
  expect(Math.abs(note.width - service.width)).toBeLessThanOrEqual(1);
});

test("A multiselect holds still while values are chosen and removed", async ({ page }) => {
  await openExample(page, "sizes", "a-row-that-holds-still");
  const stage = example(page, "a-row-that-holds-still");
  const field = stage.getByRole("button", { name: "Carriers", exact: true }).locator("..");
  const range = stage.getByRole("button", { name: "Shipped", exact: true });
  const before = await box(field);
  const rangeBefore = await box(range);

  await field.locator("[aria-haspopup]").click();
  /* The panel stands with the page: a click while it still scales in makes
     Playwright scroll the option into view, and the page with it. */
  await standstill(page);
  const panel = page.getByRole("dialog");
  for (const carrier of ["Ferrow Parcel", "Ringway", "Fernby Freight", "Oakmere Cargo", "Pellow"]) {
    await panel.getByText(carrier, { exact: true }).click();
  }
  await page.keyboard.press("Escape");
  await expect(stage.getByText(/carriers: 8 chosen/)).toBeVisible();
  expect(await box(field)).toEqual(before);
  expect(await box(range)).toEqual(rangeBefore);
  // What does not fit stands as "+N".
  await expect(field.getByRole("button", { name: /Manage all 8 selected/ })).toBeVisible();

  // Removed down to none: the placeholder stands in the same width.
  for (let i = 0; i < 8; i++) await field.locator("[data-value]").first().click();
  await expect(stage.getByText("Every carrier")).toBeVisible();
  expect(await box(field)).toEqual(before);
  expect(await box(range)).toEqual(rangeBefore);
  // Its cross is counted in the width: it comes with the first value and
  // goes with all of them, and nothing moves. The panel may scroll the page,
  // so the row is compared across, not down.
  const across = async (locator: Locator) => {
    const { x, width } = await box(locator);
    return { x, width };
  };
  await field.locator("[aria-haspopup]").click();
  await panel.getByText("Northline", { exact: true }).click();
  await page.keyboard.press("Escape");
  const clear = field.getByRole("button", { name: "Clear selection" });
  await expect(clear).toBeVisible();
  expect(await across(field)).toEqual({ x: before.x, width: before.width });
  await clear.click();
  await expect(stage.getByText("Every carrier")).toBeVisible();
  expect(await across(field)).toEqual({ x: before.x, width: before.width });
  expect(await across(range)).toEqual({ x: rangeBefore.x, width: rangeBefore.width });
});

test("A select is as wide as its natural width, not as its longest option", async ({ page }) => {
  await openExample(page, "sizes", "a-row-that-holds-still");
  const stage = example(page, "a-row-that-holds-still");
  const status = stage.getByLabel("Status");
  const before = await box(status);
  await status.selectOption("Held at customs until the papers of origin are checked");
  expect(await box(status)).toEqual(before);
  // Sixteen characters, not the fifty of the long option.
  expect(before.width).toBeLessThan(260);
  // A search field beside it writes, and its cross comes: nothing moves.
  const search = stage.getByLabel("Search shipments");
  const searchBefore = await box(search.locator(".."));
  await search.fill("Hamburg");
  await expect(stage.getByRole("button", { name: "Clear input" })).toBeVisible();
  expect(await box(search.locator(".."))).toEqual(searchBefore);
  expect(await box(status)).toEqual(before);
});

test("A select's list is as wide as its field, wider for a long option, and never leaves the window", async ({ page }) => {
  await openExample(page, "sizes", "a-row-that-holds-still");
  const status = example(page, "a-row-that-holds-still").getByLabel("Status");
  const list = page.getByRole("listbox", { name: "Status" });
  const long = list.getByRole("option", { name: "Held at customs until the papers of origin are checked" });
  await status.selectOption("Held at customs until the papers of origin are checked");
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await status.click();
    await expect(long.locator("svg")).toBeVisible();
    const panel = list.locator("..");
    await panel.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
    const rect = await box(panel);
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(width);
    expect(rect.width).toBeGreaterThanOrEqual(Math.floor((await box(status)).width));
    const cut = await long.evaluate((option) => option.firstElementChild!.scrollWidth > option.firstElementChild!.clientWidth);
    if (width === 1280) expect(cut).toBe(false);
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
  }
});

test("chars fixes a field at the width of its value", async ({ page }) => {
  await openExample(page, "sizes", "sized-to-the-value");
  const stage = example(page, "sized-to-the-value");
  const postcode = stage.getByLabel("Postcode");
  const city = stage.getByLabel("City");
  const iban = stage.getByLabel("IBAN");
  const postcodeWidth = (await box(postcode.locator(".."))).width;
  // Five characters and the padding: narrower than the twenty of the city.
  expect(postcodeWidth).toBeLessThan((await box(city.locator(".."))).width / 2);
  // The values fit whole: no field cuts its own value.
  for (const field of [postcode, iban]) {
    const cut = await field.evaluate((element: HTMLInputElement) => element.scrollWidth > element.clientWidth);
    expect(cut).toBe(false);
  }
});

/* The field's own markup, cloned beside it with a count as `chars` would hand
   it in (lib/extent.ts): the stylesheet's arithmetic measured on the real
   classes, without a second example on the page. */
const widthAt = (field: Locator, count: number) =>
  field.evaluate((element, chars) => {
    const clone = element.cloneNode(true) as HTMLElement;
    clone.style.setProperty("--_chars", String(chars));
    clone.style.inlineSize = "fit-content";
    element.after(clone);
    const width = clone.getBoundingClientRect().width;
    clone.remove();
    return width;
  }, count);

test("chars at the default count is the natural width, and every character counts", async ({ page }) => {
  await openExample(page, "sizes", "a-row-that-holds-still");
  const stage = example(page, "a-row-that-holds-still");
  // Twenty for each: one count for every field that shows text.
  for (const [field, natural] of [
    [stage.getByLabel("Search shipments").locator(".."), 20],
    [stage.getByLabel("Status").locator(".."), 20],
    [stage.getByRole("button", { name: "Carriers", exact: true }).locator(".."), 20],
  ] as const) {
    const width = (await box(field)).width;
    expect(Math.abs((await widthAt(field, natural)) - width)).toBeLessThanOrEqual(0.5);
  }

  await openExample(page, "sizes", "sized-to-the-value");
  const postcode = example(page, "sized-to-the-value").getByLabel("Postcode").locator("..");
  const five = (await box(postcode)).width;
  const ten = await widthAt(postcode, 10);
  // Five characters more are five `ch` of the field's own type wider.
  const ch = await postcode.evaluate((element) => {
    const probe = document.createElement("span");
    probe.style.cssText = "display:inline-block;inline-size:1ch";
    element.append(probe);
    const width = probe.getBoundingClientRect().width;
    probe.remove();
    return width;
  });
  expect(Math.abs(ten - five - 5 * ch)).toBeLessThanOrEqual(0.5);
});

test("A multiselect holds still in a column too", async ({ page }) => {
  await openExample(page, "sizes", "narrow-places");
  const field = example(page, "narrow-places").locator(".exampleStage [aria-haspopup]").last().locator("..");
  const before = await box(field);
  await field.locator("[aria-haspopup]").click();
  /* The panel stands with the page: a click while it still scales in makes
     Playwright scroll the option into view, and the page with it. */
  await standstill(page);
  const panel = page.getByRole("dialog");
  for (const person of ["Ada Okafor", "Jun Park"]) await panel.getByText(person, { exact: true }).click();
  await page.keyboard.press("Escape");
  expect(await box(field)).toEqual(before);
  for (let i = 0; i < 4; i++) await field.locator("[data-value]").first().click();
  expect(await box(field)).toEqual(before);
});

test("A message under a field in a row wraps there and moves nothing", async ({ page }) => {
  await openExample(page, "sizes", "sized-to-the-value");
  const stage = example(page, "sized-to-the-value");
  const postcode = stage.getByLabel("Postcode");
  const city = stage.getByLabel("City");
  const field = await box(postcode.locator(".."));
  const cityBefore = await box(city.locator(".."));
  await postcode.fill("204");
  await expect(stage.getByText("Five digits.")).toBeVisible();
  expect(await box(postcode.locator(".."))).toEqual(field);
  expect(await box(city.locator(".."))).toEqual(cityBefore);
});

test("A date picker without chars shows its whole date", async ({ page }) => {
  await openExample(page, "sizes", "sized-to-the-value");
  // The trigger is named by its FormField's label; its first child is the value.
  const value = example(page, "sized-to-the-value").getByRole("button", { name: "Due" });
  const cut = await value.evaluate((trigger) => {
    const text = trigger.firstElementChild as HTMLElement;
    return text.scrollWidth > text.clientWidth;
  });
  expect(cut).toBe(false);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 320, height: 800 } });

  test("no field is wider than its place, and the page does not scroll sideways", { tag: "@quick" }, async ({ page }) => {
    for (const id of ["narrow-places", "a-row-that-holds-still", "sized-to-the-value", "one-size-for-a-place", "a-row-of-fields"]) {
      await openExample(page, "sizes", id);
      const stage = example(page, id);
      const stageBox = await box(stage);
      const fields = stage.locator("input, select, textarea, [aria-haspopup]");
      for (let i = 0; i < (await fields.count()); i++) {
        const field = fields.nth(i);
        if (!(await field.isVisible())) continue;
        const rect = await box(field);
        expect(rect.x + rect.width, `${id} #${i}`).toBeLessThanOrEqual(stageBox.x + stageBox.width + 0.5);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  });

  test("a range too long for the place takes a second line and loses nothing", async ({ page }) => {
    await openExample(page, "sizes", "narrow-places");
    const slot = example(page, "narrow-places").getByRole("button", { name: "Window" });
    const [lines, cut] = await slot.evaluate((trigger) => {
      const text = trigger.firstElementChild as HTMLElement;
      const range = document.createRange();
      range.selectNodeContents(text);
      const tops = new Set(Array.from(range.getClientRects(), (rect) => Math.round(rect.top)));
      return [tops.size, text.scrollWidth - text.clientWidth];
    });
    expect(lines).toBe(2);
    expect(cut).toBeLessThanOrEqual(0);
  });

  test("a segmented control too wide for the place ends its words in an ellipsis", async ({ page }) => {
    await openExample(page, "segmentedcontrol", "long-words-in-a-narrow-place");
    const stage = example(page, "long-words-in-a-narrow-place");
    const control = stage.getByRole("radiogroup");
    const room = await box(stage);
    const rect = await box(control);
    expect(rect.x + rect.width).toBeLessThanOrEqual(room.x + room.width + 0.5);
    const cut = await control.getByText("Cleaned and validated readings", { exact: true }).evaluate(
      (word) => word.scrollWidth > word.clientWidth && getComputedStyle(word).textOverflow === "ellipsis",
    );
    expect(cut).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
});

test("One size for a place reaches every control, and a dialog keeps its own", async ({ page }) => {
  await openExample(page, "sizes", "one-size-for-a-place");
  const stage = example(page, "one-size-for-a-place");
  /* A token in rem, resolved to the pixels a control takes. */
  const token = (name: string) => page.evaluate((n) => { const p = document.createElement("div"); p.style.height = `var(${n})`; document.body.append(p); const h = p.offsetHeight; p.remove(); return h; }, name);
  const small = await token("--u-control-height-sm");
  const regular = await token("--u-control-height");
  /* The layout height, which a dialog's entering scale does not touch. */
  const height = (locator: Locator) => locator.evaluate((element) => (element as HTMLElement).offsetHeight);
  for (const control of [
    stage.getByLabel("Search tickets").locator(".."),
    stage.getByLabel("Team"),
    stage.getByRole("button", { name: "Opened on", exact: true }),
    stage.getByRole("button", { name: "Open", exact: true }),
    stage.getByRole("button", { name: "New ticket" }),
  ]) {
    expect(await height(control)).toBe(small);
  }
  await stage.getByRole("button", { name: "New ticket" }).click();
  const save = page.getByRole("dialog").getByRole("button", { name: "Save" });
  await expect(save).toBeVisible();
  expect(await height(save)).toBe(regular);
});

test("Every control in a row of fields stands on the select's line", async ({ page }) => {
  await openExample(page, "sizes", "a-row-of-fields");
  const stage = example(page, "a-row-of-fields");
  const middle = async (locator: Locator) => {
    const rect = await box(locator);
    return rect.y + rect.height / 2;
  };
  for (const name of ["Medium", "Small"]) {
    const row = stage.getByRole("group", { name });
    const line = await middle(row.getByLabel("Caster"));
    // A word's own line: the box of its label, one line tall.
    for (const word of ["Raw", "Measured", "Show archived", "Live"]) {
      const words = row.getByText(word, { exact: true });
      expect(Math.abs((await middle(words)) - line), `${name}: ${word}`).toBeLessThanOrEqual(1);
    }
  }
});

/* Inset by default (segmented-control-inset), as a field on request: either
   drawing has the select's box and its words on the select's line. */
for (const [pageId, exampleId] of [
  ["sizes", "a-row-of-fields"],
  ["segmentedcontrol", "drawn-as-a-field"],
] as const) {
  test(`A segmented control stands in the row, and holds still while it is switched (${exampleId})`, async ({ page }) => {
    await openExample(page, pageId, exampleId);
    for (const name of ["Medium", "Small"]) {
      const row = example(page, exampleId).getByRole("group", { name });
      const select = await box(row.getByLabel("Caster"));
      const control = row.getByRole("radiogroup", { name: "Values" });
      const before = await box(control);
      // The same box as the select's, top and bottom.
      expect(Math.abs(before.y - select.y), `${name}: top`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(before.height - select.height), `${name}: height`).toBeLessThanOrEqual(0.5);
      // The input lies over its whole segment: a click anywhere on it lands there.
      const forecast = control.getByRole("radio", { name: "Forecast" });
      await forecast.click();
      await expect(forecast).toBeChecked();
      expect(await box(control)).toEqual(before);
      // Its words on the select's line.
      const middle = (rect: { y: number; height: number }) => rect.y + rect.height / 2;
      const line = middle(await box(row.getByLabel("Caster")));
      for (const word of ["Measured", "Forecast"]) {
        expect(Math.abs(middle(await box(row.getByText(word, { exact: true }))) - line), `${name}: ${word}`).toBeLessThanOrEqual(1);
      }
    }
  });
}

test("A checkbox or switch outside a field keeps its own height", async ({ page }) => {
  // Outside a field they stand in lists, where a control's height would spread them apart.
  const height = async (locator: Locator) => (await box(locator)).height;
  await openExample(page, "checkbox", "select-all-with-a-mixed-state");
  expect(await height(page.getByText("Maya Lindgren", { exact: true }).locator(".."))).toBeLessThan(20);
  await openExample(page, "switch", "settings-of-a-service");
  expect(await height(page.getByRole("switch").first().locator(".."))).toBeLessThan(20);
});

/* `fill` - the control takes its place's width,
   its segments share it equally, and the choice moves nothing. */
for (const width of [1280, 320]) {
  test(`A filling segmented control takes its place and shares it equally (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openExample(page, "segmentedcontrol", "a-theme-switch");
    const control = example(page, "a-theme-switch").getByRole("radiogroup", { name: "Theme" });
    const place = await control.evaluate((element) => element.parentElement!.getBoundingClientRect().width);
    const before = await box(control);
    expect(Math.abs(before.width - place)).toBeLessThanOrEqual(0.5);
    const widths: number[] = [];
    for (const name of ["Light", "Dark", "System"]) {
      const segment = await box(control.getByRole("radio", { name }));
      widths.push(segment.width);
      // Icon and word stand in the middle of their segment.
      const word = await box(control.getByText(name, { exact: true }));
      const icon = await box(control.getByRole("radio", { name }).locator("+ * svg"));
      const left = icon.x;
      const right = word.x + word.width;
      expect(Math.abs((left + right) / 2 - (segment.x + segment.width / 2)), name).toBeLessThanOrEqual(1);
    }
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
    await control.getByRole("radio", { name: "Dark" }).click();
    expect(await box(control)).toEqual(before);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

/* An icon stands on its word's line, at the size
   the control gives it, and stays whole where the word gives way. */
test("A segment's icon stands on its word's line and stays whole in a narrow place", async ({ page }) => {
  await openExample(page, "segmentedcontrol", "a-theme-switch");
  const control = example(page, "a-theme-switch").getByRole("radiogroup", { name: "Theme" });
  const size = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return Number.parseFloat(root.getPropertyValue("--u-icon-size")) * Number.parseFloat(root.fontSize);
  });
  const icon = control.getByRole("radio", { name: "System" }).locator("+ * svg");
  const word = control.getByText("System", { exact: true });
  const middle = (rect: { y: number; height: number }) => rect.y + rect.height / 2;
  expect(Math.abs(middle(await box(icon)) - middle(await box(word)))).toBeLessThanOrEqual(1);
  expect((await box(icon)).width).toBe(size);
  // Squeezed to 160 px, the word ends in an ellipsis and the icon keeps its size.
  await control.evaluate((element) => ((element.parentElement as HTMLElement).style.width = "160px"));
  expect((await box(icon)).width).toBe(size);
  expect(await word.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
});

/* The inset drawing is a control's height at
   either size, its padding inside it - so it lines up with a field. */
test("An inset segmented control is as tall as a field, at either size", async ({ page }) => {
  await openExample(page, "segmentedcontrol", "a-theme-switch");
  const token = (name: string) => page.evaluate((n) => { const p = document.createElement("div"); p.style.height = `var(${n})`; document.body.append(p); const h = p.offsetHeight; p.remove(); return h; }, name);
  const control = example(page, "a-theme-switch").getByRole("radiogroup", { name: "Theme" });
  const height = () => control.evaluate((element) => (element as HTMLElement).offsetHeight);
  expect(await height()).toBe(await token("--u-control-height"));
  // The chosen segment is a surface of its own, lifted out of the track.
  const chosen = control.getByRole("radio", { name: "System" }).locator("..");
  expect(await chosen.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe("none");
  expect((await box(chosen)).height).toBeLessThan(await height());

  const configurator = page.locator('[data-configurator="segmentedcontrol"]');
  await configurator.getByRole("radiogroup", { name: "variant" }).getByText("inset", { exact: true }).click();
  await configurator.getByRole("radiogroup", { name: "size" }).getByText("sm", { exact: true }).click();
  const staged = configurator.locator(".exampleStage").getByRole("radiogroup");
  expect(await staged.evaluate((element) => (element as HTMLElement).offsetHeight)).toBe(await token("--u-control-height-sm"));
});

/* A grid of its own widths - a number is a column that
   holds its width, "fill" takes the rest and is never widened by what it shows. */
for (const width of [1280, 320]) {
  test(`A grid column of a number holds its width, and "fill" takes the rest (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openExample(page, "stack-and-grid", "columns-of-their-own-widths");
    const stage = example(page, "columns-of-their-own-widths");
    const label = stage.getByText("Owner", { exact: true });
    const value = stage.getByText("Rafael Ortiz", { exact: true });
    const grid = label.locator("..");
    const gap = await grid.evaluate((element) => Number.parseFloat(getComputedStyle(element).columnGap));
    const measure = async (cell: Locator) => {
      const [labelBox, valueBox, gridBox] = [await box(label), await box(cell), await box(grid)];
      expect(Math.abs(labelBox.width - 140)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(valueBox.x - (labelBox.x + labelBox.width + gap))).toBeLessThanOrEqual(0.5);
      expect(Math.abs(valueBox.x + valueBox.width - (gridBox.x + gridBox.width))).toBeLessThanOrEqual(0.5);
      // Every value, the one that wraps included, ends on the grid's edge.
      const cells = grid.locator(":scope > *");
      for (let i = 1; i < (await cells.count()); i += 2) {
        const valueCell = await box(cells.nth(i));
        expect(valueCell.x + valueCell.width, `value ${i}`).toBeLessThanOrEqual(gridBox.x + gridBox.width + 0.5);
      }
    };
    await measure(value);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    // A value without a place to break does not widen its column.
    const long = "R".repeat(120);
    await value.evaluate((element, text) => (element.textContent = text), long);
    await measure(stage.getByText(long, { exact: true }));
  });
}

/* Under a finger the `md` control stays 32 px (ADR-0079), `sm` stays 26, and the
   same page without touch is as it was. */
const sizesPage = async (page: Page) => {
  await openExample(page, "sizes", "one-size-for-a-place");
  const stage = example(page, "one-size-for-a-place");
  const height = (locator: Locator) => locator.evaluate((element) => (element as HTMLElement).offsetHeight);
  const small = [
    stage.getByLabel("Search tickets").locator(".."),
    stage.getByLabel("Team"),
    stage.getByRole("button", { name: "Opened on", exact: true }),
    stage.getByRole("button", { name: "Open", exact: true }),
    stage.getByRole("button", { name: "New ticket" }),
  ];
  const heights = await Promise.all(small.map(height));
  await stage.getByRole("button", { name: "New ticket" }).click();
  const save = page.getByRole("dialog").getByRole("button", { name: "Save" });
  await expect(save).toBeVisible();
  return { small: heights, save: await height(save) };
};

test.describe("under a finger", () => {
  test.use({ hasTouch: true });

  test("a md control stays 32 px and a sm control 26", async ({ page }) => {
    const { small, save } = await sizesPage(page);
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    expect(small).toEqual([26, 26, 26, 26, 26]);
    expect(save).toBe(32);
  });
});

test("without touch a md control stays 32 and a sm control 26", async ({ page }) => {
  const { small, save } = await sizesPage(page);
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(false);
  expect(small).toEqual([26, 26, 26, 26, 26]);
  expect(save).toBe(32);
});

/* The word of a tight share is cut only where no air is left to give. */
test("A filling segmented control shows its words whole on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openExample(page, "segmentedcontrol", "a-theme-switch");
  for (const name of ["Light", "Dark", "System"]) {
    const word = example(page, "a-theme-switch").getByRole("radiogroup").getByText(name, { exact: true });
    expect(await word.evaluate((element) => element.scrollWidth > element.clientWidth), name).toBe(false);
  }
});

test("A bar with a search keeps its fields on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await openExample(page, "sizes", "a-bar-with-a-search");
  const stage = example(page, "a-bar-with-a-search");
  for (const field of [stage.getByLabel("Search"), stage.getByLabel("Status"), stage.getByLabel("Region")]) {
    const rect = await box(field);
    expect(rect.width).toBeGreaterThan(80);
    expect(rect.x + rect.width).toBeLessThanOrEqual(320);
  }
});

test("A small checkbox's label takes the small type, as a switch's and a radio's do", { tag: "@quick" }, async ({ page }) => {
  const size = (locator: Locator) => locator.evaluate((node) => getComputedStyle(node).fontSize);
  await openExample(page, "sizes", "a-row-of-fields");
  const row = example(page, "a-row-of-fields").getByRole("group", { name: "Small" });
  for (const word of ["Show archived", "Raw", "Live"]) expect(await size(row.getByText(word, { exact: true })), word).toBe("11px");

  await openExample(page, "checkbox", "states");
  const own = example(page, "states").getByText("Small, for a dense list", { exact: true });
  expect(await size(own)).toBe("11px");
});

test.describe("under a finger", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("A small switch without a label is hit on 24 px and drawn as small as ever", async ({ page }) => {
    await openExample(page, "switch", "states-and-sizes");
    const input = example(page, "states-and-sizes").getByRole("switch").nth(4);
    await input.evaluate((node) => node.parentElement!.lastElementChild!.remove());
    const hit = await box(input);
    expect(hit.width).toBeGreaterThanOrEqual(24);
    expect(hit.height).toBeGreaterThanOrEqual(24);
    expect((await box(input.locator("~ span").first())).width).toBe(22);
  });
});
