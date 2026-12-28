/* A plan prints at the page's width and in the page's colours (Chromium only:
   `page.pdf()` is).

   What is read is what the schedule's own listener on matchMedia("print") left:
   the test registers one after it, so it sees the print layout before the page
   is printed. */

import { test, expect, type Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";
import { overprinted, sheets } from "@umriss-ui/demo/checks/sheets";
import { openExample } from "./navigation";

test.beforeEach(({ browserName }) => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
  test.skip(browserName !== "chromium", "page.pdf() is Chromium's");
});

/** What the first plot of the example shows - on paper, the first row of its
    sheets: its width, its canvas' own width in CSS pixels, and the colour of its
    topmost lane's ground. */
const read = () => {
  const example = document.querySelector('[data-example="bar-labels"]') as HTMLElement;
  const plot = (example.querySelector("[data-schedule-sheets] canvas")?.parentElement ?? example.querySelector("[data-schedule-plot]")) as HTMLElement;
  const canvas = plot.querySelector("canvas") as HTMLCanvasElement;
  const bar = plot.querySelector("[data-bar-label]") as HTMLElement;
  return {
    plot: plot.clientWidth,
    canvas: canvas.width / devicePixelRatio,
    bar: [...canvas.getContext("2d")!.getImageData((bar.offsetLeft + 2) * devicePixelRatio, (bar.offsetTop + bar.offsetHeight / 2) * devicePixelRatio, 1, 1).data].join(),
    adjust: getComputedStyle(bar).printColorAdjust,
  };
};

async function print(page: Page) {
  await page.evaluate((source) => {
    const read = new Function(`return (${source})()`);
    matchMedia("print").addEventListener("change", (event) => {
      if (event.matches) (window as unknown as { printed: unknown }).printed = read();
    });
  }, read.toString());
  await page.pdf({ format: "A4" });
  return page.evaluate(() => (window as unknown as { printed: ReturnType<typeof read> }).printed);
}

test("the canvas is drawn at the printed width, the labels in their colour", async ({ page }) => {
  await openExample(page, "bar-labels", "bar-labels");
  const screen = await page.evaluate(read);
  const printed = await print(page);
  expect(printed.plot).toBeLessThan(screen.plot);
  expect(printed.canvas).toBeCloseTo(printed.plot, 0);
  expect(printed.adjust).toBe("exact");
  /* The way back: the screen as it was. */
  await expect.poll(() => page.evaluate(read)).toEqual(screen);
});

test("printed from the dark theme, the canvas takes the light colours", async ({ page }) => {
  await openExample(page, "bar-labels", "bar-labels");
  const light = (await page.evaluate(read)).bar;
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(async () => (await page.evaluate(read)).bar).not.toBe(light);
  const dark = await page.evaluate(read);
  expect((await print(page)).bar).toBe(light);
  await expect.poll(() => page.evaluate(read)).toEqual(dark);
});

test("paper shows no table button, and an open table all the same", async ({ page }) => {
  await openExample(page, "tooltip", "read-the-plan-as-a-table");
  const example = page.locator('[data-example="read-the-plan-as-a-table"]');
  const key = example.getByRole("button", { name: "Show data" });
  await expect(key).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(key).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await key.click();
  await page.emulateMedia({ media: "print" });
  await expect(example.getByRole("table")).toBeVisible();
  await expect(example.getByRole("button", { name: /data/ })).toHaveCount(0);
});

test("an open table prints every row, and nothing of the plot beneath it", async ({ page }) => {
  const open = await fixtures(import.meta.url)("print");
  await open(page);
  await page.getByRole("button", { name: "Show data" }).click();
  const screen = await page.getByRole("figure").or(page.locator("[data-schedule-plot]")).first().boundingBox();
  const { text } = await sheets(page);
  const printed = text.join("\n");
  expect(new Set(printed.match(/Step \d+ of 60/g)).size).toBe(60);
  expect(printed).toContain("After the plan.");
  /* The lane headers beside the plot are not there: a machine stands in the table's rows alone. */
  expect(printed.match(/Machine 30\b/g)).toHaveLength(2);
  expect(text.every((sheet) => /Step|Before/.test(sheet))).toBe(true);
  await expect.poll(() => page.getByRole("figure").or(page.locator("[data-schedule-plot]")).first().boundingBox()).toEqual(screen);
});

test("every lane prints, each sheet under the axis, and the screen keeps its place", async ({ page }) => {
  const open = await fixtures(import.meta.url)("print");
  await open(page);
  const plot = page.locator("[data-schedule-plot]");
  await plot.hover();
  await page.mouse.wheel(0, 200);
  const first = page.locator('[data-lane="m1"]');
  await expect.poll(async () => (await first.boundingBox())!.y).toBeLessThan((await plot.boundingBox())!.y);
  const screen = [await plot.boundingBox(), await first.boundingBox()];
  /* Landscape, so that thirty lanes take two sheets. */
  const { words, text } = await sheets(page, { landscape: true });
  expect(text.length).toBeGreaterThan(1);
  /* A lane's name, and on the same sheet and line its two steps. */
  for (let lane = 1; lane <= 30; lane++) {
    const on = words.flatMap((sheet, n) =>
      sheet.flatMap((word, i) => (word.text === "Machine" && sheet[i + 1]?.text === String(lane) ? [{ n, top: word.top }] : [])),
    );
    expect(on, `Machine ${lane}`).toHaveLength(1);
    const { n, top } = on[0]!;
    for (const step of [2 * lane - 1, 2 * lane]) {
      const at = words[n]!.filter((word, i) => word.text === "Step" && words[n]![i + 1]?.text === String(step) && Math.abs(word.top - top) < 6);
      expect(at, `Step ${step} beside Machine ${lane}`).toHaveLength(1);
    }
  }
  for (const sheet of text.filter((sheet) => /Machine \d/.test(sheet))) {
    expect(sheet).toMatch(/Mar\w* 17|17 Mar/);
    expect(sheet).toContain("12:00");
  }
  await expect.poll(async () => [await plot.boundingBox(), await first.boundingBox()]).toEqual(screen);
});

/* The browser counts the sheets, and a grid sizes itself, while the sheets
   still stand at the screen's width: what is placed in screen pixels would
   stick out of them. */
test("in a grid, what follows the plan stands after it", async ({ page }) => {
  const open = await fixtures(import.meta.url)("print");
  await open(page, "?grid");
  await expect(page.locator("[data-bar-label]").first()).toBeVisible();
  const printed = await sheets(page);
  /* Nothing sticks out of the paper: the page is not shrunk, its own 12 pt text stands at 12 pt. */
  const [before] = printed.words[0]!;
  expect(before!.bottom - before!.top).toBeCloseTo(12, 0);
  expect(overprinted(printed)).toEqual([]);
  expect(printed.text.at(-1)).toMatch(/Step 60 of 60[\s\S]*After the plan\./);
});
