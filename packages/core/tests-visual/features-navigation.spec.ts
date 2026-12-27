/* Splitter, tabs, accordion, stepper, tree, breadcrumb and buttons in places
   the examples do not have: the page around an example is changed by hand,
   then the boxes are measured. */

import { test, expect, type Locator, type Page } from "@playwright/test";
import { openExample } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Geometry does not change with the theme: once (light)");

const rootOf = (page: Page, example: string) => page.locator(`[data-example="${example}"]`);
const box = async (locator: Locator) => (await locator.boundingBox())!;

/** Puts `target` into a scrolling box of `width` px and returns by how much the
    box's content is larger than the box: [sideways, down]. */
const overflowAround = (target: Locator, width: number, height?: number) =>
  target.evaluate(
    (element, [width, height]) => {
      const around = document.createElement("div");
      around.style.cssText = `overflow:auto;width:${width}px;${height ? `height:${height}px` : ""}`;
      element.before(around);
      around.append(element);
      return [around.scrollWidth - around.clientWidth, around.scrollHeight - around.clientHeight];
    },
    [width, height] as const,
  );

test("A splitter that fills its place gives it no scrollbar", { tag: "@quick" }, async ({ page }) => {
  for (const [id, example] of [["two-panes", "two-panes"], ["one-above", "one-above-the-other"]]) {
    await openExample(page, "splitter", example!);
    const splitter = rootOf(page, example!).locator('[role="separator"]').first().locator("xpath=..");
    await splitter.evaluate((node) => ((node as HTMLElement).style.height = "100%"));
    expect(await overflowAround(splitter, 400, 160), id).toEqual([0, 0]);
  }
});

test("A tab list flush with its place gives it no scrollbar, its hairline inside", { tag: "@quick" }, async ({ page }) => {
  await openExample(page, "tabs", "one-view-at-a-time");
  const list = rootOf(page, "one-view-at-a-time").getByRole("tablist");
  expect(await overflowAround(list, 400)).toEqual([0, 0]);
  const around = list.locator("xpath=..");
  expect((await box(list)).x).toBe((await box(around)).x);
  expect((await box(list)).width).toBe((await box(around)).width);
});

test("A tab's ring is whole at both ends of a list narrower than its tabs", async ({ page }) => {
  await openExample(page, "tabs", "one-view-at-a-time");
  const list = rootOf(page, "one-view-at-a-time").getByRole("tablist");
  await list.evaluate((node) => ((node as HTMLElement).style.width = "160px"));
  await list.getByRole("tab").first().focus();
  for (const key of ["End", "Home"]) {
    await page.keyboard.press(key);
    const cut = await list.evaluate((node) => {
      const tab = document.activeElement as HTMLElement;
      const out = getComputedStyle(tab).boxShadow.includes("inset") ? 0 : 2;
      const l = node.getBoundingClientRect();
      const t = tab.getBoundingClientRect();
      return Math.max(l.left - (t.left - out), t.right + out - l.right, l.top - (t.top - out), t.bottom + out - l.bottom);
    });
    expect(cut, key).toBeLessThanOrEqual(0.5);
  }
});

test("Tab text, breadcrumb text and panel text share one left edge, the panel's ring off the text", async ({ page }) => {
  const textLeft = (target: Locator) =>
    target.evaluate((element) => {
      const text = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode()!;
      const range = document.createRange();
      range.selectNodeContents(text);
      return range.getBoundingClientRect().left - element.closest("[data-example]")!.getBoundingClientRect().left;
    });
  await openExample(page, "tabs", "one-view-at-a-time");
  const root = rootOf(page, "one-view-at-a-time");
  const tab = await textLeft(root.getByRole("tab").first());
  const panel = await textLeft(root.getByRole("tabpanel"));
  const panelInside = (await box(root.getByRole("tabpanel").locator("p, span").first())).x - (await box(root.getByRole("tabpanel"))).x;
  await openExample(page, "breadcrumb", "a-trail");
  const crumb = await textLeft(rootOf(page, "a-trail").locator("nav ol").first());
  expect(panel).toBeCloseTo(tab, 0);
  expect(crumb).toBeCloseTo(tab, 0);
  expect(panelInside).toBeGreaterThanOrEqual(4);
});

test("A badge in a tab leaves the tab's word on the line of the others", async ({ page }) => {
  await openExample(page, "tabs", "one-view-at-a-time");
  const tops = await rootOf(page, "one-view-at-a-time").getByRole("tablist").evaluate((list) => {
    const badge = document.createElement("span");
    badge.textContent = "3";
    badge.style.cssText = "display:inline-flex;align-items:center;min-height:20px;font-size:11px;line-height:1;padding:0.2em 8px";
    list.querySelectorAll('[role="tab"]')[1]!.append(" ", badge);
    return [...list.querySelectorAll('[role="tab"]')].map((tab) => {
      const range = document.createRange();
      range.selectNodeContents(tab.firstChild!);
      return range.getBoundingClientRect().top;
    });
  });
  expect(tops[1]).toBeCloseTo(tops[0]!, 1);
});

test("A control at the top of a section keeps its whole edge and ring", async ({ page }) => {
  await openExample(page, "accordion", "one-section-at-a-time");
  const region = rootOf(page, "one-section-at-a-time").getByRole("region").first();
  const room = await region.evaluate((panel) => {
    const control = document.createElement("button");
    control.textContent = "Edit";
    panel.prepend(control);
    let clip: HTMLElement = panel.parentElement!;
    while (getComputedStyle(clip).overflowY === "visible") clip = clip.parentElement!;
    return control.getBoundingClientRect().top - clip.getBoundingClientRect().top;
  });
  expect(room).toBeGreaterThanOrEqual(2);
});

test("A section the caller folds while the focus is inside gives it to its header", async ({ page }) => {
  await openExample(page, "accordion", "open-and-fold-all");
  const root = rootOf(page, "open-and-fold-all");
  await root.getByRole("button", { name: /open all/i }).click();
  const region = root.getByRole("region").first();
  await region.evaluate((panel) => {
    const control = document.createElement("button");
    control.textContent = "Edit";
    panel.append(control);
    control.focus();
  });
  /* The click of a script moves no focus, as a change from outside does not. */
  await root.getByRole("button", { name: /fold all/i }).evaluate((button) => (button as HTMLElement).click());
  await expect(root.locator("[data-accordion-header]").first()).toBeFocused();
});

test("A splitter's line stays under the pointer in forced colours", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await openExample(page, "splitter", "two-panes");
  const line = rootOf(page, "two-panes").getByRole("separator");
  const colour = () => line.evaluate((node) => getComputedStyle(node, "::before").backgroundColor);
  const rest = await colour();
  await line.evaluate((node) => node.parentElement!.style.setProperty("--u-transition", "0s"));
  await line.hover();
  expect(await colour()).toBe(rest);
  await page.mouse.down();
  expect(await colour()).toBe(rest);
  await page.mouse.up();
});

test("A tree in a grid cell does not push the cell wider", async ({ page }) => {
  await openExample(page, "treeview", "a-tree");
  const tree = rootOf(page, "a-tree").getByRole("tree");
  const widths = await tree.evaluate((node) => {
    node.querySelector("[data-row] > span:last-child")!.textContent = "A cost centre with a very long name that will not fit into the row at all";
    const grid = document.createElement("div");
    grid.style.cssText = "display:grid;width:200px";
    node.before(grid);
    grid.append(node);
    return [node.getBoundingClientRect().width, grid.getBoundingClientRect().width];
  });
  expect(widths[0]).toBeLessThanOrEqual(widths[1]!);
});

test("Marker and chevrons grow with the root font and keep their place at its default", async ({ page }) => {
  const sizes = async (id: string, example: string, selector: string) => {
    await openExample(page, id, example);
    const target = rootOf(page, example).locator(selector).first();
    const before = (await box(target)).width;
    await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    const after = (await box(target)).width;
    return [before, after / before];
  };
  for (const [id, example, selector, at16] of [
    ["stepper", "where-a-procedure-stands", "[class*='_marker_']", 20],
    ["accordion", "one-section-at-a-time", "[data-accordion-header] > svg", 10],
    ["breadcrumb", "a-trail", "nav ol li svg", 8],
    ["treeview", "a-tree", "[role='treeitem'] [data-target] svg", 10],
  ] as const) {
    const [before, grown] = await sizes(id, example, selector);
    expect(before, id).toBeCloseTo(at16, 0);
    expect(grown, id).toBeCloseTo(2, 1);
  }
});

test("A button is never wider than its place, its label ending in an ellipsis", { tag: "@quick" }, async ({ page }) => {
  await openExample(page, "button", "with-an-icon");
  const root = rootOf(page, "with-an-icon");
  for (const button of await root.getByRole("button").all()) {
    const seen = await button.evaluate((node) => {
      const label = node.lastElementChild!;
      const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
      const text = walker.nextNode() as Text | null;
      if (!text) return null;
      text.textContent = "Acknowledgeeveryalarmofthewholecompressorstation";
      const around = document.createElement("div");
      around.style.cssText = "width:120px";
      node.before(around);
      around.append(node);
      const run = text.parentElement!;
      return { width: node.getBoundingClientRect().width, cut: run.scrollWidth > run.clientWidth && getComputedStyle(run).textOverflow === "ellipsis" };
    });
    if (seen) expect(seen).toEqual({ width: 120, cut: true });
  }
});

test("A disabled ghost button looks as dimmed as a disabled plain one", async ({ page }) => {
  await openExample(page, "button", "variants");
  const colours = await rootOf(page, "variants").getByRole("button").first().evaluate((model) => {
    const cls = model.className.split(" ");
    const hash = cls.find((c: string) => /_button_/.test(c))!;
    const sheet = [...document.styleSheets].flatMap((s) => [...s.cssRules]);
    const text = sheet.map((r) => r.cssText).join("\n");
    return ["ghost", "plain"].map((variant) => {
      const name = new RegExp(`\\.(_${variant}_[\\w-]+)`).exec(text)![1]!;
      const button = document.createElement("button");
      button.className = `${hash} ${name}`;
      button.disabled = true;
      model.after(button);
      return getComputedStyle(button).color;
    });
  });
  expect(colours[0]).toBe(colours[1]);
});

test("A disabled split button has no edge, as a disabled button has none", async ({ page }) => {
  await openExample(page, "buttongroup", "group");
  const group = rootOf(page, "group").getByRole("group").first();
  const edges = await group.evaluate((node) => {
    const buttons = [...node.querySelectorAll<HTMLButtonElement>(":scope > button")];
    for (const button of buttons) Object.assign(button, { disabled: true }).style.transition = "none";
    return buttons.map((button) => getComputedStyle(button).boxShadow);
  });
  expect(edges).toEqual(["none", "none"]);
});

test("The seam of a group of small icon buttons is there in forced colours", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await openExample(page, "buttongroup", "group");
  const seam = await rootOf(page, "group").getByRole("group").first().evaluate((node) => {
    return getComputedStyle(node.children[1]!, "::before").borderLeftStyle;
  });
  expect(seam).toBe("solid");
});

test("A folded trail is no taller than a whole one, its links 24px to the pointer", async ({ page }) => {
  await openExample(page, "breadcrumb", "a-trail");
  const nav = rootOf(page, "a-trail").locator("nav").first();
  const whole = (await box(nav)).height;
  const hit = await nav.locator("a").first().evaluate((link) => {
    const b = link.getBoundingClientRect();
    const x = b.left + b.width / 2;
    const y = b.top + b.height / 2;
    return [-11.5, 11.5].map((d) => link.contains(document.elementFromPoint(x, y + d)));
  });
  expect(hit).toEqual([true, true]);
  expect((await box(nav.locator("a").first())).height).toBeLessThan(22);
  await nav.evaluate((node) => ((node as HTMLElement).style.width = "260px"));
  await expect(nav.getByRole("button", { name: /level/i })).toBeVisible();
  expect((await box(nav)).height).toBeCloseTo(whole, 0);
});

test("A cut level says its name, and the current page outlasts the first level", async ({ page }) => {
  await openExample(page, "breadcrumb", "a-trail");
  const nav = rootOf(page, "a-trail").locator("nav").first();
  const current = nav.locator('[aria-current="page"]');
  await nav.evaluate((node) => ((node as HTMLElement).style.width = "200px"));
  await expect(current).toHaveAttribute("title", "Marketing, CC-1200");
  await nav.evaluate((node) => ((node as HTMLElement).style.width = "96px"));
  await expect.poll(async () => (await box(current)).width).toBeGreaterThanOrEqual(48);
  await expect(nav.locator("ol > li").first().getByRole("button")).toBeVisible();
});

test("A group's buttons draw no edge where the seam is, and clip nothing", async ({ page }) => {
  await openExample(page, "buttongroup", "group");
  const drawn = await rootOf(page, "group").getByRole("group").first().evaluate((node) =>
    [...node.children].map((child) => {
      const style = getComputedStyle(child);
      /* Each shadow as x, y, blur, spread. */
      const shadows = [...style.boxShadow.matchAll(/(-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px/g)];
      return { clip: style.clipPath, spread: Math.max(...shadows.map((m) => Number(m[4]))), x: shadows.map((m) => Number(m[1])).filter(Boolean) };
    }),
  );
  expect(drawn).toEqual([
    { clip: "none", spread: 0, x: [-1] },
    { clip: "none", spread: 0, x: [1] },
  ]);
});
