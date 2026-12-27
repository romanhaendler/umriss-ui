/* What a box holds stays whole, on every demo page of a package.

   1. A long word stays inside. The demos' texts are friendlier than an
      application's: here one long word, as an id, a compound or an address is,
      takes the place of every text on the stages at once (texts of numbers and
      times stay). Whatever holds text breaks it, cuts it with an ellipsis or
      scrolls it; it never lets it run out over its edge. The finding and its
      exceptions are `largeText.ts`' own (`probe`), with the stage as the
      outermost surface.
   2. A glyph is not squeezed out of the shape it names. A button that forgets
      the browser's own padding narrows the glyph in it, and only on a page
      without a CSS reset. A glyph a component draws smaller on both sides is
      its own size.

   One suite for all demos; each package's `content-fits.spec.ts` calls it. */

import { test, expect, type Page } from "@playwright/test";
import type { ExampleAddress } from "./pages.ts";
import { probe } from "./largeText.ts";

export const LONG_WORD = "Instandhaltungskoordinationsbeauftragtenverzeichnis";

export interface ContentFitsSuite {
  open: (page: Page, pageId: string) => Promise<void>;
  examples: readonly ExampleAddress[];
  /** Findings that stay, as `page / example / element`: why. */
  tolerated?: Readonly<Record<string, string>>;
  /** Texts a component measures from its data before it places them, as a
      selector: they keep their words. One swapped into the DOM stands behind
      the layout and says nothing about what a long name does. */
  measured?: string;
}

/** Puts the word in place of every text below `selector` that is not a number. */
export async function lengthen(page: Page, selector: string, word: string = LONG_WORD, measured = ""): Promise<void> {
  await page.evaluate(
    ([selector, word, measured]) => {
      for (const root of document.querySelectorAll(selector)) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (measured !== "" && node.parentElement?.closest(measured)) continue;
          if (/\p{L}{2}/u.test(node.nodeValue ?? "") && !/^(STYLE|SCRIPT|CODE|PRE|KBD)$/.test(node.parentElement?.tagName ?? "")) node.nodeValue = word;
        }
      }
    },
    [selector, word, measured] as const,
  );
  /* Two frames: a component that measures its text answers in the first. */
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

export function checkContentFits({ open, examples, tolerated = {}, measured }: ContentFitsSuite): void {
  test.skip(({ colorScheme }) => colorScheme === "dark", "the width of a text does not change with the theme: once (light)");

  for (const pageId of new Set(examples.map((e) => e.pageId))) {
    test(`Page ${pageId} holds a long word and draws its glyphs whole`, async ({ page }) => {
      await page.clock.setFixedTime(new Date("2026-03-17T10:30:00"));
      await open(page, pageId);
      const squeezed = await page.evaluate(() =>
        [...document.querySelectorAll<SVGElement>(".exampleStage svg[width][height]")].flatMap((svg) => {
          const named = [svg.getAttribute("width")!, svg.getAttribute("height")!];
          if (!svg.checkVisibility() || !named.every((size) => /^[\d.]+$/.test(size))) return [];
          const { width, height } = getComputedStyle(svg);
          const drawn = [parseFloat(width), parseFloat(height)];
          const example = svg.closest("[data-example]")?.getAttribute("data-example");
          /* The side the drawing lost more of, against the other. */
          const [w, h] = drawn.map((size, i) => size / Number(named[i]));
          return Math.min(w!, h!) < 0.96 && Math.abs(w! - h!) > 0.04 ? [`${example}: ${svg.parentElement?.className} draws ${named.join(" x ")} as ${drawn.join(" x ")}`] : [];
        }),
      );
      expect.soft([...new Set(squeezed)], "glyphs squeezed").toEqual([]);

      await lengthen(page, ".exampleStage", LONG_WORD, measured);
      const seen = new Set<string>();
      const found = new Map<string, string>();
      for (const f of await page.evaluate(probe, true)) {
        if (f.kind !== "spills sideways") continue;
        const where = `${pageId} / ${f.example} / ${f.element}`;
        seen.add(where);
        if (!(where in tolerated)) found.set(where, `${where}: runs out by ${f.h} px`);
      }
      expect([...found.values()]).toEqual([]);
      const stale = Object.keys(tolerated).filter((where) => where.startsWith(`${pageId} / `) && !seen.has(where));
      expect(stale, "tolerated, but no longer found").toEqual([]);
    });
  }
}
