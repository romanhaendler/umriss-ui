/* What stands on the sheets of a printed dashboard (Chromium only: `page.pdf()` is). */

import { test, expect } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";
import { overprinted, sheets } from "@umriss-ui/demo/checks/sheets";

let open: Awaited<ReturnType<ReturnType<typeof fixtures>>>;
test.beforeAll(async () => {
  open = await fixtures(import.meta.url)("print");
});

test.beforeEach(({ browserName }) => {
  test.skip(test.info().project.name.endsWith("dark"), "a behaviour test runs once (light)");
  test.skip(browserName !== "chromium", "page.pdf() is Chromium's");
});

/* Portrait is the dashboard as a list, landscape its grid. */
for (const landscape of [false, true]) {
  test(`a tile that holds more than its rows prints all of it (${landscape ? "landscape" : "portrait"})`, async ({ page }) => {
    await open(page);
    const printed = await sheets(page, { landscape });
    const all = printed.text.join("\n");
    for (const [name, count] of [["Order", 20], ["Line", 20], ["Shipment", 90], ["Figure", 1]] as const) {
      expect(new Set(all.match(new RegExp(`${name} \\d+ of ${count}\\b`, "g"))).size, name).toBe(count);
    }
    expect(overprinted(printed)).toEqual([]);
    /* A tile shorter than a sheet stands whole on one. */
    expect(printed.text.filter((sheet) => /Order \d+ of 20/.test(sheet))).toHaveLength(1);
  });
}
