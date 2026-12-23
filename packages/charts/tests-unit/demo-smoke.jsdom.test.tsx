// @vitest-environment jsdom
/* Smoke test of the demo of @umriss-ui/charts; what every demo has to hold stands
   in `smokeSuite`. */

import { expect, it } from "vitest";
import { DEFAULT_WORDING } from "@umriss-ui/core";
import { Page } from "@umriss-ui/demo";
import { smokeSuite, namedExamples } from "../../demo/tests-support/smokeSuite";
import { App } from "../demo/App";
import { DEMO } from "../demo/examples";
import { ALL_PAGES } from "../demo/outline";

smokeSuite({
  demo: DEMO,
  pages: ALL_PAGES,
  App,
  wording: DEFAULT_WORDING,
  checkPage: (host, page) => {
    if (page.types.length > 0) expect(host.querySelectorAll(".apiTable tbody tr").length).toBeGreaterThan(0);
  },
  ownTests: (mount) => {
    it("runs no example on the front door", async () => {
      /* Not a matter of taste: the benchmark measures the moment it exists, and a
         front door is to measure nothing. */
      window.history.replaceState({}, "", "/");
      const { host, unmount } = await mount(<App />);
      expect(host.querySelectorAll("[data-example]")).toHaveLength(0);
      await unmount();
    });

    it("links the Chart page's keys from the Line page, and says on the Chart page what a screen reader meets", async () => {
      const page = (id: string) => ALL_PAGES.find((one) => one.id === id)!;
      const line = await mount(<Page demo={DEMO} page={page("line")} />);
      const keyboard = line.host.querySelector('section[aria-labelledby="keyboard-line"]');
      expect(keyboard?.textContent).toContain("The keys of Chart apply here.");
      expect(keyboard?.querySelector("a")?.getAttribute("href")).toBe("/chart/#keyboard-chart");
      await line.unmount();

      const chart = await mount(<Page demo={DEMO} page={page("chart")} />);
      const sections = [...chart.host.querySelectorAll(".section h2")].map((h) => h.textContent);
      expect(sections.indexOf("Accessibility")).toBe(sections.indexOf("Keyboard") + 1);
      expect(chart.host.querySelector("#keyboard-chart")).not.toBeNull();
      expect(chart.host.querySelector('section[aria-labelledby="accessibility-chart"] p')).not.toBeNull();
      await chart.unmount();
    });
  },
  scenariosIn: "demo",
  setTests: () => namedExamples(DEMO, "@umriss-ui/charts"),
  load: async () => ({ demo: (await import("../demo/examples")).DEMO }),
});
