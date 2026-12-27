/* What stands on the sheets of a printed calculation (Chromium only: `page.pdf()` is). */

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

for (const [gap, landscape] of [
  [0, true],
  [700, false],
  [0, false],
] as const) {
  test(`no line is printed over another at a page break (${gap} px before, ${landscape ? "landscape" : "portrait"})`, async ({ page }) => {
    await open(page, `?gap=${gap}`);
    const printed = await sheets(page, { landscape });
    expect(overprinted(printed)).toEqual([]);
    const all = printed.text.join("\n");
    expect(new Set(all.match(/Position \d+/g)).size).toBe(24);
    expect(new Set(all.match(/Price of \d+/g)).size).toBe(24);
    expect(all).toContain("After the calculation.");
  });
}
