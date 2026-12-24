/* Smoke test of a demo: it mounts in jsdom, every page renders, every example
   and scenario renders. The cheapest place at which an example that does not
   run at all shows up - the browser suite pays for the same proof with two
   pictures per example.

   Each package hands in its own modules: the demo's, and its library's
   provider and wording, so that both are the instance its examples use. */

import { describe, expect, it, vi } from "vitest";
import { StrictMode, act } from "react";
import type { ComponentType, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Page } from "../src";

type Demo = Parameters<typeof Page>[0]["demo"];
type PageData = Parameters<typeof Page>[0]["page"];
type Wrap = (content: ReactNode) => ReactNode;

export interface SmokeSuite {
  demo: Demo;
  pages: readonly PageData[];
  App: ComponentType;
  /** What every mount stands in: the toast provider where the examples need one. */
  wrap?: Wrap;
  /** The wording's two words for a feed that is behind. */
  wording: { freshnessDisconnected: string; freshnessStale: string };
  /** The name of a page's test, after "renders the page <name>". */
  pageSuffix?: string;
  /** What a page shows, beyond standing there with its API index. */
  checkPage: (host: HTMLDivElement, page: PageData) => void;
  /** The package's own tests of its demo. */
  ownTests?: (mount: Mount) => void;
  /** Further tests of the examples as a set. */
  setTests: () => void;
  /** Where the scenarios' tests stand. */
  scenariosIn?: "demo" | "set";
  /** The demo and what its scenarios stand in, loaded anew. */
  load: () => Promise<{ demo: Demo; wrap?: Wrap }>;
}

export type Mount = (content: ReactNode) => Promise<{ host: HTMLDivElement; unmount: () => Promise<void> }>;

/** The tables and grids of a render that a screen reader meets without a name. */
export function unnamedTables(host: Element): string[] {
  const named = (table: Element) =>
    (table.getAttribute("aria-label") ?? "").trim() !== "" ||
    (table.getAttribute("aria-labelledby") ?? "").split(/\s+/).some((id) => id !== "" && document.getElementById(id)?.textContent?.trim()) ||
    (table.querySelector(":scope > caption")?.textContent ?? "").trim() !== "";
  return [...host.querySelectorAll('table, [role="table"], [role="grid"], [role="treegrid"]')]
    .filter((table) => !/^(presentation|none)$/.test(table.getAttribute("role") ?? "") && !named(table))
    .map((table) => `<${table.tagName.toLowerCase()}> ${(table.textContent ?? "").slice(0, 60)}`);
}

/** The tests of the titles and names, for a package whose examples import it by name. */
export function namedExamples(demo: Demo, packageName: string): void {
  it("each one carries a title", () => {
    for (const example of demo.examples) {
      expect(example.title.trim(), `${example.pageId}/${example.id}`).not.toBe("");
    }
  });

  it("name the package by name and carry no title in the source", () => {
    for (const example of demo.examples) {
      const where = `${example.pageId}/${example.id}`;
      expect(example.source, where).not.toContain("export const title");
      expect(example.source, where).not.toContain("../../../src");
      expect(example.source, where).toContain(`from "${packageName}"`);
    }
  });
}

export function smokeSuite({ demo, pages, App, wrap = (content) => content, wording, pageSuffix = "", checkPage, ownTests, setTests, scenariosIn = "set", load }: SmokeSuite): void {
  /** Renders, and gives back the node together with its teardown - the teardown
      belongs to the test: an example that throws only while being cleaned up is
      just as broken. */
  const mount: Mount = async (content) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(<StrictMode>{wrap(content)}</StrictMode>);
    });
    return {
      host,
      unmount: async () => {
        await act(async () => {
          root.unmount();
        });
        host.remove();
      },
    };
  };

  const scenarios = () =>
    it.each(demo.scenarios.map((s) => [s.id, s] as const))("renders the scenario %s", async (_name, scenario) => {
      const { host, unmount } = await mount(<scenario.Component />);
      expect(unnamedTables(host), "tables without a name").toEqual([]);
      await unmount();
    });

  describe("Demo smoke test", () => {
    it("mounts the shell without an error", async () => {
      const { host, unmount } = await mount(<App />);
      expect(host.querySelector("main")).not.toBeNull();
      expect(host.textContent).toContain("umriss-ui");
      await unmount();
    });

    it.each(pages.map((p) => [p.name, p] as const))(`renders the page %s${pageSuffix}`, async (_name, page) => {
      const { host, unmount } = await mount(<Page demo={demo} page={page} />);
      expect(host.querySelector(`[data-block="${page.id}"]`)).not.toBeNull();
      /* The generated page: an entry for every export, by its anchor. */
      if (page.body === "api-index") {
        /* Read once: core's index has some 250 anchors. */
        const ids = new Set([...host.querySelectorAll("[id]")].map((one) => one.id));
        for (const anchor of demo.apiIndex!.anchors) expect(ids.has(anchor), anchor).toBe(true);
      }
      checkPage(host, page);
      await unmount();
    });

    ownTests?.(mount);

    it.each(demo.examples.map((e) => [`${e.pageId}/${e.id}`, e] as const))("renders the example %s", async (_name, example) => {
      const { host, unmount } = await mount(<example.Component />);
      expect(unnamedTables(host), "tables without a name").toEqual([]);
      await unmount();
    });

    if (scenariosIn === "demo") scenarios();
  });

  describe("The examples as a set", () => {
    setTests();

    it("have unique anchors per page", () => {
      const seen = new Set<string>();
      for (const example of demo.examples) {
        const key = `${example.pageId}/${example.id}`;
        expect(seen.has(key), key).toBe(false);
        seen.add(key);
      }
    });

    if (scenariosIn === "set") scenarios();

    it("show no stale or lost feed when the page is loaded in 2030", async () => {
      /* A world has a fixed moment; a feed's freshness counts from page load.
         The modules are loaded anew under the clock, as a visitor's page would
         be: a scenario that ties its feed to the world's date shows it lost. */
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(2030, 0, 1));
      try {
        vi.resetModules();
        const { demo: loaded, wrap: fresh = (content: ReactNode) => content } = await load();
        for (const scenario of loaded.scenarios) {
          const { host, unmount } = await mount(fresh(<scenario.Component />));
          expect(host.textContent, scenario.id).not.toContain(wording.freshnessDisconnected);
          expect(host.textContent, scenario.id).not.toContain(wording.freshnessStale);
          await unmount();
        }
      } finally {
        vi.useRealTimers();
      }
    });

    it("leave no written page without an example", () => {
      const without = pages.filter((p) => p.body === undefined && !demo.examples.some((e) => e.pageId === p.id));
      expect(without.map((p) => p.id)).toEqual([]);
    });
  });
}
