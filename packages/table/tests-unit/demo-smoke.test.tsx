// @vitest-environment jsdom
/* Smoke test of the demo of @umriss-ui/table; what every demo has to hold stands
   in `smokeSuite`. */

import { expect, it } from "vitest";
import { Page } from "@umriss-ui/demo";
import { DEFAULT_WORDING, ToastProvider } from "@umriss-ui/core";
import { smokeSuite, namedExamples } from "../../demo/tests-support/smokeSuite";
import { App } from "../demo/App";
import { DEMO } from "../demo/examples";
import { ALL_PAGES } from "../demo/outline";

smokeSuite({
  demo: DEMO,
  pages: ALL_PAGES,
  App,
  wrap: (content) => <ToastProvider>{content}</ToastProvider>,
  wording: DEFAULT_WORDING,
  pageSuffix: " with its tables",
  checkPage: (host, page) => {
    /* Installation and the API index document no type: they have no API table. */
    if (page.types.length > 0) expect(host.querySelectorAll(".apiTable tbody tr").length).toBeGreaterThan(0);
  },
  ownTests: (mount) => {
    it("links First table's keys and core's Input keys from the Search page, and says on First table what a screen reader meets", async () => {
      const page = (id: string) => ALL_PAGES.find((one) => one.id === id)!;
      const search = await mount(<Page demo={DEMO} page={page("search")} />);
      const keyboard = search.host.querySelector('section[aria-labelledby="keyboard-search"]');
      expect(keyboard?.textContent).toContain("The keys of First table and Input apply here.");
      expect([...(keyboard?.querySelectorAll("a") ?? [])].map((a) => a.getAttribute("href"))).toEqual([
        "/first-table/#keyboard-first-table",
        "/core/input/#keyboard-input",
      ]);
      await search.unmount();

      const first = await mount(<Page demo={DEMO} page={page("first-table")} />);
      const sections = [...first.host.querySelectorAll(".section h2")].map((h) => h.textContent);
      expect(sections.indexOf("Accessibility")).toBe(sections.indexOf("Keyboard") + 1);
      expect(first.host.querySelector('section[aria-labelledby="accessibility-first-table"] p')).not.toBeNull();
      await first.unmount();
    });
  },
  setTests: () => namedExamples(DEMO, "@umriss-ui/table"),
  load: async () => {
    const [{ DEMO: demo }, core] = await Promise.all([import("../demo/examples"), import("@umriss-ui/core")]);
    return { demo, wrap: (content) => <core.ToastProvider>{content}</core.ToastProvider> };
  },
});
