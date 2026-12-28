/* The table's own drawing where its features meet: a sticky foot under column groups, a stuck group
   header, a table inside another, pinned columns, the head's tools, the foot's signs, small screens. */

import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";

test.skip(({ colorScheme }) => colorScheme === "dark", "Layout only once (light)");

let open: (page: Page, query?: string) => Promise<void>;
test.beforeAll(async () => {
  open = await fixtures(import.meta.url)("table-draw");
});

/* By its name, whichever role its mode gives it. */
const table = (page: Page, name: string) => page.locator(`table[aria-label="${name}"]`);
const box = async (target: Locator) => (await target.boundingBox())!;
const settled = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)).then(() => document.fonts.ready));

for (const name of ["groups", "virtualGroups"]) {
  test(`${name}: every total stands in the foot at the view's edge`, { tag: "@quick" }, async ({ page }) => {
    await open(page, `?case=${name}`);
    const cells = table(page, "Groups").locator("tfoot td");
    const view = await box(table(page, "Groups").locator(".."));
    for (let i = 0; i < (await cells.count()); i++) {
      const cell = await box(cells.nth(i));
      /* At the edge, or the pixel it takes beyond it. */
      expect(Math.abs(cell.y + cell.height - (view.y + view.height))).toBeLessThanOrEqual(1);
    }
  });
}

test("a stuck group header keeps its ground on a striped table", { tag: "@quick" }, async ({ page }) => {
  const grounds = async (name: string) => {
    await open(page, `?case=${name}`);
    return table(page, "Grouped").locator("tbody tr[class*=groupHeader] > *").evaluateAll((cells) => cells.map((c) => getComputedStyle(c).backgroundColor));
  };
  const plain = await grounds("grouped");
  expect(plain[0]).not.toBe("rgba(0, 0, 0, 0)");
  expect(await grounds("striped")).toEqual(plain);
});

/* Every element of a table and its two pseudo-elements, as the engine draws them. */
const drawn = (root: Locator) =>
  root.evaluate((wrap) => {
    const props = ["display", "position", "top", "bottom", "z-index", "height", "font-size", "font-weight", "line-height", "color", "background-color", "background-image", "padding", "margin", "border-bottom-color", "border-top-color", "box-shadow", "text-align", "white-space", "visibility", "content", "opacity"];
    const own = wrap.querySelector("table")!;
    return [own, ...own.querySelectorAll("*")]
      .filter((el) => !(el instanceof SVGElement))
      .flatMap((el, i) =>
        [undefined, "::before", "::after"].map((pseudo) => {
          const style = getComputedStyle(el, pseudo);
          if (pseudo && style.content === "none") return "";
          return `${i} ${el.tagName}${pseudo ?? ""} ${props.map((p) => `${p}:${style.getPropertyValue(p)}`).join(";")}`;
        }),
      );
  });

test("a table in a detail is drawn as it is on its own, whatever the table around it is", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=nest");
  await table(page, "Around").getByRole("button", { name: /expand/i }).first().click();
  const [alone, within] = [page.getByTestId("plain").first(), page.getByTestId("plain").nth(1)];
  const at = async (wrap: Locator) => {
    await wrap.locator("tbody tr").nth(1).hover();
    await settled(page);
    return drawn(wrap);
  };
  expect(await at(within)).toEqual(await at(alone));
});

test("the head's line of a column stays under the pinned cells, one shadow from head to foot", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=pins");
  const pins = table(page, "Pins");
  const z = (cell: Locator) => cell.evaluate((el) => Number(getComputedStyle(el).zIndex));
  expect(await z(pins.locator("thead th").nth(3))).toBeGreaterThan(await z(pins.locator("tbody tr").first().locator("> *").nth(2)));
});

for (const scale of [1.1, 1.25, 1.5, 1.75]) {
  test.describe(`at a screen scale of ${scale}`, () => {
    test.use({ deviceScaleFactor: scale });

    test("nothing that scrolls under the pins shows between them or beside them", { tag: "@quick" }, async ({ page }) => {
      await open(page, "?case=pins");
      /* What scrolls is painted red, so that any of it between pins is told apart. */
      await page.addStyleTag({ content: "td:not([class*=pinned]):not([class*=control]), th:not([class*=pinned]) { background: #f00 !important; color: #f00 !important } [class*=pinned]::before { display: none !important } * { transition: none !important }" });
      const scroller = table(page, "Pins").locator("..");
      for (const left of [33, 77.5, 100, 121, 140]) {
        await scroller.evaluate((el, left) => (el.scrollLeft = left), left);
        const cells = table(page, "Pins").locator("tbody tr").first().locator("> *");
        const view = await box(scroller);
        const ends = [await box(cells.nth(0)), await box(cells.nth(1)), await box(cells.last())];
        const row = ends[0]!.y;
        /* The whole page, measured inside: a clip that ends within a pixel is softened itself, and a tint of every
           layer stands at its edge. */
        const shot = (await page.screenshot()).toString("base64");
        /* The start block from its edge into its third cell, and the last pixel before the view's end. */
        for (const [x, width] of [
          [view.x, ends[1]!.x + ends[1]!.width - view.x + 1],
          [view.x + view.width - 3, 3],
        ]) {
          const red = await page.evaluate(
            async ([data, x, y, width]) => {
              const image = new Image();
              image.src = `data:image/png;base64,${data}`;
              await image.decode();
              const canvas = document.createElement("canvas");
              canvas.width = image.width;
              canvas.height = image.height;
              const context = canvas.getContext("2d")!;
              context.drawImage(image, 0, 0);
              const [from, to] = [Math.ceil(x * devicePixelRatio), Math.floor((x + width) * devicePixelRatio)];
              const pixels = context.getImageData(from, Math.ceil(y * devicePixelRatio), to - from, Math.floor(22 * devicePixelRatio)).data;
              let count = 0;
              for (let i = 0; i < pixels.length; i += 4) if (pixels[i]! - pixels[i + 1]! > 12) count++;
              return count;
            },
            [shot, x!, row + 6, width!] as const,
          );
          expect(red, `scrolled ${left}, from ${x}`).toBe(0);
        }
      }
    });
  });
}

test("figures stand on the words' baseline and are no larger than they are", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=head");
  await settled(page);
  for (const compact of [false, true]) {
    if (compact) await page.locator("table").evaluate((t) => t.classList.add(...[...document.styleSheets].flatMap((s) => [...s.cssRules]).map((r) => (r as CSSStyleRule).selectorText?.match(/^\.([\w-]*compact[\w-]*)$/)?.[1]).filter((c): c is string => !!c)));
    const [word, figure] = await table(page, "Head")
      .locator("tbody tr")
      .first()
      .locator("> *")
      .evaluateAll((cells) =>
        [cells[1]!, cells[3]!].map((cell) => {
          const mark = document.createElement("span");
          mark.style.cssText = "display:inline-block;width:0;height:0";
          cell.querySelector("[class*=value]")!.prepend(mark);
          const baseline = mark.getBoundingClientRect().top;
          mark.remove();
          return { baseline, size: parseFloat(getComputedStyle(cell).fontSize) };
        }),
      );
    expect(Math.abs(figure!.baseline - word!.baseline)).toBeLessThanOrEqual(0.5);
    expect(figure!.size).toBeLessThanOrEqual(word!.size);
  }
});

test("the box, the chevron and the funnel grow with the reader's type", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=head");
  const sizes = async () => [
    (await box(table(page, "Head").getByRole("checkbox").nth(1))).height,
    (await box(table(page, "Head").getByRole("button", { name: /filter/i }).first().locator("svg"))).height,
  ];
  const before = await sizes();
  expect(before).toEqual([16, 13]);
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  expect(await sizes()).toEqual([32, 26]);
  const row = await box(table(page, "Head").locator("tbody tr").first());
  const check = await box(table(page, "Head").getByRole("checkbox").nth(1));
  expect(Math.abs(check.y + check.height / 2 - (row.y + row.height / 2))).toBeLessThanOrEqual(0.5);
});

test.describe("under a finger", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("the selection box stands in the middle of its row", { tag: "@quick" }, async ({ page }) => {
    await open(page, "?case=head");
    const row = await box(table(page, "Head").locator("tbody tr").first());
    const check = await box(table(page, "Head").getByRole("checkbox").nth(1));
    expect(Math.abs(check.y + check.height / 2 - (row.y + row.height / 2))).toBeLessThanOrEqual(0.5);
  });
});

test("beside a selection column, a branch's detail hangs under its fold", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=tree");
  const tree = table(page, "Tree");
  const branch = tree.getByRole("row", { name: /branch a/i });
  await branch.getByRole("button").last().click();
  const fold = await box(branch.locator("[class*=fold]:not([class*=Slot]) svg").first());
  const rail = await box(tree.locator("[class*=treeDetailRail]"));
  expect(rail.x).toBeCloseTo(fold.x + fold.width / 2, -0.5);
});

test("in forced colours a line stands under a group's header", { tag: "@quick" }, async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "?case=grouped");
  const line = await table(page, "Grouped").locator("tbody tr").first().locator("> *").first().evaluate((el) => [getComputedStyle(el).borderBottomWidth, getComputedStyle(el).borderBottomStyle]);
  expect(line).toEqual(["1px", "solid"]);
});

test("an open detail is not faded at the edge of a table that scrolls", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=scrolling");
  const scrolling = table(page, "Scrolling");
  await scrolling.getByRole("button", { name: /expand/i }).first().click();
  const mask = (el: Locator) => el.evaluate((node) => getComputedStyle(node).maskImage);
  await expect.poll(() => mask(scrolling.locator(".."))).toBe("none");
});

test("the foot's signs and words are of one face", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=groups");
  const sign = table(page, "Groups").locator("tfoot [aria-hidden=true]").first();
  await expect(sign.locator("svg")).toHaveCount(1);
});

test("while loading, the boxes' placeholders are boxes and the pager holds its place", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=loading");
  const placeholder = await box(table(page, "Paged").locator("tbody tr").first().locator("td").first().locator("> *"));
  expect([placeholder.width, placeholder.height]).toEqual([16, 16]);
  const rows = page.getByRole("combobox");
  const x = (await box(rows)).x;
  await open(page, "?case=paged");
  expect((await box(rows)).x).toBeCloseTo(x, -1);
});

test("a paged table says that nothing is there in the middle of its body", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=nothing");
  await page.getByRole("searchbox").fill("zzz");
  const body = await box(page.locator("tbody td"));
  const message = await box(page.locator("tbody td > *"));
  expect(message.y + message.height / 2).toBeCloseTo(body.y + body.height / 2, -1);
});

test("a pager too narrow for one line takes two", { tag: "@quick" }, async ({ page }) => {
  for (const width of [290, 325, 350]) {
    await open(page, `?case=paged&width=${width}`);
    expect((await box(page.getByRole("navigation"))).height).toBeLessThan(80);
  }
});

test("a flush card's table keeps the card's inset", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=flush");
  const title = await box(page.getByRole("heading", { name: "Depots" }));
  const first = await box(table(page, "Head").getByRole("checkbox").first());
  expect(first.x).toBeCloseTo(title.x, 0);
});

test("a group under two hundredths draws no bar", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=grouped");
  const tiny = table(page, "Grouped").locator("tbody tr").filter({ hasText: "Tiny" }).first();
  await tiny.scrollIntoViewIfNeeded();
  await expect(tiny.locator("[class*=shareBar]")).toHaveCount(0);
});

test("the lines at a pin are whole: above a hovered row, and under the sticky head", { tag: "@quick" }, async ({ page }) => {
  await open(page, "?case=pins");
  const rows = table(page, "Pins").locator("tbody tr");
  const pin = rows.first().locator("> *").nth(2);
  const colour = () => pin.evaluate((el) => getComputedStyle(el).borderBottomColor);
  const plain = await colour();
  await rows.nth(1).hover();
  await expect.poll(colour).not.toBe(plain);
  /* Each piece of the head's line reaches under its neighbour's: no notch between two. */
  expect(await table(page, "Pins").locator("thead th").nth(3).evaluate((el) => getComputedStyle(el, "::after").left)).toBe("-1px");
});
