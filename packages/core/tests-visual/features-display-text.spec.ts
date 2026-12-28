/* The text components where a row is full, a box is narrow or the type is large. Measured boxes. */

import { test, expect, type Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";
import { openExample } from "./navigation";

test.skip(({ colorScheme }) => colorScheme === "dark", "Geometry does not change with the theme: once (light)");

let show: (page: Page, query?: string) => Promise<void>;
test.beforeAll(async () => {
  show = await fixtures(import.meta.url)("display-text");
});
test.beforeEach(async ({ page }) => {
  await show(page);
});

test("A short word beside a bar stays whole, a long one stays in", async ({ page }) => {
  const seen = await page.locator("#rows").evaluate((rows) => {
    const [short, inRow, inGrid] = [...rows.querySelectorAll("p")];
    return {
      shortHeight: short!.getBoundingClientRect().height / parseFloat(getComputedStyle(short!).lineHeight),
      over: [inRow!, inGrid!].map((p) => p.getBoundingClientRect().right - rows.getBoundingClientRect().right),
      cut: [inRow!, inGrid!].map((p) => p.scrollWidth - p.clientWidth),
    };
  });
  expect(seen.shortHeight).toBeCloseTo(1, 1);
  for (const px of [...seen.over, ...seen.cut]) expect(px).toBeLessThanOrEqual(0.5);
});

test("A focus inside a card shows its ring and lets nothing out", async ({ page }) => {
  const card = page.locator("#focused");
  const look = () =>
    card.evaluate((node) => ({
      overflow: getComputedStyle(node).overflowX,
      margin: getComputedStyle(node).getPropertyValue("overflow-clip-margin"),
      first: node.querySelector("p")!.getBoundingClientRect().top - node.getBoundingClientRect().top,
      height: node.getBoundingClientRect().height,
    }));
  const rest = await look();
  await page.keyboard.press("Shift");
  await page.locator("#edit").focus();
  const focused = await look();
  expect(focused.overflow).toBe("clip");
  expect(focused.margin).toBe("3px");
  expect(focused.first).toBeCloseTo(rest.first, 1);
  expect(focused.height).toBeCloseTo(rest.height, 1);
});

test("One long word stays inside a tag, an empty state's title and a divider's label", async ({ page }) => {
  const over = await page.locator("#narrow").evaluate((box) => {
    const right = box.getBoundingClientRect().right;
    return [...box.querySelectorAll("[class*='_tag_'], [class*='_title_'], [class*='_description_'], [class*='_label_']")].map(
      (node) => [node.className, Math.round(node.getBoundingClientRect().right - right)],
    );
  });
  expect(over.filter(([, px]) => (px as number) > 0.5)).toEqual([]);
});

test("A table in a flush body keeps no corners and edge of its own", async ({ page }) => {
  /* As the table's stylesheet does it: one class, after the card's. */
  await page.addStyleTag({ content: "@layer umriss.components { .probe { border-radius: 8px; box-shadow: 0 0 0 1px red; } }" });
  const own = await page.locator("#flush .probe").evaluate((node) => {
    const style = getComputedStyle(node);
    return [style.borderTopLeftRadius, style.boxShadow];
  });
  expect(own).toEqual(["0px", "none"]);
});

test("A spinner and a round skeleton are not squeezed in a full row", async ({ page }) => {
  const widths = await page.locator("#squeeze").evaluate((box) =>
    [box.querySelector("[aria-hidden]")!, box.querySelector("svg")!].map((node) => parseFloat(getComputedStyle(node).width)),
  );
  expect(widths).toEqual([32, 14]);
});

const marks = (page: Page) =>
  page.locator("#marks").evaluate((box) => {
    const size = (selector: string) => parseFloat(getComputedStyle(box.querySelector(selector)!).width);
    const dot = (node: Element) => getComputedStyle(node, "::before").width;
    return {
      glyph: size("[class*='_glyph_']"),
      cross: size("[class*='_close_']"),
      crossGlyph: size("[class*='_close_'] svg"),
      tagCross: size("[class*='_remove_']"),
      tagGlyph: size("[class*='_remove_'] svg"),
      spinner: size("svg[role='status']"),
      icon: size("[class*='_icon_']"),
      dot: parseFloat(dot(box.querySelector("[class*='_badge_']")!)),
    };
  });

test("Glyphs, crosses, dots and spinners grow with the type", async ({ page }) => {
  const at16 = await marks(page);
  expect(at16).toEqual({ glyph: 16, cross: 20, crossGlyph: 9, tagCross: 16, tagGlyph: 8, spinner: 14, icon: 40, dot: 5 });
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  const at32 = await marks(page);
  expect(at32).toEqual(Object.fromEntries(Object.entries(at16).map(([key, px]) => [key, px * 2])));
});

test("In a dark forced-colours scheme the alert's glyph takes the text's colour", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  const [glyph, text] = await page.locator("#marks").evaluate((box) => {
    const probe = box.appendChild(document.createElement("span"));
    probe.style.color = "CanvasText";
    return [getComputedStyle(box.querySelector("[class*='_glyph_']")!).color, getComputedStyle(probe).color];
  });
  expect(glyph).toBe(text);
});

test("A pill's dot stands at the pill's own padding", async ({ page }) => {
  const [left, padding] = await page.locator("#marks [class*='_pill_']").evaluate((pill) => [
    parseFloat(getComputedStyle(pill, "::before").left),
    parseFloat(getComputedStyle(pill).paddingRight),
  ]);
  expect(left).toBe(padding);
});

test("A picture stands on the line of initials and has a hairline, two letters stay on one line", async ({ page }) => {
  const [initials, picture] = await page.locator("#line [role=img]").evaluateAll((all) => all.map((a) => a.getBoundingClientRect().top));
  expect(picture).toBeCloseTo(initials!, 1);
  expect(await page.locator("#line img").evaluate((img) => getComputedStyle(img.parentElement!, "::after").boxShadow)).toContain("inset");
  expect(await page.locator("#wide-initials").evaluate((a) => getComputedStyle(a).whiteSpace)).toBe("nowrap");
});

test("Glyph and cross stand on the middle of an alert's first line", async ({ page }) => {
  const alerts = await page.locator("#marks [class*='_alert_']").evaluateAll((all) =>
    all.map((alert) => {
      const middle = (node: Element | null) => {
        if (!node) return null;
        const box = node.getBoundingClientRect();
        return box.top + box.height / 2;
      };
      const first = alert.querySelector("[class*='_title_'], [class*='_text_']")!;
      const line = first.getBoundingClientRect().top + parseFloat(getComputedStyle(first).lineHeight) / 2;
      const cross = middle(alert.querySelector("[class*='_close_']"));
      return {
        glyph: middle(alert.querySelector("[class*='_glyph_']"))! - line,
        cross: cross === null ? 0 : cross - line,
        height: alert.getBoundingClientRect().height,
      };
    }),
  );
  for (const alert of alerts) {
    expect(Math.abs(alert.glyph)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(alert.cross)).toBeLessThanOrEqual(0.5);
  }
  expect(alerts[3]!.height).toBeCloseTo(alerts[2]!.height, 0);
});

test("A collapsible card's key ends at the content's edge, and a folded card has one line below", async ({ page }) => {
  const gap = await page.locator("#open").evaluate((card) => {
    const key = card.querySelector("button")!;
    const word = document.createRange();
    word.selectNodeContents(key);
    const body = card.querySelector("[class*='_body_']")!;
    return body.getBoundingClientRect().right - parseFloat(getComputedStyle(body).paddingRight) - word.getBoundingClientRect().right;
  });
  expect(Math.abs(gap)).toBeLessThanOrEqual(0.5);
  await expect(page.locator("#folded [class*='_header_']")).toHaveCSS("border-bottom-color", "rgba(0, 0, 0, 0)");
});

test("An empty state in a stretched card stands in its middle", async ({ page }) => {
  const off = await page.locator("#stretched [class*='_empty_']").evaluate((empty) => {
    const card = empty.parentElement!.getBoundingClientRect();
    const box = empty.getBoundingClientRect();
    return box.top - card.top - (card.bottom - box.bottom);
  });
  expect(Math.abs(off)).toBeLessThanOrEqual(1);
});

test("A link in running text is underlined at rest, one standing alone is not", async ({ page }) => {
  const lines = await page.locator("#links a").evaluateAll((all) => all.map((a) => getComputedStyle(a).textDecorationLine));
  expect(lines).toEqual(["underline", "underline", "none", "none"]);
});

test("A badge, a tag and a link in a column are as wide as their words", async ({ page }) => {
  const widths = await page.locator("#links [class*='_stack_'] > :not(h2)").evaluateAll((all) => all.map((n) => n.getBoundingClientRect().width));
  expect(widths).toHaveLength(3);
  for (const width of widths) expect(width).toBeLessThan(100);
});

test("A long skip link wraps inside a narrow window, a link's ring closes on each line", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await page.locator("#skip").focus();
  const box = (await page.locator("#skip").boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(360);
  await expect(page.locator("#links a").first()).toHaveCSS("box-decoration-break", "clone");
});

test("Under a nowrap ancestor the texts of alert, empty state and card stay inside", async ({ page }) => {
  const over = await page.locator("#nowrap").evaluate((box) => {
    const { left, right } = box.getBoundingClientRect();
    return [...box.querySelectorAll("p, h2, [class*='_text_'], [class*='_body_']")].map((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const text = range.getBoundingClientRect();
      return Math.round(Math.max(text.right - right, left - text.left));
    });
  });
  expect(over.length).toBeGreaterThan(4);
  expect(over.filter((px) => px > 0)).toEqual([]);
});

test("The skeleton demo's placeholders are as high as what they stand for", async ({ page }) => {
  await openExample(page, "skeleton", "a-list-loading");
  const stage = page.locator('[data-example="a-list-loading"] [aria-busy]');
  const loading = (await stage.boundingBox())!.height;
  await page.locator('[data-example="a-list-loading"] button', { hasText: "Show the loaded rows" }).click();
  expect((await stage.boundingBox())!.height).toBeCloseTo(loading, 0);
});
