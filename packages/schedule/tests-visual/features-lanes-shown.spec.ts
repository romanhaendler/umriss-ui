/* An example is the shop window: every schedule shows all its lanes at every
   width. Light only. */

import { test, expect } from "@playwright/test";
import { ALL_PAGES, open } from "./navigation";

test.beforeEach(() => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
});

/* The examples that are about scrolling lanes, or about many of them. */
const SCROLLS = ["many-lanes", "thirty-lanes", "highlight-a-lane", "show-a-finding", "benchmark"];

for (const width of [1280, 768, 360]) {
  test(`no example cuts a lane off at ${width} px`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 900 });
    const cut: string[] = [];
    for (const { id } of [{ id: "scenarios" }, ...ALL_PAGES]) {
      await open(page, id);
      cut.push(
        ...(await page.evaluate(
          ({ id, scrolls }) =>
            [...document.querySelectorAll("[data-schedule-headers]")].flatMap((column) => {
              const example = column.closest("[data-example], [data-scenario]");
              const name = example?.getAttribute("data-example") ?? example?.getAttribute("data-scenario") ?? "?";
              if (scrolls.includes(name)) return [];
              const rows = column.querySelectorAll("[data-row]");
              const last = rows[rows.length - 1];
              if (last === undefined) return [];
              const by = Math.round(last.getBoundingClientRect().bottom - column.getBoundingClientRect().bottom);
              return by > 1 ? [`${id}/${name}: ${by} px`] : [];
            }),
          { id, scrolls: SCROLLS },
        )),
      );
    }
    expect(cut).toEqual([]);
  });
}
