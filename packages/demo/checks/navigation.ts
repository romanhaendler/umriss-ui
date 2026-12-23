/* How a test reaches a page or an example - in every demo.

   By the address, the way a person does. The address comes from the demo's
   outline (`addressOf`) and not from a second list here: a page that moves
   there moves with it here. */

import type { Locator, Page } from "@playwright/test";

export function navigation(addressOf: (pageId: string, exampleId?: string) => string) {
  return {
    /** Opens a page and waits until it stands. */
    async open(page: Page, pageId: string): Promise<void> {
      await page.goto(pageId === "scenarios" ? "/" : addressOf(pageId));
      await page.evaluate(() => document.fonts.ready);
      await page.locator(`[data-block="${pageId}"]`).waitFor({ state: "visible" });
      await settle(page);
    },

    /** Opens a page and brings an example into view. */
    async openExample(page: Page, pageId: string, exampleId: string): Promise<void> {
      await page.goto(addressOf(pageId, exampleId));
      await page.evaluate(() => document.fonts.ready);
      await page.locator(`[data-example="${exampleId}"]`).waitFor({ state: "visible" });
      await settle(page);
    },

    /** Opens the scenarios page and brings a scenario into view. */
    async openScenario(page: Page, scenarioId: string): Promise<void> {
      await page.goto(addressOf("scenarios", scenarioId));
      await page.evaluate(() => document.fonts.ready);
      await page.locator(`[data-scenario="${scenarioId}"]`).waitFor({ state: "visible" });
      await settle(page);
    },
  };
}

/** The stage of a scenario, photographable: the other scenarios are hidden.

    All scenarios stand on one page, so a neighbour's height moves the stage
    to a fractional offset and every glyph edge of its picture with it. Alone
    on the page, from the top, the stage stands where its own content puts it. */
export async function aloneStage(page: Page, scenarioId: string): Promise<Locator> {
  await page.addStyleTag({ content: `.scenario:not([data-scenario="${scenarioId}"]) { display: none; }` });
  await page.evaluate(() => window.scrollTo(0, 0));
  const stage = page.locator(`[data-scenario="${scenarioId}"] .scenarioStage`);
  await stage.scrollIntoViewIfNeeded();
  return stage;
}

/** Waits until the jump marker has run out.

    The marker is an animation. Whoever measures while it runs measures an
    intermediate colour - the accessibility check flickered on exactly that
    under load. */
export async function settle(page: Page): Promise<void> {
  await page.waitForFunction(() => document.querySelector("[data-highlight]") === null);
}

/** The next animation frame: what the page does per frame has run once. */
export async function nextFrame(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
}

/** Waits until no animation is running for three frames in a row, so that one
    started by a frame callback or by the end of another is waited for too.
    Endless ones (a spinner) are not waited for.

    Needed by every test that measures an image or a position AFTER a
    choreography. A fixed wait would not do: it would be too short on a slower
    machine and wasted on every other one. */
export async function standstill(page: Page): Promise<void> {
  await page.evaluate(async () => {
    for (let quiet = 0; quiet < 3; ) {
      await new Promise((frame) => requestAnimationFrame(frame));
      const running = document.getAnimations().filter((a) => {
        const { effect } = a;
        if (a.playState !== "running" || !(effect instanceof KeyframeEffect)) return false;
        /* What is not rendered - the folded page list - is not waited for:
           Firefox never starts its transitions, so they never finish. */
        return effect.getComputedTiming().endTime !== Infinity && effect.target?.checkVisibility() === true;
      });
      quiet = running.length === 0 ? quiet + 1 : 0;
      /* A cancelled animation rejects: it is over too. */
      await Promise.allSettled(running.map((a) => a.finished));
    }
  });
}

/** Turns the wheel and waits until the page has had the event and a frame:
    `mouse.wheel` returns before either. */
export async function wheelBy(page: Page, deltaY: number): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { __wheeled: Promise<unknown> }).__wheeled = new Promise((done) =>
      addEventListener("wheel", () => requestAnimationFrame(done), { once: true, capture: true, passive: true }),
    );
  });
  await page.mouse.wheel(0, deltaY);
  await page.evaluate(() => (window as unknown as { __wheeled: Promise<unknown> }).__wheeled);
}

/** Switches on "all examples with code" on the open page. */
export async function allWithCode(page: Page): Promise<void> {
  await page.getByLabel("all examples with code").check();
}

/** Puts the focus right before an example's stage, so that the next Tab
    enters it - whether the example's code toggle stands above the stage or,
    on a page's first example, under it.

    The stage takes the focus for that one step only: it gives up being
    focusable as soon as the focus leaves it. */
export async function focusBeforeStage(example: Locator): Promise<void> {
  await example.locator(".exampleStage").evaluate((stage: HTMLElement) => {
    stage.tabIndex = -1;
    stage.addEventListener("blur", () => stage.removeAttribute("tabindex"), { once: true });
    stage.focus();
  });
}
