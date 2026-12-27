/* A chart under CSS `zoom` or `transform: scale` - a zoomed page part, a dialog
   scaling in - is laid out as without: the same labels at the same places of
   its own pixels, and the pointer on the reading it points at. */

import { test, expect, type Page } from "@playwright/test";
import { nextFrame } from "@umriss-ui/demo/checks/navigation";
import { openExample } from "./navigation";

test.beforeEach(async ({ page }) => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
  await page.clock.setFixedTime(new Date("2026-03-17T10:30:00"));
});

async function read(page: Page, css: string) {
  await page.addInitScript((rule) => {
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = `[data-example="multi-series"] { width: 500px; ${rule} }`;
      document.head.append(style);
    });
  }, css);
  await page.goto("about:blank");
  await openExample(page, "line", "multi-series");
  const plot = page.locator('[data-example="multi-series"] .uc-plot').first();
  await plot.scrollIntoViewIfNeeded();
  await nextFrame(page);
  const laid = await plot.evaluate((el: HTMLElement) => ({
    width: el.offsetWidth,
    canvas: parseFloat(el.querySelector("canvas")!.style.width),
    labels: [...el.querySelectorAll<HTMLElement>(".uc-axis-x .uc-tick-label")].map(
      (l) => l.parentElement!.offsetLeft + l.offsetLeft + l.offsetWidth / 2,
    ),
  }));
  const box = (await plot.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5);
  await nextFrame(page);
  const head = await page.locator('[data-example="multi-series"] .uc-tooltip').first().innerText();
  return { ...laid, head: head.split("\n")[0] };
}

for (const css of ["zoom: 1.5", "transform: scale(0.7); transform-origin: 0 0"]) {
  test(`laid out and pointed at as without: ${css}`, async ({ page, context }) => {
    const plain = await read(await context.newPage(), "");
    const scaled = await read(page, css);
    // Same width of its own: same picture, only shown at another size.
    expect(scaled.width).toBe(plain.width);
    expect(Math.abs(scaled.canvas - scaled.width)).toBeLessThanOrEqual(1);
    expect(scaled.labels.length).toBe(plain.labels.length);
    scaled.labels.forEach((x, i) => expect(Math.abs(x - plain.labels[i]!)).toBeLessThanOrEqual(1.5));
    // Within one reading: the pointer is placed in whole screen pixels.
    const minutes = (head: string) => Number(head.slice(-5, -3)) * 60 + Number(head.slice(-2));
    expect(Math.abs(minutes(scaled.head!) - minutes(plain.head!))).toBeLessThanOrEqual(5);
  });
}
