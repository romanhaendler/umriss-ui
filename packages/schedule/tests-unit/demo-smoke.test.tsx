// @vitest-environment jsdom
/* Smoke test of the demo of @umriss-ui/schedule; what every demo has to hold stands
   in `smokeSuite`. */

import { expect, it } from "vitest";
import { Page } from "@umriss-ui/demo";
import { DEFAULT_WORDING, ToastProvider } from "@umriss-ui/core";
import { smokeSuite, namedExamples } from "../../demo/tests-support/smokeSuite";
import { App } from "../demo/App";
import { DEMO } from "../demo/examples";
import { ALL_PAGES } from "../demo/outline";

/** Named exceptions: pages without a props table, each with its reason.

    Most of them share one. Since the demo was cut by feature
    a chapter is one thing `<Schedule>` can
    do, and the props that do it are props of `<Schedule>` - whose table stands
    once, on *First schedule*. Repeating that table on thirteen chapters would
    be thirteen copies of one thing to keep true, and a reader who wants the
    whole surface has one page to go to. */
const A_CHAPTER = "A feature of `<Schedule>`; its props stand once, in `ScheduleProps` on *First schedule*.";

const WITHOUT_TABLE: Readonly<Record<string, string>> = {
  installation: "The setup page: the props and the data types stand on the pages of the parts.",
  ripple: "A function with positional parameters of types documented on their own pages - it has no props.",
  "time-axis": A_CHAPTER,
  "pan-and-zoom": A_CHAPTER,
  "now-line": A_CHAPTER,
  "bar-labels": A_CHAPTER,
  appearances: A_CHAPTER,
  overlap: A_CHAPTER,
  routes: A_CHAPTER,
  selection: A_CHAPTER,
  "linked-schedules": A_CHAPTER,
  handle: A_CHAPTER,
  "move-and-lane": A_CHAPTER,
  stretch: A_CHAPTER,
  snapping: A_CHAPTER,
  placing: A_CHAPTER,
  "where-it-may-go": A_CHAPTER,
};


smokeSuite({
  demo: DEMO,
  pages: ALL_PAGES,
  App,
  wrap: (content) => <ToastProvider>{content}</ToastProvider>,
  wording: DEFAULT_WORDING,
  pageSuffix: " with its tables",
  checkPage: (host, page) => {
    if (page.body !== "api-index" && WITHOUT_TABLE[page.id] === undefined) {
      expect(host.querySelectorAll(".apiTable tbody tr").length).toBeGreaterThan(0);
    }
  },
  ownTests: (mount) => {
    it("gives Dependencies and Pan and zoom their own keys beside First schedule's, and says on First schedule what a screen reader meets", async () => {
      const page = (id: string) => ALL_PAGES.find((one) => one.id === id)!;
      for (const [id, own] of [
        ["dependencies", ["] or t", "[ or Shift+T"]],
        ["pan-and-zoom", ["Home / End", "PageUp / PageDown"]],
      ] as const) {
        const { host, unmount } = await mount(<Page demo={DEMO} page={page(id)} />);
        const keyboard = host.querySelector(`section[aria-labelledby="keyboard-${id}"]`);
        for (const key of own) expect(keyboard?.textContent, id).toContain(key);
        expect(keyboard?.textContent).toContain("The keys of First schedule apply here.");
        expect(keyboard?.querySelector("p a")?.getAttribute("href")).toBe("/schedule/#keyboard-schedule");
        await unmount();
      }

      const first = await mount(<Page demo={DEMO} page={page("schedule")} />);
      const sections = [...first.host.querySelectorAll(".section h2")].map((h) => h.textContent);
      expect(sections.indexOf("Accessibility")).toBe(sections.indexOf("Keyboard") + 1);
      expect(first.host.querySelector('section[aria-labelledby="accessibility-schedule"] p')).not.toBeNull();
      await first.unmount();
    });
  },
  setTests: () => namedExamples(DEMO, "@umriss-ui/schedule"),
  load: async () => {
    const [{ DEMO: demo }, core] = await Promise.all([import("../demo/examples"), import("@umriss-ui/core")]);
    return { demo, wrap: (content) => <core.ToastProvider>{content}</core.ToastProvider> };
  },
});
