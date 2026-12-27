/* The text components where a row is full, a box is narrow or the type is large. Measured boxes. */

import { test, expect, type Page } from "@playwright/test";
import { fixture } from "./fixtures";

test.skip(({ colorScheme }) => colorScheme === "dark", "Geometry does not change with the theme: once (light)");

let show: (page: Page, query?: string) => Promise<void>;
test.beforeAll(async () => {
  show = await fixture("display-text");
});
test.beforeEach(async ({ page }) => {
  await show(page);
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
