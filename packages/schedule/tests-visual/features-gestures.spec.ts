/* Gestures as a browser delivers them: the held bar beside its ghost, an edge
   that waits for the hand to head for it, and a right click during a drag. */

import { test, expect } from "@playwright/test";
import { openExample } from "./navigation";
import { DAY_OF_PLAN, at, plotOf } from "./plot";

test.beforeEach(async ({ page }) => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
  await page.clock.setFixedTime(new Date("2026-03-17T10:30:00"));
});

/** Lets the page draw `count` frames: the auto-pan moves once in each. */
const frames = (page: import("@playwright/test").Page, count: number) =>
  page.evaluate(
    (n) => new Promise<void>((done) => { let left = n; const next = () => (--left < 0 ? done() : requestAnimationFrame(next)); next(); }),
    count,
  );

async function open(page: import("@playwright/test").Page) {
  await openExample(page, "move-and-lane", "move-to-another-lane");
  const example = page.locator('[data-example="move-to-another-lane"]');
  return { example, plot: await plotOf(page, example, DAY_OF_PLAN) };
}

test("the bar in the hand stands faded while its ghost is out", async ({ page }) => {
  const { example, plot } = await open(page);
  /* The alpha of the data canvas inside the bar, clear of its label and rail. */
  const alpha = () =>
    example.locator("[data-schedule-plot] canvas").first().evaluate(
      (canvas: HTMLCanvasElement, [x, y]) => {
        const box = canvas.getBoundingClientRect();
        const density = canvas.width / box.width;
        return canvas.getContext("2d")!.getImageData((x! - box.x) * density, (y! - box.y) * density, 1, 1).data[3]!;
      },
      [plot.x(14, 20), plot.y("van-402") - 8],
    );
  const before = await alpha();
  await page.mouse.move(plot.x(13, 45), plot.y("van-402"));
  await page.mouse.down();
  await page.mouse.move(plot.x(9), plot.y("van-402"), { steps: 5 });
  await expect.poll(alpha).toBeLessThan(before / 2);
  await page.keyboard.press("Escape");
  await expect.poll(alpha).toBe(before);
});

test("a bar taken at the edge stays until the hand heads for the edge", async ({ page }) => {
  const { example, plot } = await open(page);
  const tick = example.locator("[data-schedule-ticks] span span", { hasText: "15:00" });
  /* Pan C-2046's start to 8 px from the left edge, by the empty stretch below the work. */
  await page.mouse.move(plot.x(13), plot.y("van-402"));
  await page.keyboard.down("Shift");
  await page.mouse.wheel(plot.x(13) - plot.box.x - 8, 0);
  await page.keyboard.up("Shift");
  await frames(page, 6);
  const still = (await tick.boundingBox())!.x;
  await page.mouse.move(plot.box.x + 14, plot.y("van-402"));
  await page.mouse.down();
  await page.mouse.move(plot.box.x + 20, plot.y("van-402"));
  await expect(example.locator("[data-ghost]")).toBeVisible();
  await frames(page, 30);
  expect((await tick.boundingBox())!.x).toBeCloseTo(still, 0);
  await page.mouse.move(plot.box.x + 4, plot.y("van-402"));
  await expect.poll(async () => (await tick.boundingBox())?.x ?? Infinity).toBeGreaterThan(still + 40);
  await page.mouse.up();
});

test("a right click during a drag neither drops nor loses the bar", async ({ page }) => {
  const { example, plot } = await open(page);
  await page.mouse.move(plot.x(13, 45), plot.y("van-402"));
  await page.mouse.down();
  await page.mouse.move(plot.x(12), plot.y("van-402"), { steps: 5 });
  await page.mouse.down({ button: "right" });
  await page.mouse.up({ button: "right" });
  await expect(example.locator("[data-ghost]")).toBeVisible();
  await expect(example.locator("[data-last-intent]")).toHaveText("No intent yet");
  await page.mouse.move(plot.x(10, 45), plot.y("van-402"), { steps: 5 });
  await page.mouse.up();
  await expect(example.locator("[data-last-intent]")).toHaveText(JSON.stringify({ kind: "move", subtask: "c-2046-2", from: at(10), to: at(11, 30) }));
});
