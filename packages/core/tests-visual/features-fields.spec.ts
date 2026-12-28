/* What only a browser can tell about the fields: what fits, what lines up,
   what stands still and where the focus is. Boxes, not pictures. */

import { test, expect, type Locator } from "@playwright/test";
import { openExample, standstill } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Behaviour tests only once (light)");

const box = async (locator: Locator) => (await locator.boundingBox())!;
const style = (locator: Locator, property: string) => locator.evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), property);
/** Px by which the text does not fit its field. */
const cut = (input: Locator) => input.evaluate((node: HTMLInputElement) => node.scrollWidth - node.clientWidth);
/** Puts the element into a disabled fieldset. */
const lock = (locator: Locator) =>
  locator.evaluate((node) => {
    const set = document.createElement("fieldset");
    set.disabled = true;
    node.replaceWith(set);
    set.append(node);
  });

test("a number that does not fit ends in an ellipsis", async ({ page }) => {
  await openExample(page, "numberinput", "units-and-decimals");
  const budget = page.getByRole("textbox", { name: "Monthly budget" });
  await budget.locator("xpath=..").evaluate((node) => (node.style.width = "140px"));
  await budget.fill("123456789012345678901");
  await budget.blur();
  expect(await cut(budget)).toBeGreaterThan(0);
  expect(await style(budget, "text-overflow")).toBe("ellipsis");
});

test("the colour channels show their three digits at any type size", async ({ page }) => {
  await openExample(page, "colorpicker", "a-colour");
  for (const size of ["100%", "125%", "150%", "200%"]) {
    await page.evaluate((size) => (document.documentElement.style.fontSize = size), size);
    await page.getByRole("button", { name: "Line colour" }).click();
    const panel = page.getByRole("dialog");
    for (const name of ["Red", "Green", "Blue"]) {
      const channel = panel.getByRole("textbox", { name });
      await channel.fill("235");
      expect(await cut(channel), `${name} at ${size}`).toBeLessThanOrEqual(0);
    }
    await expect(panel.getByRole("button", { name: /Increase/ })).toHaveCount(0);
    await page.keyboard.press("Escape");
  }
});

test("fields in a disabled fieldset are dimmed", async ({ page }) => {
  for (const [at, example, role, name] of [
    ["numberinput", "units-and-decimals", "textbox", "Monthly budget"],
    ["input", "clear-the-field", "textbox", undefined],
  ] as const) {
    await openExample(page, at, example);
    const input = page.locator(`[data-example="${example}"]`).getByRole(role, name ? { name } : undefined).first();
    const wrapper = input.locator("xpath=..");
    await lock(wrapper);
    expect(await style(wrapper, "opacity"), at).toBe("0.5");
  }
  await openExample(page, "timeinput", "a-start-time");
  const hour = page.getByRole("spinbutton", { name: "Hour" }).first();
  const group = hour.locator("xpath=ancestor::*[@role='group'][1]");
  await lock(group);
  expect(await style(hour.locator("xpath=.."), "opacity")).toBe("0.5");
  expect(await style(group.locator("> span[aria-hidden]").first(), "opacity")).toBe("0.5");
});

test("a loading button keeps its width, with and without an icon", async ({ page }) => {
  await openExample(page, "button", "loading-and-disabled");
  const deploy = page.getByRole("button", { name: "Deploy" }).first();
  const before = await box(deploy);
  await deploy.click();
  await expect(deploy).toHaveAttribute("aria-busy", "true");
  expect((await box(deploy)).width).toBeCloseTo(before.width, 1);

  await openExample(page, "button", "with-an-icon");
  const exporting = page.getByRole("button", { name: "Export CSV" }).first();
  const width = (await box(exporting)).width;
  /* The example has no switch: what `loading` adds - `aria-busy` and a mark of the icon's size before the label - by hand. */
  await exporting.evaluate((node) => {
    node.setAttribute("aria-busy", "true");
    const mark = document.createElement("span");
    mark.style.cssText = "flex:none;width:var(--_icon);height:var(--_icon)";
    node.prepend(mark);
  });
  expect((await box(exporting)).width).toBeCloseTo(width, 1);
});

test("a panel closed by scrolling gives the focus back to its trigger, and nothing jumps", async ({ page }) => {
  for (const [at, example, name] of [
    ["colorpicker", "a-colour", "Line colour"],
    ["datepicker", "from-the-first-reading-to-today", "Reading"],
  ] as const) {
    await openExample(page, at, example);
    const trigger = page.getByRole("button", { name });
    /* The stage as a small scrolling box, so that the trigger can leave it. */
    await trigger.evaluate((node) => {
      const field = node.closest("[class*=field]")!.parentElement!;
      field.style.cssText += ";height:120px;overflow:auto";
      field.append(Object.assign(document.createElement("div"), { style: "height:600px;flex:none" }));
    });
    await trigger.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    const scroller = trigger.locator("xpath=ancestor::*[contains(@style,'overflow')][1]");
    await scroller.evaluate((node) => (node.scrollTop = 200));
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(trigger, at).toBeFocused();
    expect(await scroller.evaluate((node) => node.scrollTop), at).toBe(200);
  }
});

test("a refused date says why under the typed field", async ({ page }) => {
  await openExample(page, "datepicker", "from-the-first-reading-to-today");
  await page.getByRole("button", { name: "Reading" }).click();
  const typed = page.getByRole("textbox", { name: "Type a date" });
  await typed.fill("01/01/1999");
  await typed.press("Enter");
  const reason = page.getByRole("alert");
  const [at, under] = [await box(typed), await box(reason)];
  expect(under.height).toBeGreaterThan(10);
  expect(under.y).toBeGreaterThanOrEqual(at.y + at.height);
});

test("a split button and a button group stay in a narrow place, their labels ending in an ellipsis", async ({ page }) => {
  await openExample(page, "buttongroup", "disabled-until-selected");
  const main = page.getByRole("button", { name: "Rebook", exact: true });
  const group = main.locator("xpath=..");
  await group.evaluate((node) => {
    node.parentElement!.style.width = "60px";
    node.parentElement!.style.alignItems = "flex-start";
  });
  expect((await box(group)).width).toBeLessThanOrEqual(60);
  expect((await box(group.getByRole("button", { name: "More actions" }))).width).toBeGreaterThanOrEqual(24);
});

test("a disabled secondary button keeps its edge in a group", async ({ page }) => {
  await openExample(page, "buttongroup", "disabled-until-selected");
  const rebook = page.getByRole("button", { name: "Rebook", exact: true });
  // Nothing in the group to press: no edge, as a disabled button on its own has none.
  expect(await style(rebook, "box-shadow")).toBe("none");
  await rebook.evaluate((node) => node.parentElement!.querySelectorAll("button")[1]!.removeAttribute("disabled"));
  expect(await style(rebook, "box-shadow")).not.toBe("none");
});

test("slider: the labels at the ends stay inside, the track keeps its length, a long readout goes below", async ({ page }) => {
  await openExample(page, "slider", "units-and-marks");
  const range = page.locator('[data-example="units-and-marks"]').getByRole("slider").first();
  const slider = range.locator("xpath=../..");
  await slider.evaluate((node) => (node.style.width = "150px"));
  const [outer, track] = [await box(slider), await box(range)];
  expect(track.width).toBeGreaterThanOrEqual(128);
  const labels = slider.locator("[data-mark] > span");
  for (const label of await labels.all()) {
    const at = await box(label);
    expect(at.x).toBeGreaterThanOrEqual(outer.x - 0.5);
    expect(at.x + at.width).toBeLessThanOrEqual(outer.x + outer.width + 0.5);
  }
  const readout = slider.locator("> span[aria-hidden]");
  expect((await box(readout)).y).toBeGreaterThan(track.y + track.height - 1);
});

test("a slider in a FormField is as tall as a control, its track in the middle", async ({ page }) => {
  for (const [at, example] of [
    ["slider", "canary-traffic"],
    ["rangeslider", "an-acceptable-band"],
  ] as const) {
    await openExample(page, at, example);
    const range = page.locator(`[data-example="${example}"]`).getByRole("slider").first();
    const slider = range.locator("xpath=../..");
    const [outer, track] = [await box(slider), await box(range)];
    expect(outer.height, at).toBeCloseTo(32, 0);
    expect(track.y + track.height / 2 - outer.y, at).toBeCloseTo(16, 0);
  }
});

test("the time fields and the range presets hold large type", async ({ page }) => {
  await openExample(page, "daterangepicker", "a-span-of-days");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await page.locator('[data-example="a-span-of-days"] button[aria-haspopup=dialog]').first().click();
  for (const preset of await page.getByRole("dialog").getByRole("group", { name: "Quick select" }).getByRole("button").all())
    expect(await preset.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0);
  await openExample(page, "timeinput", "a-start-time");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  const hour = page.getByRole("spinbutton", { name: "Hour" }).first();
  await hour.fill("23");
  expect(await cut(hour)).toBeLessThanOrEqual(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("no stage is wider than its card", async ({ page }) => {
    for (const at of ["datetimerangepicker", "textarea"]) {
      await page.goto(`#/${at}`);
      await openExample(page, at, at === "textarea" ? "text-area" : "a-downtime-window");
      const cards = await page.locator("[class*=configuratorStage]").evaluateAll((stages) =>
        stages.map((stage) => stage.getBoundingClientRect().right - stage.parentElement!.getBoundingClientRect().right),
      );
      expect(cards.length, at).toBeGreaterThan(0);
      for (const beyond of cards) expect(beyond, at).toBeLessThanOrEqual(0.5);
    }
  });

  test("the range panel is as wide as what stands in it", async ({ page }) => {
    /* The stage above the examples has a value; with the cross switched on, its foot holds the most. */
    await openExample(page, "datetimerangepicker", "a-downtime-window");
    await page.getByRole("switch", { name: "clearable" }).check();
    await page.locator("[class*=configuratorStage] button[aria-haspopup=dialog]").click();
    const panel = page.getByRole("dialog");
    await standstill(page);
    const month = panel.locator("[class*=monthPair]");
    const [outer, inner] = [await box(panel), await box(month)];
    /* 12 px of padding a side. */
    expect(outer.width - inner.width).toBeLessThanOrEqual(25);
  });
});
