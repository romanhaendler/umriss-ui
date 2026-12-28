/* The fields where the room runs out: what gives way, what stays inside its frame. Boxes, not pictures. */

import { test, expect, type Locator } from "@playwright/test";
import { openExample } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Behaviour tests only once (light)");

const narrow = (locator: Locator, width: number) => locator.evaluate((node, width) => (node.style.width = `${width}px`), width);
/** Px by which any child stands outside its element's box. */
const outside = (locator: Locator) =>
  locator.evaluate((node) => {
    const frame = node.getBoundingClientRect();
    return Math.max(
      0,
      ...Array.from(node.querySelectorAll("*"), (child) => child.getBoundingClientRect())
        .filter((box) => box.width > 0 && box.height > 0)
        .map((box) => Math.max(box.right - frame.right, frame.left - box.left)),
    );
  });
/** Characters of its own type a field's value has room for. */
const room = (input: Locator) =>
  input.evaluate((node: HTMLInputElement) => {
    const style = getComputedStyle(node);
    const probe = document.createElement("span");
    probe.style.cssText = "position:absolute;width:1ch";
    probe.style.fontFamily = style.fontFamily;
    probe.style.fontSize = style.fontSize;
    node.parentElement!.append(probe);
    const ch = probe.getBoundingClientRect().width;
    probe.remove();
    return (node.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) / ch;
  });
/** The element with a class of a module swapped for another of the same module. */
const addClass = (locator: Locator, known: string, added: string) =>
  locator.evaluate(
    (node, [known, added]) => {
      const name = Array.from(node.classList).find((each) => each.includes(`_${known}_`) || each.startsWith(`${known}`));
      const sheet = Array.from(document.styleSheets).flatMap((each) => {
        const walk = (rules: CSSRuleList): string[] =>
          Array.from(rules).flatMap((rule) => [(rule as CSSStyleRule).selectorText ?? "", ...((rule as CSSGroupingRule).cssRules ? walk((rule as CSSGroupingRule).cssRules) : [])]);
        return walk(each.cssRules);
      });
      const module = name!.replace(known!, added!).replace(/\d+$/, "");
      const found = sheet.join(" ").match(new RegExp(`\\.(${module}[\\w-]*)`));
      node.classList.add(found![1]!);
    },
    [known, added],
  );

test("a long unit gives way before the number does", async ({ page }) => {
  await openExample(page, "numberinput", "units-and-decimals");
  const input = page.getByRole("textbox", { name: "Monthly budget" });
  const field = input.locator("xpath=..");
  await field.evaluate((node) => {
    for (const unit of node.querySelectorAll(":scope > [id$='prefix'], :scope > [id$='suffix']")) unit.textContent = "Kilowatt hours per year and square metre";
  });
  for (const width of [220, 160]) {
    await narrow(field, width);
    expect(await room(input), `${width}px`).toBeGreaterThanOrEqual(5.5);
    expect(await outside(field), `${width}px`).toBeLessThanOrEqual(0.5);
  }
  for (const width of [100, 60]) {
    await narrow(field, width);
    expect(await outside(field), `${width}px`).toBeLessThanOrEqual(0.5);
  }
});

test("a long slot gives way before the value does", async ({ page }) => {
  await openExample(page, "input", "units-in-the-frame");
  const input = page.locator('[data-example="units-in-the-frame"] input').first();
  const field = input.locator("xpath=..");
  await field.evaluate((node) => {
    for (const slot of node.querySelectorAll(":scope > span")) slot.textContent = "https://a-very-long-host.example.org/";
  });
  await narrow(field, 220);
  expect(await room(input)).toBeGreaterThanOrEqual(5.5);
  for (const width of [220, 100, 60]) {
    await narrow(field, width);
    expect(await outside(field), `${width}px`).toBeLessThanOrEqual(0.5);
  }
});

test("a range slider in a row keeps its readout beside the track", async ({ page }) => {
  await openExample(page, "rangeslider", "an-acceptable-band");
  const group = page.locator('[data-example="an-acceptable-band"] [role="group"]').first();
  await group.evaluate((node) => {
    const row = document.createElement("div");
    row.style.cssText = "display:flex;gap:8px;width:700px";
    node.replaceWith(row);
    row.append(node);
  });
  const [track, readout] = await Promise.all([group.locator(":scope > div").boundingBox(), group.locator(":scope > span").boundingBox()]);
  expect(readout!.y).toBeLessThan(track!.y + track!.height);
});

test("a pair of long figures stays inside a narrow range slider", async ({ page }) => {
  await openExample(page, "rangeslider", "an-acceptable-band");
  const group = page.locator('[data-example="an-acceptable-band"] [role="group"]').first();
  await group.locator(":scope > span").evaluate((node) => (node.textContent = "1,000 – 900,000"));
  await narrow(group, 100);
  expect(await outside(group)).toBeLessThanOrEqual(0.5);
});

test("near marks' labels do not print over each other", async ({ page }) => {
  await openExample(page, "slider", "units-and-marks");
  const slider = page.locator('[data-example="units-and-marks"] input[type="range"]').first().locator("xpath=../..");
  await slider.evaluate((node) => {
    for (const label of node.querySelectorAll("[data-mark] > span")) label.textContent = "Recommended maximum";
  });
  for (const width of [300, 200, 120, 70]) {
    await narrow(slider, width);
    await expect
      .poll(() =>
        slider.evaluate((node) => {
          const boxes = Array.from(node.querySelectorAll<HTMLElement>("[data-mark] > span"))
            .filter((label) => getComputedStyle(label).visibility === "visible")
            .map((label) => label.getBoundingClientRect());
          return boxes.some((a, i) => boxes.slice(i + 1).some((b) => a.right > b.left && b.right > a.left && a.bottom > b.top && b.bottom > a.top));
        }),
      )
      .toBe(false);
  }
});

test("a long segment gives way before the short ones", async ({ page }) => {
  await openExample(page, "segmentedcontrol", "segmented-control");
  const control = page.locator('[data-example="segmented-control"] [role="radiogroup"]').first();
  const words = control.locator("label > span:last-child");
  await words.first().evaluate((node) => (node.textContent = "All stations in the northern region of the country"));
  await control.evaluate((node) => (node.style.maxWidth = "260px"));
  const cuts = await words.evaluateAll((nodes) => nodes.map((node) => node.scrollWidth - node.clientWidth));
  expect(cuts[0]).toBeGreaterThan(0);
  expect(Math.max(...cuts.slice(1))).toBeLessThanOrEqual(0);
});

test("a segment's air gives way before its word is cut", async ({ page }) => {
  await openExample(page, "segmentedcontrol", "a-theme-switch");
  const control = page.locator('[data-example="a-theme-switch"] [role="radiogroup"]').first();
  const { width } = (await control.boundingBox())!;
  await narrow(control, width - 24);
  const cuts = await control.locator("label > span:last-of-type").evaluateAll((nodes) => nodes.map((node) => node.scrollWidth - node.clientWidth));
  expect(Math.max(...cuts)).toBeLessThanOrEqual(0);
  expect(await outside(control)).toBe(0);
});

test("the options of a small radio row stand further apart than a dot from its word", async ({ page }) => {
  await openExample(page, "radiogroup", "side-by-side");
  const group = page.locator('[data-example="side-by-side"] [role="radiogroup"]').first();
  await addClass(group, "horizontal", "sm");
  const gaps = await group.evaluate((node) => [parseFloat(getComputedStyle(node).columnGap), parseFloat(getComputedStyle(node.querySelector("label")!).columnGap)]);
  expect(gaps[0]).toBeGreaterThan(gaps[1]! * 1.5);
});

test("the file button stays inside a narrow zone", async ({ page }) => {
  await openExample(page, "fileinput", "several-files");
  const zone = page.locator('[data-example="several-files"] input[type="file"]').first().locator("xpath=../..");
  await zone.evaluate((node) => (node.querySelector("input + span")!.textContent = "Dateien auswählen"));
  for (const width of [160, 120]) {
    await narrow(zone, width);
    expect(await outside(zone), `${width}px`).toBeLessThanOrEqual(0.5);
  }
});

test("a textarea of one row is as tall as an input, and writes on its inset", async ({ page }) => {
  await openExample(page, "textarea", "text-area");
  const area = page.locator('[data-example="text-area"] textarea').first();
  await area.evaluate((node: HTMLTextAreaElement) => {
    node.rows = 1;
    node.style.minHeight = "0";
    node.style.height = "";
  });
  await addClass(area, "textarea", "single");
  expect((await area.boundingBox())!.height).toBeCloseTo(32, 0);
  await addClass(area, "textarea", "sm");
  expect((await area.boundingBox())!.height).toBeCloseTo(26, 0);
  expect(await area.evaluate((node) => getComputedStyle(node).paddingLeft)).toBe("12px");
});

test("a disabled select is dimmed once", async ({ page }) => {
  await openExample(page, "select", "states");
  const select = page.locator('[data-example="states"] select:disabled').first();
  expect(await select.evaluate((node) => getComputedStyle(node).opacity)).toBe("1");
});

test("a colour field's swatch is drawn whole and does not push the value off its line", { tag: "@quick" }, async ({ page }) => {
  await openExample(page, "colorpicker", "a-colour");
  const swatch = page.locator("[class*=_swatch_]").first();
  const cut = await swatch.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const clip = node.parentElement!.getBoundingClientRect();
    return Math.max(clip.top - box.top, box.bottom - clip.bottom, 0);
  });
  expect(cut).toBeLessThan(0.1);
  const textTop = () =>
    swatch.evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node.nextSibling!);
      return range.getBoundingClientRect().top - node.closest("button")!.getBoundingClientRect().top;
    });
  const beside = await textTop();
  await swatch.evaluate((node) => (node.style.display = "none"));
  expect(Math.abs(beside - (await textTop()))).toBeLessThan(0.25);
});

test("a colour field's swatch is drawn whole and does not push the value off its line", { tag: "@quick" }, async ({ page }) => {
  await openExample(page, "colorpicker", "a-colour");
  const swatch = page.locator("[class*=_swatch_]").first();
  const cut = await swatch.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const clip = node.parentElement!.getBoundingClientRect();
    return Math.max(clip.top - box.top, box.bottom - clip.bottom, 0);
  });
  expect(cut).toBeLessThan(0.1);
  const textTop = () =>
    swatch.evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node.nextSibling!);
      return range.getBoundingClientRect().top - node.closest("button")!.getBoundingClientRect().top;
    });
  const beside = await textTop();
  await swatch.evaluate((node) => (node.style.display = "none"));
  expect(Math.abs(beside - (await textTop()))).toBeLessThan(0.25);
});

test("a number field shows as many characters in a wider place as in a narrower one", { tag: "@quick" }, async ({ page }) => {
  const input = page.getByRole("textbox", { name: "Monthly budget" });
  const field = input.locator("xpath=..");
  const shortfalls: string[] = [];
  for (const sm of [false, true]) {
    await openExample(page, "numberinput", "units-and-decimals");
    if (sm) await addClass(field, "wrapper", "sm");
    /* The unit first: without one its element is gone for good. */
    for (const unit of ["EUR", ""]) {
      for (const chars of [6, 3]) {
        await field.evaluate(
          (node, [unit, chars]) => {
            for (const each of node.querySelectorAll<HTMLElement>(":scope > [id$='prefix'], :scope > [id$='suffix']")) {
              if (unit) each.textContent = unit as string;
              else each.remove();
            }
            (node as HTMLElement).style.setProperty("--_keep", String(chars));
          },
          [unit, chars] as const,
        );
        let best = 0;
        for (let width = 40; width <= 200; width += 4) {
          await narrow(field, width);
          // Half a character of play: the field's `ch` is not the figures' own.
          const shown = Math.min(chars, await room(input));
          if (shown < best - 0.5) shortfalls.push(`${sm ? "sm " : ""}${unit} chars ${chars} at ${width}px: ${shown.toFixed(1)} of ${best.toFixed(1)}`);
          best = Math.max(best, shown);
        }
      }
    }
  }
  expect(shortfalls).toEqual([]);
});

test("a number field as wide as its own `chars` keeps its steppers", async ({ page }) => {
  await openExample(page, "numberinput", "units-and-decimals");
  const field = page.getByRole("textbox", { name: "Monthly budget" }).locator("xpath=..");
  await field.evaluate((node) => {
    for (const unit of node.querySelectorAll(":scope > [id$='prefix'], :scope > [id$='suffix']")) unit.remove();
    (node as HTMLElement).style.setProperty("--_keep", "3");
    (node as HTMLElement).style.setProperty("--_chars", "3");
    (node as HTMLElement).style.width = "max-content";
    node.parentElement!.style.cssText = "display:flex";
  });
  expect((await field.getByRole("button").first().boundingBox())!.width).toBeGreaterThan(16);
});
