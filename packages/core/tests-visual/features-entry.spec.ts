/* Entering times and dates with real keys and fingers, and the panels of the pickers in small windows
   and large type. Boxes, not pictures. */

import { test, expect, type Locator, type Page } from "@playwright/test";
import { openExample } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Behaviour tests only once (light)");

const times = (page: Page) =>
  page.locator('[data-example="a-start-time"] [role="spinbutton"]').evaluateAll((fields) => fields.map((field) => (field as HTMLInputElement).value));

for (const delay of [0, 30, 100]) {
  test(`a time typed with ${delay} ms between keys is the time typed @quick`, async ({ page }) => {
    await openExample(page, "timeinput", "a-start-time");
    const example = page.locator('[data-example="a-start-time"]');
    for (const [keys, shown] of [
      ["9:30", ["09", "30"]],
      ["930", ["09", "30"]],
      ["1:5", ["01", "05"]],
      ["1145", ["11", "45"]],
      ["245", ["02", "45"]],
      ["17.05", ["17", "05"]],
    ] as const) {
      await example.getByRole("spinbutton", { name: "Hour" }).focus();
      await page.keyboard.type(keys, { delay });
      await page.locator("body").click({ position: { x: 1, y: 1 } });
      expect(await times(page), keys).toEqual(shown);
    }
  });
}

test("24:00 and 14:75 are refused where they can be seen @quick", async ({ page }) => {
  await openExample(page, "timeinput", "a-start-time");
  const example = page.locator('[data-example="a-start-time"]');
  for (const [keys, refused] of [["24:00", "24"], ["14:75", "75"]] as const) {
    await example.getByRole("spinbutton", { name: "Hour" }).focus();
    await page.keyboard.type(keys);
    await page.locator("body").click({ position: { x: 1, y: 1 } });
    const marked = example.locator('[aria-invalid="true"]');
    await expect(marked).toHaveValue(refused);
  }
});

test("a calendar day chosen by key hands the next keys to the hour @quick", async ({ page }) => {
  await openExample(page, "datetimepicker", "set-an-instant");
  await page.locator('[data-example="set-an-instant"] button[aria-haspopup="dialog"]').click();
  const panel = page.getByRole("dialog");
  await expect(panel.locator('[data-active="true"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.type("0930");
  await expect(panel.getByRole("spinbutton", { name: "Hour" })).toHaveValue("09");
  await expect(panel.getByRole("spinbutton", { name: "Minute" })).toHaveValue("30");
});

for (const leave of ["Tab", "outside"]) {
  test(`a typed date is taken on ${leave} @quick`, async ({ page }) => {
    await openExample(page, "datepicker", "from-the-first-reading-to-today");
    const trigger = page.locator('[data-example="from-the-first-reading-to-today"] button[aria-haspopup="dialog"]');
    await trigger.click();
    await page.getByRole("textbox", { name: "Type a date" }).fill("01/02/2026");
    if (leave === "Tab") await page.keyboard.press("Tab");
    else await page.locator("h1").first().click();
    await expect(trigger).toContainText("01/02/2026");
  });
}

for (const key of ["Today", /15 February 2026/]) {
  test(`after a typed date a click on ${key} chooses that day`, async ({ page }) => {
    await openExample(page, "datepicker", "from-the-first-reading-to-today");
    const trigger = page.locator('[data-example="from-the-first-reading-to-today"] button[aria-haspopup="dialog"]');
    await trigger.click();
    await page.getByRole("textbox", { name: "Type a date" }).fill("01/02/2026");
    await page.getByRole("dialog").getByRole("button", { name: key }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(trigger).not.toContainText("01/02/2026");
  });
}

const inside = async (inner: Locator, outer: Locator) => {
  const a = (await inner.boundingBox())!;
  const b = (await outer.boundingBox())!;
  return a.x >= b.x - 0.5 && a.x + a.width <= b.x + b.width + 0.5 && a.y >= b.y - 0.5 && a.y + a.height <= b.y + b.height + 0.5;
};

test.describe("under a finger", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("both month arrows lie in the panel", async ({ page }) => {
    for (const [at, example] of [
      ["datepicker", "pick-a-day"],
      ["datetimepicker", "set-an-instant"],
      ["daterangepicker", "a-span-of-days"],
    ] as const) {
      await openExample(page, at, example);
      await page.locator(`[data-example="${example}"] button[aria-haspopup="dialog"]`).first().click();
      const panel = page.getByRole("dialog");
      for (const name of ["Previous month", "Next month"]) expect(await inside(panel.locator(`button[aria-label="${name}"]`), panel), `${at} ${name}`).toBe(true);
      expect(await panel.evaluate((node) => node.scrollWidth - node.clientWidth), at).toBeLessThanOrEqual(0);
      await page.keyboard.press("Escape");
    }
  });
});

test("in large type the calendar grows and stays in the window", async ({ page }) => {
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [at, example] of [
      ["datepicker", "pick-a-day"],
      ["daterangepicker", "a-span-of-days"],
      ["datetimerangepicker", "a-downtime-window"],
    ] as const) {
      await openExample(page, at, example);
      await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
      await page.locator(`[data-example="${example}"] button[aria-haspopup="dialog"]`).first().click();
      const panel = page.getByRole("dialog");
      expect(await panel.evaluate((node) => node.scrollWidth - node.clientWidth), `${at} ${width}`).toBeLessThanOrEqual(0);
      expect((await panel.locator("button[data-active]").first().boundingBox())!.height, at).toBeGreaterThan(48);
      await page.keyboard.press("Escape");
    }
  }
});

test("the keys at the foot of a panel stay in view while it scrolls @quick", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const [at, example, key] of [
    ["colorpicker", "a-colour", "Done"],
    ["datetimerangepicker", "a-downtime-window", "Apply"],
    ["datepicker", "pick-a-day", "Today"],
  ] as const) {
    await openExample(page, at, example);
    await page.locator(`[data-example="${example}"] button[aria-haspopup="dialog"]`).first().click();
    const panel = page.getByRole("dialog");
    await panel.evaluate((node) => (node.scrollTop = 0));
    await expect(panel.getByRole("button", { name: key })).toBeInViewport({ ratio: 1 });
    expect(await inside(panel.getByRole("button", { name: key }), panel), at).toBe(true);
    await page.keyboard.press("Escape");
  }
});

test("a range too long for its field takes a second line and shows both ends", async ({ page }) => {
  await openExample(page, "datetimerangepicker", "start-with-a-window");
  const field = page.locator('[data-example="start-with-a-window"] button[aria-haspopup="dialog"]');
  const look = () =>
    field.evaluate((button) => {
      const ends = [...button.querySelectorAll("span > span")].filter((end) => /\d$|–$/.test(end.textContent!) && /\d/.test(end.textContent!));
      return { height: button.getBoundingClientRect().height, lines: new Set(ends.map((end) => end.getBoundingClientRect().top)).size, cut: ends.some((end) => end.scrollWidth > end.clientWidth) };
    });
  expect(await look()).toEqual({ height: 32, lines: 1, cut: false });
  await page.setViewportSize({ width: 360, height: 800 });
  await expect.poll(look).toMatchObject({ lines: 2, cut: false });
});
