/* Floating surfaces where the simple case is not the one: a menu opened twice at one point, a
   root that is a shadow root, an application's transform on a dialog. */

import { test, expect, type Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";

test.skip(({ colorScheme }) => colorScheme === "dark", "Geometry only once (light)");

const build = fixtures(import.meta.url);
let open: (page: Page, query?: string) => Promise<void>;
test.beforeAll(async () => {
  open = await build("surfaces");
});

const corner = async (page: Page) => {
  const box = await page.getByRole("menu").boundingBox();
  return [Math.round(box!.x), Math.round(box!.y)];
};

test("A context menu opened again at the same point stands there again", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=menu");
  for (let time = 1; time <= 3; time++) {
    await page.mouse.click(400, 200, { button: "right" });
    await expect.poll(() => corner(page), `opening ${time}`).toEqual([400, 200]);
    await page.keyboard.press("Escape");
    await expect(page.locator("[role=menu]")).toHaveCount(0);
  }
});

test("A context menu opened again by Shift+F10 stands at its target again", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=menu");
  const area = page.getByRole("button", { name: "Area" });
  const box = (await area.boundingBox())!;
  await area.focus();
  for (let time = 1; time <= 3; time++) {
    await page.keyboard.press("Shift+F10");
    await expect.poll(() => corner(page), `opening ${time}`).toEqual([Math.round(box.x), Math.round(box.y + box.height)]);
    await page.keyboard.press("Escape");
    await expect(page.locator("[role=menu]")).toHaveCount(0);
  }
});

test("A context menu at the top of a shadow root opens at the point", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=shadow");
  await page.mouse.click(400, 200, { button: "right" });
  await expect.poll(() => corner(page)).toEqual([400, 200]);
});

test("A tooltip in a transformed dialog of the application stands over its trigger", async ({ page }) => {
  await open(page, "?case=scaled");
  const trigger = page.getByRole("button", { name: "Tipped" });
  await trigger.hover();
  const tip = page.getByRole("tooltip");
  await expect(tip).toBeVisible();
  await expect
    .poll(async () => {
      const a = (await trigger.boundingBox())!;
      const b = (await tip.boundingBox())!;
      /* Within a pixel: the tip's size is read in whole pixels. */
      return Math.abs(a.x + a.width / 2 - (b.x + b.width / 2)) <= 1 && Math.abs(a.y - (b.y + b.height) - 8) <= 1;
    })
    .toBe(true);
});

test("A modal that scales in ends as large as the window", async ({ page }) => {
  await open(page, "?case=scaled");
  await page.getByRole("button", { name: "Open modal" }).click();
  const dialog = page.getByRole("dialog", { name: "Own" });
  await expect(dialog).toBeVisible();
  const size = page.viewportSize()!;
  await expect.poll(async () => dialog.evaluate((node) => [node.getBoundingClientRect().width, node.getBoundingClientRect().height])).toEqual([size.width, size.height]);
});

test("A spinner takes the width and height it is given", async ({ page }) => {
  await open(page, "?case=spinner");
  /* The laid-out width: the box of a turning element is larger. */
  const edge = (id: string) => page.getByTestId(id).evaluate((node) => [getComputedStyle(node).width, getComputedStyle(node).height]);
  for (const id of ["attributes", "string", "size"]) expect(await edge(id), id).toEqual(["32px", "32px"]);
  expect(await edge("plain")).toEqual(["14px", "14px"]);
});
