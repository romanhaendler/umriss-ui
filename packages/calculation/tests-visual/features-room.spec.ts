/* The calculation in the places an application puts it: narrow, in a parent
   that asks for its width, under an inherited `nowrap` or `center`. Words stay
   whole, and nothing lies on anything. */

import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { open, openExample, openScenario } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "behaviour tests once only (light)");

const example = (page: Page, id: string) => page.locator(`[data-example="${id}"]`);
const frameOf = (page: Page, id: string) => example(page, id).locator("[class*=_frame_]").first();
const setWidth = async (frame: Locator, width: number) => {
  await frame.evaluate((el, w) => void ((el as HTMLElement).style.width = `${w}px`), width);
  /* Two frames: the component measures itself and answers. */
  await frame.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
};

/** The words of labels and units that stand on two lines. */
const broken = (frame: Locator) =>
  frame.evaluate((el) =>
    [...el.querySelectorAll("[class*=_label_], [class*=_unit_]")].flatMap((cell) =>
      [...cell.childNodes].flatMap((node) =>
        [...(node.textContent ?? "").matchAll(/\S+/g)].flatMap((word) => {
          if (node.nodeType !== Node.TEXT_NODE) return [];
          const range = document.createRange();
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          return range.getClientRects().length > 1 ? [word[0]] : [];
        }),
      ),
    ),
  );

/** The lines on which the label lies on the number or its unit. */
const overlapping = (frame: Locator) =>
  frame.evaluate((el) =>
    [...el.querySelectorAll("[class*=_line_]")].flatMap((line) => {
      const box = (node: Element) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return range.getBoundingClientRect();
      };
      const label = line.querySelector("[class*=_label_]");
      if (!label || !label.getClientRects().length) return [];
      const a = box(label);
      return [...line.querySelectorAll("[class*=_amount_], [class*=_unit_]")].some((one) => {
        const b = box(one);
        return b.width > 0 && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
      })
        ? [label.textContent]
        : [];
    }),
  );

test("a single value keeps its words whole in every width, with a long unit", async ({ page }) => {
  await openExample(page, "calculation", "oee");
  const frame = frameOf(page, "oee");
  await frame.evaluate((el) => {
    for (const unit of el.querySelectorAll("[class*=_unit_]")) if (unit.textContent) unit.textContent = "pieces per hour";
  });
  for (const width of [600, 560, 420, 360, 320, 280]) {
    await setWidth(frame, width);
    expect(await broken(frame), `${width} px`).toEqual([]);
    expect(await overlapping(frame), `${width} px`).toEqual([]);
  }
});

test("metrics keep their labels' words whole on the way down", async ({ page }) => {
  await openExample(page, "metrics", "whole-company");
  const frame = frameOf(page, "whole-company");
  /* Ordinary names, two words each, beside an assessment that says something. */
  await frame.evaluate((el) => {
    const names = ["Customer service", "Service desk", "Returns department", "Correction booking"];
    el.querySelectorAll("[class*=_label_]").forEach((label, i) => void (label.textContent = names[i % names.length]!));
    const note = document.createElement("span");
    note.textContent = "Full-time equivalents is missing";
    el.querySelector("[class*=_line_] [class*=_assessment_]")!.append(note);
  });
  for (let width = 700; width >= 320; width -= 10) {
    await setWidth(frame, width);
    expect(await broken(frame), `${width} px`).toEqual([]);
  }
});

test("the names of a folded line stand in room to be read, or not at all", async ({ page }) => {
  await openExample(page, "calculation", "oee");
  const frame = frameOf(page, "oee");
  /* Long names leave the formula's column little. */
  await frame.evaluate((el) => el.querySelectorAll("[class*=_label_]").forEach((label) => void (label.textContent += " of the northern hall, all lines")));
  for (let width = 760; width >= 550; width -= 10) {
    await setWidth(frame, width);
    const smudges = await frame.evaluate((el) => [...el.querySelectorAll<HTMLElement>("[class*=_line_] [class*=_names_]")].filter((one) => one.textContent && one.checkVisibility({ visibilityProperty: true }) && one.clientWidth < 64).length);
    expect(smudges, `${width} px`).toBe(0);
  }
});

test("on a narrow surface no derivation's line runs through a deeper row's arrow or sign", async ({ page }) => {
  await openExample(page, "metrics", "whole-company");
  const frame = frameOf(page, "whole-company");
  await setWidth(frame, 300);
  for (let button = frame.locator('button[aria-expanded="false"]:visible'); (await button.count()) > 0; ) await button.first().click();
  /* Three levels deeper, as a long tree is. */
  await frame.evaluate((el) =>
    el.querySelectorAll<HTMLElement>("[style*=--_calculation-depth]").forEach((one) => one.style.setProperty("--_calculation-depth", String(Number(one.style.getPropertyValue("--_calculation-depth")) * 3))),
  );
  /* A row's arrow stands in its disclosure's square, which the line of a level above must leave alone. */
  const crossed = await frame.evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>("ul[class*=_derivation_]")].flatMap((list) => {
      const line = getComputedStyle(list, "::before");
      const left = list.getBoundingClientRect().left + parseFloat(line.left);
      const right = left + parseFloat(line.width);
      return [...list.querySelectorAll("[class*=_disclosure_]")].flatMap((mark) => {
        const box = mark.getBoundingClientRect();
        return right > left && box.width > 0 && box.left < right - 0.5 && left < box.right - 0.5 ? [`${Math.round(left)} in ${Math.round(box.left)}`] : [];
      });
    }),
  );
  expect(crossed).toEqual([]);
});

test("in a parent that asks for its width the calculation has one", async ({ page }) => {
  await openExample(page, "calculation", "invoice");
  const frame = frameOf(page, "invoice");
  await frame.evaluate((el) => {
    const wrap = document.createElement("div");
    wrap.style.display = "inline-block";
    el.before(wrap);
    wrap.append(el);
  });
  expect((await frame.boundingBox())!.width).toBeGreaterThan(250);
});

test("an inherited nowrap and center change neither the lines nor their places", async ({ page }) => {
  await openExample(page, "calculation", "invoice");
  const frame = frameOf(page, "invoice");
  await setWidth(frame, 420);
  await frame.locator("[class*=_label_]").first().evaluate((el) => void (el.textContent = "Desk lamps with a light of its own for every desk in the northern office"));
  const places = () =>
    frame.evaluate((el) =>
      [...el.querySelectorAll("[class*=_label_]")].map((label) => {
        const range = document.createRange();
        range.selectNodeContents(label);
        const box = range.getBoundingClientRect();
        return [Math.round(box.x), Math.round(box.width)];
      }),
    );
  const before = await places();
  await frame.evaluate((el) => Object.assign((el.parentElement as HTMLElement).style, { whiteSpace: "nowrap", textAlign: "center" }));
  expect(await places()).toEqual(before);
});

test("opening a line moves no figure sideways", async ({ page }) => {
  await openExample(page, "calculation", "invoice");
  const target = example(page, "invoice");
  const result = frameOf(page, "invoice").locator('[data-kind="result"] > [class*=_amount_]');
  const right = async () => {
    const box = (await result.boundingBox())!;
    return box.x + box.width;
  };
  const before = await right();
  for (const name of ["Show how Desk lamps, LED is derived", "Show how Discount is derived", "Show how Printer paper is derived"]) {
    await target.getByRole("button", { name }).click();
    expect(await right(), name).toBeCloseTo(before, 0);
  }
});

/* The demo shell's part. */

test("a scenario's marks cover nothing of the spot they name", async ({ page }) => {
  await openScenario(page, "explain-the-shifts-oee");
  const covered = await page.locator(".scenarioStage").first().evaluate((stage) =>
    [...stage.querySelectorAll(".calloutMark")].flatMap((mark) => {
      const spot = stage.querySelector(`[data-callout="${mark.textContent}"]`)!.getBoundingClientRect();
      const box = mark.getBoundingClientRect();
      return box.right > spot.left + 0.5 && box.bottom > spot.top + 0.5 && box.left < spot.right && box.top < spot.bottom ? [mark.textContent] : [];
    }),
  );
  expect(covered).toEqual([]);
});

test("a sentence's link on a props section has the library's colour, not the browser's", async ({ page }) => {
  await open(page, "what-can-go-wrong");
  const link = page.locator(".apiInherited a").first();
  expect(await link.evaluate((el) => getComputedStyle(el).color)).not.toBe("rgb(0, 0, 238)");
});

test("on a phone the rule above a subtotal lies over its label, not through it", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page, "worked-examples");
  const rows = await page.locator("[data-two-lines] [class*=_line_]:is([data-kind=interim], [data-closing])").evaluateAll((lines) => lines.map((line) => getComputedStyle(line, "::before").gridRowStart));
  expect(rows.length).toBeGreaterThan(0);
  expect(new Set(rows)).toEqual(new Set(["1"]));
});

test("a long unit without a space keeps the operator off the frame's edge and nothing scrolls sideways", async ({ page }) => {
  await openExample(page, "calculation", "oee");
  const frame = frameOf(page, "oee");
  await frame.evaluate((el) => {
    for (const unit of el.querySelectorAll("[class*=_unit_]")) if (unit.textContent) unit.textContent = "€/Instandhaltungsstunde";
  });
  await setWidth(frame, 312);
  const { over, inset } = await frame.evaluate((el) => ({
    over: el.scrollWidth - el.clientWidth,
    inset: Math.min(...[...el.querySelectorAll("[class*=_operator_]")].filter((one) => one.textContent!.trim() && one.getBoundingClientRect().width > 0).map((one) => one.getBoundingClientRect().left - el.getBoundingClientRect().left)),
  }));
  expect(over).toBeLessThanOrEqual(0);
  expect(inset).toBeGreaterThanOrEqual(8);
});

test("a scaled box takes its second line at the same width as an unscaled one", async ({ page }) => {
  await openExample(page, "calculation", "oee");
  const frame = frameOf(page, "oee");
  await frame.evaluate((el) => {
    for (const label of el.querySelectorAll("[class*=_label_]")) label.textContent = "Instandhaltungsaufwendungen";
  });
  const answers = async (scale: number) => {
    await frame.evaluate((el, by) => void (el.parentElement!.style.transform = `scale(${by})`), scale);
    const found: string[] = [];
    for (let width = 620; width >= 260; width -= 12) {
      await setWidth(frame, width);
      found.push(`${width} ${await frame.evaluate((el) => el.matches("[data-two-lines]"))}`);
    }
    return found;
  };
  const plain = await answers(1);
  expect(new Set(plain.map((one) => one.split(" ")[1])).size).toBe(2);
  expect(await answers(0.7)).toEqual(plain);
});
