/* A growing Textarea follows its width: narrowed, the text wraps into more lines and the field with it. */

import { test, expect } from "@playwright/test";
import { openExample } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Behaviour tests only once (light)");

test("A growing Textarea grows when it is narrowed or shown only later", { tag: "@quick" }, async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openExample(page, "textarea", "grow-with-the-text");
  const field = page.locator('[data-example="grow-with-the-text"] textarea');
  const cut = () => field.evaluate((el) => el.scrollHeight - el.clientHeight);
  /* The FormField around the example, and two frames so that the change is seen before the next one. */
  const resize = (css: string) =>
    field.evaluate(async (el, value) => {
      el.closest("div")!.parentElement!.style.cssText = value;
      for (let i = 0; i < 2; i++) await new Promise((frame) => requestAnimationFrame(frame));
    }, css);
  const height = async () => (await field.boundingBox())!.height;

  const wide = await height();
  await resize("max-width: 160px");
  await expect.poll(height).toBeGreaterThan(wide);
  await expect.poll(cut).toBeLessThanOrEqual(1);

  await resize("display: none");
  await resize("max-width: 200px");
  await expect.poll(cut).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
