/* What paper gets: computed styles and boxes under print media, and for the page breaks the text of
   `page.pdf()`. Print media emulation paints grounds whatever `print-color-adjust` says, so a mark that
   has to reach paper is asserted by that property. */

import { execFileSync, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { fixture } from "./fixtures";

test.skip(({ colorScheme }) => colorScheme === "dark", "Paper is one theme: once (light)");

let show: (page: Page, query?: string) => Promise<void>;
test.beforeAll(async () => {
  show = await fixture("print");
});

/** The fixture as printed: print media at the width of an A4 sheet between its margins. */
async function paper(page: Page, query = "") {
  await page.setViewportSize({ width: 702, height: 900 });
  await show(page, query);
  await page.emulateMedia({ media: "print" });
}

test("The marks that carry a state or a value keep their ground", async ({ page }) => {
  await paper(page);
  const lost = await page.evaluate(() => {
    const marks: Record<string, string> = {
      checkbox: "#checks input[type=checkbox]:not([role=switch]) + span",
      switch: "input[role=switch] + span",
      radio: "[role=radiogroup] input + span",
      button: "#buttons button",
      badge: "#badges > span",
      stepper: "ol > li > span",
      meter: "[role=meter] > span, [role=meter]",
      progress: "[role=progressbar], [role=progressbar] *",
      slider: "input[type=range]",
      skeleton: "[class*=skeleton]",
      swatch: "[class*=swatch]",
      divider: "[class*=divider]",
      statDot: "#stat [class*=sparklineEnd]",
      segments: "[role=radiogroup] label, fieldset label",
    };
    return Object.entries(marks).flatMap(([name, selector]) => {
      const found = [...document.querySelectorAll(selector)];
      // A badge's dot is a pseudo-element.
      const exact = found.some((el) => getComputedStyle(el, name === "badge" ? "::before" : null).getPropertyValue("print-color-adjust") === "exact");
      return exact ? [] : [`${name} (${found.length})`];
    });
  });
  expect(lost).toEqual([]);
});

test("A dark application prints light, and the field last used without its ring", async ({ page }) => {
  await page.setViewportSize({ width: 702, height: 900 });
  await show(page, "?dark");
  const search = page.getByRole("textbox", { name: "Search" });
  const edge = () => search.evaluate((el) => getComputedStyle(el.parentElement!).boxShadow);
  await page.emulateMedia({ media: "print" });
  await search.focus();
  // The print edge of a field at rest; the edge moves over a transition.
  await expect.poll(edge).toBe("rgb(140, 140, 140) 0px 0px 0px 1px");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("light");
});

test("Nothing closed is printed, and no control that paper cannot use", async ({ page }) => {
  await paper(page);
  await expect(page.getByText("hidden words of the card")).toBeHidden();
  await expect(page.getByText("hidden words of the section")).toBeHidden();
  await expect(page.getByText("shown words of the section")).toBeVisible();
  // Hidden buttons leave the accessibility tree: none of these names is left.
  for (const name of [/Folded card/, /^Remove [BFr]/, /Increase/, /Decrease/, /^Clear/]) await expect(page.getByRole("button", { name })).toHaveCount(0);
  await expect(page.locator("#split [role=separator] svg")).toBeHidden();
});

test("A splitter prints both panes whole", async ({ page }) => {
  await paper(page);
  for (const id of ["split", "stacked"]) {
    const cut = await page.locator(`#${id}`).evaluate((root) =>
      [...root.querySelectorAll(":scope > div:not([role=separator])")].map((pane) => {
        const last = pane.querySelector("div > div:last-child")!.getBoundingClientRect().bottom;
        return Math.max(pane.scrollHeight - pane.clientHeight, last - root.getBoundingClientRect().bottom);
      }),
    );
    for (const px of cut) expect(px).toBeLessThanOrEqual(3);
  }
});

test("Tabs, segments, trail, chips and a textarea show all they hold", async ({ page }) => {
  await paper(page);
  const cut = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const seen: [string, Element][] = [
      ...[...document.querySelectorAll("[role=tab]")].map((el) => ["tab", el] as [string, Element]),
      ...[...document.querySelectorAll("label span:last-child")].filter((el) => el.textContent!.startsWith("Option")).map((el) => ["segment", el] as [string, Element]),
      ...[...document.querySelectorAll("nav ol:not([aria-hidden]) [aria-current]")].map((el) => ["crumb", el] as [string, Element]),
      ["textarea", document.querySelector("textarea")!],
    ];
    return seen
      .filter(([, el]) => el.getBoundingClientRect().right > width + 1 || el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
      .map(([name, el]) => `${name}: ${el.textContent!.slice(0, 30)}`);
  });
  expect(cut).toEqual([]);
  await expect(page.getByText(/Marta Lindqvist, .*Tom Brandt/)).toBeVisible();
  const selected = page.getByRole("tab", { name: "Line 12 of tabs" });
  expect(await selected.evaluate((el) => getComputedStyle(el).borderBottomWidth)).toBe("2px");
  expect(await page.locator("textarea").evaluate((el) => getComputedStyle(el).resize)).toBe("none");
});

test("A stat, an alert, a field and a card of text are not torn apart", async ({ page }) => {
  await paper(page, "?case=breaks");
  const kept = await page.evaluate(() =>
    ["#stat", "#alert", "input", "[aria-label=Shift]", "#plain-card"].map((selector) => {
      let el: Element | null = document.querySelector(selector);
      while (el && getComputedStyle(el).breakInside !== "avoid") el = el.parentElement;
      return el ? "kept" : selector;
    }),
  );
  expect(kept).toEqual(["kept", "kept", "kept", "kept", "kept"]);
});

test("A long table in a card prints every row", async ({ page }, info) => {
  test.skip(spawnSync("pdftotext", ["-v"]).error !== undefined, "pdftotext reads the sheets");
  await show(page, "?case=card");
  const file = info.outputPath("card.pdf");
  writeFileSync(file, await page.pdf({ format: "A4", margin: { top: "12mm", bottom: "12mm", left: "12mm", right: "12mm" } }));
  const text = execFileSync("pdftotext", ["-layout", file, "-"]).toString();
  for (const n of [1, 40, 69, 70]) expect(text.match(new RegExp(`Row number ${n} end`, "g"))).toHaveLength(3);
});
