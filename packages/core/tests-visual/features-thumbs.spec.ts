/* Under a finger the range slider's whole line takes the thumb nearer to it:
   a press beside a thumb grabs it without moving it, and drags it from there. */

import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openExample } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Behaviour only once (light)");
test.use({ hasTouch: true, isMobile: true });

/** A finger that goes down, and then along by `by` px. */
const finger = async (page: Page, x: number, y: number, by: number) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let step = 1; step <= (by === 0 ? 0 : 4); step += 1) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (by * step) / 4, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};

test("a press beside a thumb takes the nearer one", async ({ page }) => {
  await openExample(page, "rangeslider", "an-acceptable-band");
  const example = page.locator(`[data-example="an-acceptable-band"]`);
  const from = example.getByRole("slider", { name: "Lower value" });
  const to = example.getByRole("slider", { name: "Upper value" });
  await from.scrollIntoViewIfNeeded();
  const box = (await from.boundingBox())!;
  const at = (value: number) => box.x + 7 + ((box.width - 14) * value) / 100;
  const beside = box.y + 2; // above the 14 px disc, inside the line's 24 px
  await finger(page, at(20) + 9, beside, 0);
  await expect(from).toHaveValue("20");
  await finger(page, at(20) + 9, beside, box.width * 0.2);
  await expect.poll(async () => Number(await from.inputValue())).toBeGreaterThanOrEqual(35);
  await expect(to).toHaveValue("70");
  /* Two thumbs close together: the nearer one goes. */
  const low = Number(await from.inputValue());
  await to.focus();
  while (Number(await to.inputValue()) > low + 10) await page.keyboard.press("ArrowLeft");
  await finger(page, at(low + 10) + 3, beside, box.width * 0.2);
  await expect(from).toHaveValue(String(low));
  await expect.poll(async () => Number(await to.inputValue())).toBeGreaterThan(low + 20);
});
