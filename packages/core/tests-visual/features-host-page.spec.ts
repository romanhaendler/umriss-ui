/* The library in a page that is not its own (fixtures/host.tsx): CSS `zoom` and transforms, a shadow
   root and an iframe, a framework's `label` rule, a dark part of a light page. Measured boxes. */

import { test, expect, type Locator, type Page } from "@playwright/test";
import { fixtures } from "@umriss-ui/demo/checks/fixture";

test.skip(({ colorScheme }) => colorScheme === "dark", "Geometry and behaviour: once (light)");

let show: (page: Page, query?: string) => Promise<void>;
test.beforeAll(async () => {
  show = await fixtures(import.meta.url)("host");
});
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
});

const box = async (locator: Locator) => (await locator.boundingBox())!;
/* The panels and dialogs grow in: their boxes are read once they stand. */
const settled = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().map((each) => each.finished.catch(() => undefined))));

const PAGES = [
  "", "?zoom=1.25&on=html", "?zoom=1.25&on=body", "?zoom=0.9&on=body", "?zoom=1.25&on=wrap", "?zoom=0.9&on=wrap",
  "?zoom=1.25&on=portal", "?transform&on=wrap", "?transform&on=portal",
];

for (const query of PAGES) {
  test(`Popups stand at their trigger ${query}`, async ({ page }) => {
    await show(page, query);
    const under = async (trigger: Locator, panel: Locator) => {
      await settled(page);
      const [a, b] = [await box(trigger), await box(panel)];
      expect(Math.abs(b.x - a.x), "left edges").toBeLessThanOrEqual(2);
      const gap = b.y - (a.y + a.height);
      expect(gap, "gap").toBeGreaterThanOrEqual(3);
      expect(gap, "gap").toBeLessThanOrEqual(9);
    };
    const combo = page.getByRole("combobox", { name: "Fruit", exact: true });
    await combo.click();
    await under(page.locator("#combo > *").first(), page.locator('[role="listbox"]').locator("xpath=ancestor-or-self::*[contains(@style,'--_room')]"));
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Actions", exact: true }).click();
    await under(page.getByRole("button", { name: "Actions", exact: true }), page.getByRole("menu"));
    await page.keyboard.press("Escape");

    const tipped = page.getByRole("button", { name: "Tipped", exact: true });
    await tipped.hover();
    const tip = page.getByRole("tooltip");
    await expect(tip).toBeVisible();
    await settled(page);
    const [a, b] = [await box(tipped), await box(tip)];
    expect(Math.abs(b.x + b.width / 2 - (a.x + a.width / 2)), "tip centred").toBeLessThanOrEqual(2);
    expect(Math.abs(a.y - (b.y + b.height) - 8), "tip gap").toBeLessThanOrEqual(2);

    const area = await box(page.locator("#area"));
    await page.mouse.click(area.x + 20, area.y + 10, { button: "right" });
    await settled(page);
    const menu = await box(page.getByRole("menu", { name: "Area" }));
    expect(Math.abs(menu.x - (area.x + 20)), "context menu x").toBeLessThanOrEqual(2);
    expect(Math.abs(menu.y - (area.y + 10)), "context menu y").toBeLessThanOrEqual(2);
  });

  test(`Dialogs are the window's size ${query}`, async ({ page }) => {
    await show(page, query);
    const window = { x: 0, y: 0, width: 1280, height: 800 };
    for (const name of ["Open drawer", "Open modal", "Open palette"]) {
      await page.getByRole("button", { name }).click();
      const dialog = page.locator("dialog[open]");
      await expect(dialog).toBeVisible();
      await settled(page);
      const seen = await box(dialog);
      for (const key of ["x", "y", "width", "height"] as const) expect(Math.abs(seen[key] - window[key]), `${name} ${key}`).toBeLessThanOrEqual(1.5);
      if (name === "Open drawer") {
        const inner = page.getByRole("combobox", { name: "Inner fruit" });
        await inner.click();
        await page.getByRole("option", { name: "Banana" }).click();
        await expect(inner).toHaveValue("Banana");
      }
      await page.keyboard.press("Escape");
      await expect(page.locator("dialog[open]")).toHaveCount(0);
    }
  });
}

for (const host of ["shadow", "frame"]) {
  test(`A toast raised while a drawer stands is inside it (${host})`, async ({ page }) => {
    await show(page, `?host=${host}`);
    const app = host === "frame" ? page.frameLocator("iframe") : page;
    await app.getByRole("button", { name: "Open drawer" }).click();
    await app.getByRole("button", { name: "More" }).click();
    await app.getByRole("menuitem", { name: "Save" }).click();
    await expect(app.locator("dialog[open]").getByText("Saved in the drawer")).toBeVisible();
    await app.getByRole("button", { name: /Saved in the drawer/ }).click();
  });
}

test("A drawer in an iframe locks the frame's scroll, not the page's", async ({ page }) => {
  await show(page, "?host=frame");
  const frame = page.frameLocator("iframe");
  await frame.getByRole("button", { name: "Open drawer" }).click();
  const overflow = () => page.evaluate(() => [document.documentElement.style.overflow, document.querySelector("iframe")!.contentDocument!.documentElement.style.overflow]);
  await expect.poll(overflow).toEqual(["", "hidden"]);
  await page.keyboard.press("Escape");
  await expect.poll(overflow).toEqual(["", ""]);
});

test("A toast dismissed by the mouse leaves the focus in the dialog", async ({ page }) => {
  await show(page);
  await page.getByRole("button", { name: "Open modal" }).click();
  const notify = page.getByRole("button", { name: "Notify" });
  await notify.click();
  await notify.focus();
  await page.getByRole("button", { name: /From the modal/ }).click();
  await expect(page.getByText("From the modal")).toHaveCount(0);
  await expect(notify).toBeFocused();
});

for (const more of ["", "&more"]) {
  test(`A framework's label rule leaves the controls whole ${more}`, async ({ page }) => {
    const sizes = () =>
      page.locator("#labels").evaluate((labels) =>
        [...labels.querySelectorAll('input[type="checkbox"] + span, input[type="radio"] + span:empty, input[role="switch"] + span, [aria-label="Segments"] label')].map((each) => {
          const { width, height } = each.getBoundingClientRect();
          return `${Math.round(width)}x${Math.round(height)}`;
        }),
      );
    await show(page);
    const plain = await sizes();
    await show(page, `?css=label${more}`);
    const seen = await sizes();
    /* A bold word makes its segment wider: there only the height holds. */
    const compared = (all: string[]) => (more ? all.map((size, i) => (i < 4 ? size : size.split("x")[1])) : all);
    expect(compared(seen)).toEqual(compared(plain));
    const gaps = await page.locator("#labels").evaluate((labels) =>
      [...labels.querySelectorAll('input[type="checkbox"] + span')].map((part) => Math.round(part.nextElementSibling!.getBoundingClientRect().left - part.getBoundingClientRect().right)),
    );
    expect(gaps).toEqual([8, 8]);
  });
}

test("A label beside a control stands at its middle", async ({ page }) => {
  await show(page);
  const off = await page.locator("#start").evaluate((start) =>
    [...start.children].map((field) => {
      const label = field.querySelector("label, [id]")!.getBoundingClientRect();
      const control = field.querySelector('input:not([type="radio"]), [role="radiogroup"]')!.getBoundingClientRect();
      return [field.textContent!.slice(0, 12), +(label.y + label.height / 2 - (control.y + control.height / 2)).toFixed(1)];
    }),
  );
  for (const [name, px] of off) expect(Math.abs(px as number), `${name}`).toBeLessThanOrEqual(1.5);
});

test("A popup opened from a dark part of the page is dark", async ({ page }) => {
  await show(page);
  await page.getByRole("button", { name: "Dark actions" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  const scheme = (locator: Locator) => locator.evaluate((each) => getComputedStyle(each).colorScheme);
  expect(await scheme(page.getByRole("menu"))).toBe("dark");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Dark tipped" }).hover();
  expect(await scheme(page.getByRole("tooltip"))).toBe("dark");
  /* And from a light part of it, the page's. */
  await page.mouse.move(0, 0);
  await page.getByRole("button", { name: "Actions", exact: true }).click();
  expect(await scheme(page.getByRole("menu"))).toBe(await scheme(page.locator("body")));
});

for (const name of ["Open modal", "Open drawer"]) {
  test(`A dialog opened again while it leaves comes back from where it stands (${name})`, async ({ page }) => {
    await show(page);
    await page.getByRole("button", { name }).click();
    await settled(page);
    await page.keyboard.press("Escape");
    const seen = await page.evaluate(async (name) => {
      const sheet = document.querySelector("dialog[open] > div:not([aria-hidden])")!;
      const opacity = () => Number(getComputedStyle(sheet).opacity);
      const frame = () => new Promise(requestAnimationFrame);
      while (opacity() > 0.7) await frame();
      const before = opacity();
      [...document.querySelectorAll("button")].find((each) => each.textContent === name)!.click();
      const after: number[] = [];
      for (let i = 0; i < 6; i++) {
        await frame();
        after.push(opacity());
      }
      return { before, least: Math.min(...after) };
    }, name);
    expect(seen.least).toBeGreaterThan(seen.before - 0.15);
    await settled(page);
    await expect(page.locator("dialog[open]")).toBeVisible();
  });
}

test("A caller's class still hides a checkbox and a switch", async ({ page }) => {
  await show(page);
  await page.addStyleTag({ content: ".hidden { display: none }" });
  const labels = page.locator("#labels label").filter({ hasText: /^(Checkbox|Switch)$/ });
  await expect(labels).toHaveCount(2);
  await labels.evaluateAll((all) => all.forEach((label) => label.classList.add("hidden")));
  for (const label of await labels.all()) await expect(label).toBeHidden();
});
