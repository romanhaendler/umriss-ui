// @vitest-environment jsdom
/* Smoke test of the demo of @umriss-ui/core; what every demo has to hold stands
   in `smokeSuite`. */

import { expect, it } from "vitest";
import { DEFAULT_WORDING, ToastProvider } from "../src";
import { Page } from "@umriss-ui/demo";
import { smokeSuite } from "../../demo/tests-support/smokeSuite";
import { App } from "../demo/App";
import { DEMO } from "../demo/examples";
import { ALL_PAGES } from "../demo/outline";

const EXAMPLES = DEMO.examples;

smokeSuite({
  demo: DEMO,
  pages: ALL_PAGES,
  App,
  wrap: (content) => <ToastProvider>{content}</ToastProvider>,
  wording: DEFAULT_WORDING,
  checkPage: (host, page) => {
    if (page.body === "api-index") return;
    /* "On this page" names every section heading and the configurator, in
       the page's order. */
    const listed = [...host.querySelectorAll('nav[aria-label="On this page"] a')].map((a) => a.getAttribute("href")!.split("#")[1]);
    const anchors = [...host.querySelectorAll(".sectionTitle[id], .configurator[id]")].map((el) => el.id);
    expect(listed.filter((id) => anchors.includes(id!))).toEqual(anchors);
  },
  ownTests: (mount) => {
    it("links a hook in a page's import line to its entry on the API index (ADR-0044)", async () => {
      const { host, unmount } = await mount(<Page demo={DEMO} page={ALL_PAGES.find((p) => p.id === "toast")!} />);
      const links = [...host.querySelectorAll(".importLine a")].map((a) => [a.textContent, a.getAttribute("href")]);
      expect(links).toEqual([["useToast", "/api/#useToast"]]);
      await unmount();
    });

    it("has a props table with at least one row for the first page with types", async () => {
      const { host, unmount } = await mount(<Page demo={DEMO} page={ALL_PAGES.find((p) => p.types.length > 0)!} />);
      expect(host.querySelectorAll(".apiTable tbody tr").length).toBeGreaterThan(0);
      await unmount();
    });

    /* A configurator renders in its page's first slot, and at rest its code is
       the bare element - every control starts at its default. */
    it("has a configurator on every page that can be configured", () => {
      expect(DEMO.configurators.map((one) => one.name).sort()).toEqual([
        "Alert", "Avatar", "Badge", "Button", "Checkbox", "Combobox", "DatePicker", "DateRangePicker", "DateTimePicker",
        "DateTimeRangePicker", "Divider", "FormField", "IconButton", "Input", "Meter", "MultiSelect", "NumberInput",
        "ProgressBar", "RadioGroup", "RangeSlider", "SegmentedControl", "Select", "Skeleton", "Slider", "Sparkline", "Stat", "Switch", "Tag", "Text",
        "Textarea", "TimeInput",
      ]);
    });

    it.each(DEMO.configurators.map((c) => [c.name, c] as const))("renders the configurator of %s at rest", async (name, configurator) => {
      const { host, unmount } = await mount(<Page demo={DEMO} page={ALL_PAGES.find((p) => p.id === configurator.pageId)!} />);
      const code = host.querySelector(`[data-configurator="${configurator.pageId}"] pre code`)?.textContent ?? "";
      const element = code.split("\n\n")[1] ?? "";
      expect(element.startsWith(`<${name}`)).toBe(true);
      /* The attributes it carries are the required ones, and no other - a
         required glyph stands between the tags. */
      const open = element.replace(/"[^"]*"/g, '""');
      const attributes = [...open.slice(0, open.indexOf(">")).matchAll(/ ([\w-]+)(?==|[ />])/g)].map(([, prop]) => prop);
      expect(attributes).toEqual(Object.keys(configurator.required).filter((prop) => prop !== "children"));
      await unmount();
    });
  },
  setTests: () => {
    it("all lie on a page that exists", () => {
      const pageIds = new Set(ALL_PAGES.map((p) => p.id));
      for (const example of EXAMPLES) {
        expect(pageIds.has(example.pageId), `${example.pageId}/${example.id}`).toBe(true);
      }
    });

    it("show neither a title nor a library path in their source", () => {
      for (const example of EXAMPLES) {
        expect(example.source, `${example.pageId}/${example.id}`).not.toContain("export const title");
        expect(example.source, `${example.pageId}/${example.id}`).not.toContain("../../../src");
        expect(example.source).toContain("@umriss-ui/core");
      }
    });
  },
  load: async () => {
    const [{ DEMO: demo }, core] = await Promise.all([import("../demo/examples"), import("../src")]);
    return { demo, wrap: (content) => <core.ToastProvider>{content}</core.ToastProvider> };
  },
});
