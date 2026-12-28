/* Widget heads and the editing frame where room is short: boxes and the real pointer. */

import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";

let open: Awaited<ReturnType<ReturnType<typeof fixtures>>>;
test.beforeAll(async () => {
  open = await fixtures(import.meta.url)("room");
});

test.beforeEach(() => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
});

const edit = async (page: Page, width: number, size = "100%") => {
  await page.setViewportSize({ width, height: 800 });
  await open(page);
  await page.addStyleTag({ content: `html{font-size:${size}}` });
  await page.getByRole("button", { name: "Bearbeiten" }).click();
};

/* Of each head: whether the title has eight characters or all it needs, and whether anything hangs out. */
const heads = (page: Page) =>
  page.locator("[data-widget] > :first-child").evaluateAll((els) =>
    els.map((head) => {
      const title = head.querySelector("h1,h2,h3,h4,h5,h6")!;
      const eight = document.createElement("span");
      eight.style.cssText = "position:absolute;width:8ch";
      title.append(eight);
      const floor = eight.getBoundingClientRect().width;
      eight.remove();
      const range = document.createRange();
      range.selectNodeContents(title);
      return { enough: title.clientWidth >= Math.floor(Math.min(floor, range.getBoundingClientRect().width)), over: head.scrollWidth - head.clientWidth };
    }),
  );

for (const [width, size] of [[900, "100%"], [800, "100%"], [1280, "200%"]] as const) {
  test(`@quick in the editing mode a title keeps eight characters and the labels give way (${width}, text ${size})`, async ({ page }) => {
    await edit(page, width, size);
    await expect.poll(async () => (await heads(page)).filter((head) => !head.enough || head.over > 0)).toEqual([]);
    /* Locked stays said: as the word, or as the padlock with the word for its name. */
    const locked = page.locator('[data-widget="l0"] > :first-child');
    await expect(locked.getByText("Gesperrt", { exact: true }).or(locked.getByRole("img", { name: "Gesperrt" })).filter({ visible: true })).toHaveCount(1);
  });
}

test("with room both labels stand", async ({ page }) => {
  await edit(page, 1600);
  const head = page.locator('[data-widget="l2"] > :first-child');
  await expect(head.getByText("Klein")).toBeVisible();
  await expect(head.getByText("Gesperrt", { exact: true })).toBeVisible();
});

test("the first long press on a cut title shows it whole", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 360, height: 800 } });
  const page = await context.newPage();
  await open(page);
  const head = page.locator('[data-widget="f3"] > :first-child');
  await head.scrollIntoViewIfNeeded();
  expect(await head.locator("h1,h2,h3,h4,h5,h6").evaluate((title) => title.scrollWidth > title.clientWidth)).toBe(true);
  const box = (await head.boundingBox())!;
  const touch = await context.newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + 30, y: box.y + box.height / 2 }] });
  await expect(page.getByRole("tooltip")).toHaveText("Orders waiting for a driver at the northern depot of the second shift");
  await context.close();
});

test("in the editing mode the bar's ends keep clear of the frame", async ({ page }) => {
  await edit(page, 1280);
  const gaps = await page.evaluate(() => {
    const root = document.querySelector("[data-editing]")!.getBoundingClientRect();
    const bar = document.querySelector("[data-editing] > div")!.children;
    return [bar[0]!.getBoundingClientRect().left - root.left - 2, root.right - 2 - bar[bar.length - 1]!.getBoundingClientRect().right];
  });
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(6);
});

for (const width of [360, 390]) {
  test(`the demo scenario's four cases stand whole on a phone (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const cases = page.getByRole("radiogroup", { name: "Case" }).locator("label");
    await expect(cases).toHaveCount(4);
    const cut = await cases.evaluateAll((labels) => labels.flatMap((label) => [label, ...label.querySelectorAll("*")]).filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow === "ellipsis").map((el) => el.textContent));
    expect(cut).toEqual([]);
  });
}
