/* Overlays in places and states the examples do not have: the page around an
   example is changed by hand, then the boxes are measured. */

import { test, expect, type Locator, type Page } from "@playwright/test";
import { openExample, standstill } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Behaviour tests only once (light)");

const box = async (locator: Locator) => (await locator.boundingBox())!;
const rootOf = (page: Page, example: string) => page.locator(`[data-example="${example}"]`);

test("a dialog written in a nowrap, right-aligned place wraps its sentence @quick", async ({ page }) => {
  await openExample(page, "confirmdialog", "the-one-question");
  await rootOf(page, "the-one-question").evaluate((root) => {
    Object.assign((root as HTMLElement).style, { whiteSpace: "nowrap", textAlign: "right", textTransform: "uppercase", letterSpacing: "4px" });
  });
  await page.getByRole("button", { name: "Delete the draft" }).click();
  const dialog = page.getByRole("dialog");
  const sentence = dialog.getByText("Its three lines");
  await expect(sentence).toBeVisible();
  const style = await sentence.evaluate((el) => {
    const s = getComputedStyle(el);
    return [s.whiteSpace, s.textAlign, s.textTransform, s.letterSpacing];
  });
  expect(style).toEqual(["normal", "start", "none", "normal"]);
});

test("a question's buttons keep a modal's distance from its sentence @quick", async ({ page }) => {
  await openExample(page, "confirmdialog", "the-one-question");
  await page.getByRole("button", { name: "Delete the draft" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Delete" })).toBeVisible();
  await standstill(page);
  const sentence = await box(dialog.getByText("Its three lines"));
  const button = await box(dialog.getByRole("button", { name: "Delete" }));
  expect(button.y - (sentence.y + sentence.height)).toBeGreaterThanOrEqual(24);
});

test("footer buttons that do not fit wrap, the main action at the end @quick", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await openExample(page, "modal", "a-window");
  await page.getByRole("button", { name: "Open the modal" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create", exact: true }).waitFor();
  await dialog.getByRole("button", { name: "Cancel" }).evaluate((button) => {
    const main = button.nextElementSibling!;
    button.textContent = "Änderungen endgültig verwerfen";
    main.textContent = "Wartungsauftrag speichern";
  });
  await standstill(page);
  const sheet = await box(dialog.locator("[data-umriss-footer]").locator(".."));
  const first = await box(dialog.getByRole("button", { name: "Änderungen endgültig verwerfen" }));
  const main = await box(dialog.getByRole("button", { name: "Wartungsauftrag speichern" }));
  for (const button of [first, main]) {
    expect(button.x).toBeGreaterThanOrEqual(sheet.x);
    expect(button.x + button.width).toBeLessThanOrEqual(sheet.x + sheet.width);
  }
  expect(main.y).toBeGreaterThan(first.y);
  expect(Math.round(main.x + main.width)).toBeGreaterThanOrEqual(Math.round(first.x + first.width));
});

async function openPopover(page: Page) {
  await openExample(page, "popover", "anchored-surface");
  const trigger = page.getByRole("button", { name: "Sprint 14" });
  /* Low in the window: what grows below has no room. */
  await trigger.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - (window.innerHeight - 220)));
  await trigger.click();
  const panel = page.getByRole("dialog", { name: "Sprint 14" });
  await expect(panel).toBeVisible();
  await standstill(page);
  return { trigger, panel };
}

test("a popover whose content grows stays in the window @quick", async ({ page }) => {
  const { panel } = await openPopover(page);
  await panel.evaluate((el) => {
    const more = document.createElement("div");
    more.style.height = "600px";
    el.append(more);
  });
  const height = page.viewportSize()!.height;
  await expect.poll(async () => (await box(panel)).y + (await box(panel)).height).toBeLessThanOrEqual(height);
  expect((await box(panel)).y).toBeGreaterThanOrEqual(0);
});

test("a popover follows its anchor when the page around it changes @quick", async ({ page }) => {
  const { trigger, panel } = await openPopover(page);
  const gap = async () => (await box(panel)).y - (await box(trigger)).y;
  const before = await gap();
  await trigger.evaluate((el) => {
    const spacer = document.createElement("div");
    spacer.style.height = "60px";
    el.before(spacer);
  });
  await expect.poll(gap).toBeCloseTo(before, 0);
});

test("a menu is at most 280 px wide @quick", async ({ page }) => {
  await openExample(page, "menu", "actions");
  await page.getByRole("button", { name: "Actions", exact: true }).click();
  const item = page.getByRole("menuitem", { name: "Copy the link" });
  await item.evaluate((el) => (el.textContent = "Copy the link to this view, with the filters and the sorting that are set right now"));
  const menu = page.getByRole("menu");
  await expect.poll(async () => (await box(menu)).width).toBeLessThanOrEqual(281);
  expect((await box(page.getByRole("menuitem").nth(1))).height).toBeGreaterThan((await box(page.getByRole("menuitem").nth(0))).height);
});

test("a menu on a fixed trigger stands fixed, and does not move with a scroll @quick", async ({ page }) => {
  await openExample(page, "menu", "actions");
  const trigger = page.getByRole("button", { name: "Actions", exact: true });
  await trigger.evaluate((el) => Object.assign((el as HTMLElement).style, { position: "fixed", top: "200px", left: "600px", zIndex: "500" }));
  await trigger.click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect(menu).toHaveCSS("position", "fixed");
});

async function fullDeck(page: Page) {
  await page.setViewportSize({ width: 1280, height: 420 });
  await openExample(page, "toast", "until-closed");
  const button = page.getByRole("button", { name: "Go offline" });
  for (let i = 0; i < 7; i++) await button.click();
  const region = page.getByRole("region", { name: "Messages (Alt+T)" });
  await standstill(page);
  return region;
}

test("an open deck taller than the window scrolls to its oldest toast @quick", async ({ page }) => {
  const region = await fullDeck(page);
  await page.keyboard.press("Alt+t");
  const cards = region.locator("[data-toast]");
  await expect(cards).toHaveCount(7);
  const oldest = cards.first();
  await oldest.scrollIntoViewIfNeeded();
  await standstill(page);
  await expect(oldest).toBeInViewport({ ratio: 1 });
  expect((await box(region)).y).toBeGreaterThanOrEqual(-12);
});

test("the front toast keeps its width when the deck opens @quick", async ({ page }) => {
  const region = await fullDeck(page);
  const text = region.locator("[data-toast]").last().locator("p").first();
  const closed = (await box(text)).width;
  await region.hover();
  await expect(region).toHaveAttribute("data-open", "");
  await standstill(page);
  expect((await box(text)).width).toBe(closed);
});

test.describe("a long press from the browser's own gestures", () => {
  test.use({ hasTouch: true });

  for (const duration of [520, 560, 640, 720]) {
    for (const roll of [0, 8]) {
      test(`held ${duration} ms, rolled ${roll} px, leaves the context menu open @quick`, async ({ page, browserName }) => {
        test.skip(browserName !== "chromium", "the gestures are sent over Chromium's protocol");
        await openExample(page, "contextmenu", "at-the-pointer");
        const target = rootOf(page, "at-the-pointer").getByText("Right-click or hold");
        await target.scrollIntoViewIfNeeded();
        const at = await box(target);
        const x = at.x + at.width / 2;
        const y = at.y + at.height / 2;
        const session = await page.context().newCDPSession(page);
        if (roll === 0) {
          await session.send("Input.synthesizeTapGesture", { x, y, duration, gestureSourceType: "touch" });
        } else {
          await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
          await page.waitForTimeout(duration);
          await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + roll, y: y + roll }] });
          await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        }
        /* What the lift derives comes after it: give it the time to arrive. */
        await page.waitForTimeout(400);
        await expect(page.getByRole("menu")).toBeVisible();
        await expect(rootOf(page, "at-the-pointer").getByText("Last: -")).toBeVisible();
      });
    }
  }
});
