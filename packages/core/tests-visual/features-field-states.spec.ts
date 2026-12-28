/* The fields where the content, the place or a surrounding fieldset is against them. Measured as
   boxes on the examples' own fields. */

import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { openExample } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Behaviour tests only once (light)");

const example = async (page: Page, id: string, slug: string) => {
  await openExample(page, id, slug);
  return page.locator(`[data-example="${slug}"]`);
};

const opacity = (locator: Locator) =>
  locator.evaluate((element) => {
    let value = 1;
    for (let node: Element | null = element; node; node = node.parentElement) value *= Number(getComputedStyle(node).opacity);
    return value;
  });

/** Puts what `locator` finds into a disabled fieldset, as a form does while it sends. */
const fieldset = (locator: Locator) =>
  locator.evaluate((element) => {
    const set = document.createElement("fieldset");
    set.disabled = true;
    set.style.cssText = "border:0;padding:0;margin:0";
    element.before(set);
    set.append(element);
  });

test("No chip that stands in a field is cut, at any width", { tag: "@quick" }, async ({ page }) => {
  // Two frames for each of 221 widths: a browser that draws slowly needs its time.
  test.slow();
  const stage = await example(page, "multiselect", "states");
  const chip = stage.locator("[data-nav][data-value]").first();
  await chip.waitFor();
  const cut = await chip.evaluate(async (first) => {
    const field = first.parentElement!.parentElement as HTMLElement;
    const widths: string[] = [];
    for (let width = 200; width <= 420; width += 1) {
      field.style.width = `${width}px`;
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      /* The first chip alone may be cut: it stands even where nothing fits. */
      const chips = [...field.querySelectorAll<HTMLElement>("[data-value] > span:first-child")];
      const narrow = chips.some((label) => {
        const range = document.createRange();
        range.selectNodeContents(label);
        return range.getBoundingClientRect().width > label.getBoundingClientRect().width + 0.01;
      });
      if (chips.length > 1 && narrow) widths.push(String(width));
    }
    return widths;
  });
  expect(cut).toEqual([]);
});

for (const [name, page_, slug, find] of [
  ["MultiSelect", "multiselect", "chips-in-the-field", "[data-nav]"],
  ["RadioGroup", "radiogroup", "side-by-side", "[role=radiogroup] input"],
  ["SegmentedControl", "segmentedcontrol", "segmented-control", "[role=radiogroup] input"],
  ["Combobox", "combobox", "pick-a-driver", "input[role=combobox]"],
] as const) {
  test(`${name} in a disabled fieldset looks disabled`, { tag: "@quick" }, async ({ page }) => {
    const stage = await example(page, page_, slug);
    const part = stage.locator(find).first();
    await fieldset(stage);
    /* An input lies invisible over its drawing: the drawing beside it carries the look. */
    const seen = part.locator("xpath=..");
    expect(await opacity(seen)).toBeCloseTo(0.5, 2);
  });
}

test("A MultiSelect in a disabled fieldset opens nothing", async ({ page }) => {
  const stage = await example(page, "multiselect", "chips-in-the-field");
  const chip = stage.locator("[data-nav][data-value]").first();
  await fieldset(stage);
  await chip.locator("xpath=../..").click({ position: { x: 3, y: 3 }, force: true });
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("maxRows and rows count lines of text, with the padding on top", { tag: "@quick" }, async ({ page }) => {
  const stage = await example(page, "textarea", "grow-with-the-text");
  await stage.getByRole("button", { name: "Paste a long log" }).click();
  const rows = () =>
    stage.locator("textarea").evaluate((element) => {
      const style = getComputedStyle(element);
      return (element.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)) / parseFloat(style.lineHeight);
    });
  expect(await rows()).toBeCloseTo(8, 1);
});

test("One long word breaks inside its place", { tag: "@quick" }, async ({ page }) => {
  const word = "Donaudampfschifffahrtsgesellschaftskapitaensmuetzenhalter";
  for (const [pageId, slug, selector] of [
    ["checkbox", "checkbox", "label input[type=checkbox] ~ span:last-child"],
    ["switch", "on-and-off", "label input[type=checkbox] ~ span:last-child"],
    ["radiogroup", "descriptions", "[role=radiogroup] label > span:last-child > span"],
    ["formfield", "label-and-hint", "label[for], p[id$=-message]"],
  ] as const) {
    const stage = await example(page, pageId, slug);
    const overflowing = await stage.evaluate(
      (element, [selector, word]) => {
        const texts = [...element.querySelectorAll<HTMLElement>(selector!)];
        if (texts.length === 0) return ["nothing found"];
        (element as HTMLElement).style.width = "200px";
        for (const text of texts) text.textContent = word!;
        const edge = element.getBoundingClientRect().right + 0.5;
        return texts.flatMap((text) => {
          const range = document.createRange();
          range.selectNodeContents(text);
          return range.getBoundingClientRect().right > edge ? [text.tagName] : [];
        });
      },
      [selector, word],
    );
    expect(overflowing, pageId).toEqual([]);
  }
});

test("A second press on a field's label closes what the first one opened", { tag: "@quick" }, async ({ page }) => {
  for (const [pageId, slug] of [
    ["datepicker", "pick-a-day"],
    ["multiselect", "chips-in-the-field"],
    ["combobox", "pick-a-driver"],
  ] as const) {
    const stage = await example(page, pageId, slug);
    const label = stage.locator("label[for]").first();
    const control = page.locator(`[id="${await label.getAttribute("for")}"]`);
    await label.click();
    await expect(control, pageId).toHaveAttribute("aria-expanded", "true");
    await label.click();
    /* A reopening would come with the click itself: two frames are enough to see it. */
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await expect(control, pageId).toHaveAttribute("aria-expanded", "false");
    await expect(control, pageId).toBeFocused();
  }
});

test("A long value ends in an ellipsis", async ({ page }) => {
  for (const [pageId, slug, selector] of [
    ["select", "select", "select"],
    ["combobox", "pick-a-driver", "input[role=combobox]"],
  ] as const) {
    const stage = await example(page, pageId, slug);
    await expect(stage.locator(selector).first()).toHaveCSS("text-overflow", "ellipsis");
  }
});

/* The y of the first baseline of an element's text. */
const baseline = (locator: Locator) =>
  locator.evaluate((element) => {
    const probe = document.createElement("span");
    probe.style.cssText = "display:inline-block;width:0;height:0";
    element.prepend(probe);
    const y = probe.getBoundingClientRect().bottom;
    probe.remove();
    return y;
  });

test("Switch and RadioGroup stand on the baseline of the text beside them", { tag: "@quick" }, async ({ page }) => {
  for (const [pageId, slug, control, text] of [
    ["switch", "on-and-off", "label:has(> input[role=switch])", "label:has(> input[role=switch]) > span:last-child"],
    ["radiogroup", "side-by-side", "[role=radiogroup]", "[role=radiogroup] label > span:last-child > span:first-child"],
  ] as const) {
    const stage = await example(page, pageId, slug);
    await stage.locator(control).first().evaluate((element) => {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:baseline;gap:8px;font-size:14px";
      const word = document.createElement("span");
      word.dataset.word = "";
      word.textContent = "Word";
      element.before(row);
      row.append(word, element);
    });
    const beside = await baseline(stage.locator("[data-word]"));
    expect(Math.abs((await baseline(stage.locator(text).first())) - beside), pageId).toBeLessThan(1);
  }
});

test("The Combobox's clearing cross is drawn as large as the others", async ({ page }) => {
  const stage = await example(page, "combobox", "pick-a-driver");
  await stage.locator("input[role=combobox]").fill("a");
  const glyph = stage.getByRole("button", { name: "Clear selection" }).first().locator("svg");
  const box = (await glyph.boundingBox())!;
  expect(box.width).toBeCloseTo(box.height, 1);
});

/* A read-only field: a quiet ground and a weaker edge. The frame is the input itself or the wrapper around it;
   the attribute is set here, so that every field is measured on its own states example. */
for (const [name, page_, find, frameAt, inert, slug = "states"] of [
  ["Input", "input", "input", "xpath=..", null],
  ["Textarea", "textarea", "textarea", null, null],
  ["NumberInput", "numberinput", "input[type=text]", "xpath=..", "xpath=../span[button]"],
  ["TimeInput", "timeinput", "input[role=spinbutton]", "xpath=..", "xpath=../span[button]", "states-and-a-form"],
  ["Combobox", "combobox", "input[role=combobox]", null, "xpath=../span[@aria-hidden]"],
] as const) {
  test(`A read-only ${name} looks read-only`, { tag: "@quick" }, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const stage = await example(page, page_, slug);
    await stage.locator(`${find}:not([disabled]):not([readonly]):not([aria-invalid])`).first().evaluate((element) => element.setAttribute("data-measured", ""));
    const input = stage.locator("[data-measured]");
    const frame = frameAt ? input.locator(frameAt) : input;
    const look = () => frame.evaluate((element) => {
      const { backgroundColor: ground, boxShadow: edge, outlineStyle: line } = getComputedStyle(element);
      return { ground, edge, line };
    });
    const editable = await look();
    await input.focus();
    const ring = (await look()).edge;
    await input.blur();

    await input.evaluate((element: HTMLInputElement) => (element.readOnly = true));
    await page.mouse.move(0, 0);
    const quiet = await look();
    expect(quiet.ground).not.toBe(editable.ground);
    expect(quiet.edge).not.toBe(editable.edge);
    await frame.hover();
    expect(await look()).toEqual(quiet);
    if (inert) await expect(input.locator(inert)).toBeHidden();
    await input.focus();
    expect((await look()).edge).toBe(ring);
    await input.blur();

    await page.emulateMedia({ forcedColors: "active" });
    await page.mouse.move(0, 0);
    expect((await look()).line).toBe("dashed");
    await input.focus();
    expect((await look()).line).toBe("solid");
    await page.emulateMedia({ forcedColors: "none" });

    await input.evaluate((element: HTMLInputElement) => ((element.disabled = true), element.blur()));
    expect((await look()).ground).toBe(editable.ground);
  });
}
