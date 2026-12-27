/* What shows a value or a place keeps it inside: a figure in its tile, a focus
   ring whole, a trail's current page, a badge on its line. Measured boxes. */

import { test, expect, type Locator, type Page } from "@playwright/test";
import { openExample } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Geometry does not change with the theme: once (light)");

/** Which ancestors cut the focus ring of `target`: a ring lies 2px outside its
    element unless it is drawn inside. */
const cutBy = (target: Locator) =>
  target.evaluate((element) => {
    const style = getComputedStyle(element);
    if (style.boxShadow === "none") return ["no ring"];
    const out = style.boxShadow.includes("inset") ? 0 : 2;
    const box = element.getBoundingClientRect();
    const ring = { left: box.left - out, top: box.top - out, right: box.right + out, bottom: box.bottom + out };
    const cut: string[] = [];
    for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
      const s = getComputedStyle(node);
      if (s.overflowX === "visible" && s.overflowY === "visible") continue;
      const b = node.getBoundingClientRect();
      /* A clipping box with a margin paints that much beyond itself. */
      const margin = s.overflowX === "clip" ? parseFloat(s.getPropertyValue("overflow-clip-margin")) || 0 : 0;
      const by = [b.left - ring.left, b.top - ring.top, ring.right - b.right, ring.bottom - b.bottom].map((px) => px - margin);
      if (by.some((px) => px > 0.5)) cut.push(`${node.className}: ${by.map((px) => Math.round(px))}`);
    }
    return cut;
  });

test("A long figure stays in its tile, the unit beneath it", { tag: "@quick" }, async ({ page }) => {
  await openExample(page, "stat", "against-limits");
  const tile = page.locator('[data-example="against-limits"] [role="group"]').first();
  await tile.evaluate((node) => (node.style.width = "160px"));
  const boxes = () =>
    tile.evaluate((node) => {
      const row = [...node.querySelectorAll("span")].find((s) => /_valueRow_/.test(s.className))!;
      const [value, unit] = row.children as unknown as HTMLElement[];
      const right = node.getBoundingClientRect().right - parseFloat(getComputedStyle(node).paddingRight);
      const v = value!.getBoundingClientRect();
      const u = unit!.getBoundingClientRect();
      return { over: Math.max(v.right, u.right) - right, below: u.top - v.bottom };
    });
  await tile.evaluate((node) => ([...node.querySelectorAll("span")].find((s) => /_value_/.test(s.className))!.textContent = "1,234,567"));
  const wrapped = await boxes();
  expect(wrapped.over).toBeLessThanOrEqual(0.5);
  expect(wrapped.below).toBeGreaterThan(-6);
  await tile.evaluate((node) => ([...node.querySelectorAll("span")].find((s) => /_value_/.test(s.className))!.textContent = "123,456,789,012"));
  expect((await boxes()).over).toBeLessThanOrEqual(0.5);
});

test("The quality line stays clear of the verdict word", async ({ page }) => {
  await openExample(page, "stat", "against-limits");
  const gap = await page.locator('[data-example="against-limits"] [role="group"]').first().evaluate((node) => {
    const find = (name: string) => [...node.querySelectorAll("span")].find((s) => new RegExp(`_${name}_`).test(s.className))!;
    find("value").setAttribute("data-quality", "bad");
    const verdict = find("verdict") ?? find("deviation");
    return verdict.getBoundingClientRect().top - find("value").getBoundingClientRect().bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(6);
});

test("In a widget a verdict colours the figure and paints no block", async ({ page }) => {
  await openExample(page, "stat", "against-limits");
  const tile = page.locator('[data-example="against-limits"] [role="group"]').first();
  for (const verdict of ["warning", "alarm"]) {
    const seen = await tile.evaluate((node, verdict) => {
      node.parentElement!.setAttribute("data-widget-body", "");
      node.setAttribute("data-verdict", verdict);
      const value = [...node.querySelectorAll("span")].find((s) => /_value_/.test(s.className))!;
      const probe = document.createElement("span");
      probe.style.color = verdict === "alarm" ? "var(--u-color-danger-text)" : "var(--u-color-warning)";
      node.append(probe);
      const wanted = getComputedStyle(probe).color;
      probe.remove();
      return { ground: getComputedStyle(node).backgroundColor, value: getComputedStyle(value).color, wanted };
    }, verdict);
    expect(seen.ground).toBe("rgba(0, 0, 0, 0)");
    expect(seen.value).toBe(seen.wanted);
  }
});

async function byKeys(page: Page, target: Locator) {
  await page.keyboard.press("Shift");
  await target.focus();
}

test("The ring of a focused tab is whole", { tag: "@quick" }, async ({ page }) => {
  await openExample(page, "tabs", "one-view-at-a-time");
  const tab = page.getByRole("tab", { name: "Overview" });
  await byKeys(page, tab);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  expect(await cutBy(tab)).toEqual([]);
});

test("The ring of an accordion header is whole, also in a flush card", async ({ page }) => {
  await openExample(page, "accordion", "one-section-at-a-time");
  const header = page.locator("[data-example=one-section-at-a-time] h3 button").first();
  await byKeys(page, header);
  await header.evaluate((node) => {
    const accordion = node.closest("h3")!.parentElement!.parentElement!;
    const clip = document.createElement("div");
    clip.style.overflow = "hidden";
    accordion.replaceWith(clip);
    clip.append(accordion);
  });
  await byKeys(page, header);
  expect(await cutBy(header)).toEqual([]);
});

test("The ring of a field in a flush card body is whole", async ({ page }) => {
  await openExample(page, "card", "a-flush-body");
  await page.locator("[data-example=a-flush-body] pre").first().evaluate((table) => {
    const input = document.createElement("input");
    input.id = "probe";
    input.style.cssText = "display:block;width:100%;box-sizing:border-box;border:0;box-shadow:0 0 0 2px red";
    table.parentElement!.prepend(input);
  });
  await byKeys(page, page.locator("#probe"));
  expect(await cutBy(page.locator("#probe"))).toEqual([]);
});

test("The ring of a field at a splitter pane's edge is whole", async ({ page }) => {
  await openExample(page, "splitter", "two-panes");
  const pane = page.locator('[data-example="two-panes"] [role="separator"]').first().locator("xpath=preceding-sibling::div");
  const before = await pane.evaluate((node) => {
    const content = node.firstElementChild!.getBoundingClientRect();
    const input = document.createElement("input");
    input.id = "probe";
    input.style.cssText = "display:block;width:100%;box-sizing:border-box;border:0;box-shadow:0 0 0 2px red";
    node.prepend(input);
    return content.left - node.parentElement!.getBoundingClientRect().left;
  });
  await byKeys(page, page.locator("#probe"));
  expect(await cutBy(page.locator("#probe"))).toEqual([]);
  /* The room for the ring moves no content: it starts where the box starts. */
  expect(before).toBeCloseTo(0, 0);
});

test("A long first level gives way and the current page stays readable", async ({ page }) => {
  await openExample(page, "breadcrumb", "a-trail");
  for (const width of [312, 280]) {
    const seen = await page.locator("[data-example=a-trail] nav").first().evaluate((nav, width) => {
      for (const list of nav.querySelectorAll("ol")) {
        const items = [...list.querySelectorAll<HTMLElement>(":scope > li")];
        const say = (item: HTMLElement, text: string) => {
          const level = item.querySelector("a, button:not([aria-haspopup]), span")!;
          level.textContent = text;
        };
        say(items[0]!, "Maintenance contracts and services");
        const last = items.filter((item) => !item.querySelector("[aria-haspopup], [data-measure-more]") && item.textContent !== "…").at(-1)!;
        say(last, "Compressor station Rotterdam 2026");
      }
      nav.style.width = `${width}px`;
      return new Promise<{ over: number; current: number; first: number }>((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const current = nav.querySelector('[aria-current="page"]')!.getBoundingClientRect();
            const first = nav.querySelector("li")!.firstElementChild!.getBoundingClientRect();
            done({ over: current.right - nav.getBoundingClientRect().right, current: current.width, first: first.width });
          }),
        ),
      );
    }, width);
    expect(seen.over).toBeLessThanOrEqual(0.5);
    expect(seen.current).toBeGreaterThanOrEqual(70);
    expect(seen.first).toBeGreaterThanOrEqual(20);
  }
});

test("A short current page takes no more room than its word", async ({ page }) => {
  await openExample(page, "breadcrumb", "fold-when-narrow");
  for (const nav of await page.locator('[data-example="fold-when-narrow"] nav').all()) {
    const cut = await nav.locator("ol > li").first().locator("a").evaluate((link) => link.scrollWidth - link.clientWidth);
    expect(cut).toBeLessThanOrEqual(0);
  }
});

test("A badge stands on the line of the text around it", async ({ page }) => {
  await openExample(page, "badge", "a-badge");
  const off = await page.locator("[data-example=a-badge] [class*='_badge_']").first().evaluate((badge) => {
    const line = document.createElement("p");
    const probe = () => Object.assign(document.createElement("i"), { style: "display:inline-block;width:1px;height:0" });
    const outside = probe();
    const inside = probe();
    badge.before(line);
    line.append("Profile ", outside, badge);
    badge.lastElementChild!.append(inside);
    return inside.getBoundingClientRect().top - outside.getBoundingClientRect().top;
  });
  expect(Math.abs(off)).toBeLessThanOrEqual(0.5);
});

test("Labels stay at their fields inside a centred parent", { tag: "@quick" }, async ({ page }) => {
  for (const [pageId, example, roots] of [
    ["stat", "against-limits", '[role="group"]'],
    ["card", "head-and-body", "[class*='_card_']"],
    ["formfield", "label-and-hint", "[class*='_field_']"],
    ["radiogroup", "radio-group", '[role="radiogroup"]'],
  ] as const) {
    await openExample(page, pageId, example);
    const align = await page.locator(`[data-example="${example}"] ${roots}`).first().evaluate((root) => {
      (root.parentElement as HTMLElement).style.textAlign = "center";
      return getComputedStyle(root).textAlign;
    });
    expect(align, pageId).toBe("start");
  }
});

test("A tab keeps its height under a reset's inherited line height", async ({ page }) => {
  await openExample(page, "tabs", "one-view-at-a-time");
  await page.addStyleTag({ content: "@layer umriss.base { button { line-height: 1.5; } }" });
  const tab = page.getByRole("tab", { name: "Overview" });
  expect((await tab.boundingBox())!.height).toBe(32);
});

test("A meter stays in a narrow cell", async ({ page }) => {
  await openExample(page, "meter", "a-share");
  const over = await page.locator('[data-example="a-share"] [role="meter"]').first().evaluate((meter) => {
    const cell = document.createElement("div");
    cell.style.width = "60px";
    meter.before(cell);
    cell.append(meter);
    return meter.getBoundingClientRect().width - 60;
  });
  expect(over).toBeLessThanOrEqual(0.5);
});

test("A tree's box stands as far from its label as a checkbox's", async ({ page }) => {
  await openExample(page, "treeview", "tick-a-selection");
  const gap = await page.locator('[data-example="tick-a-selection"] [role="treeitem"]').first().evaluate((row) => {
    const check = row.querySelector("[class*='_check_']")!.getBoundingClientRect();
    return row.querySelector("[class*='_content_']")!.getBoundingClientRect().left - check.right;
  });
  expect(gap).toBeCloseTo(8, 0);
});
