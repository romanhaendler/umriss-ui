// @vitest-environment jsdom
/* Smoke test of the demo of @umriss-ui/calculation; what every demo has to hold stands
   in `smokeSuite`. */

import { expect } from "vitest";
import { DEFAULT_WORDING, ToastProvider } from "@umriss-ui/core";
import { smokeSuite, namedExamples } from "../../demo/tests-support/smokeSuite";
import { App } from "../demo/App";
import { DEMO } from "../demo/examples";
import { ALL_PAGES } from "../demo/outline";

/** Named exceptions: pages without a props table, each with its reason. */
const WITHOUT_TABLE: Readonly<Record<string, string>> = {
  installation: "Setting up the package; the elements' props stand on the pages after it.",
  "what-can-go-wrong": "Behaviour of the elements documented on the pages before; it has no props of its own.",
  "worked-examples": "Worked examples of the elements documented on the pages before; they have no props of their own.",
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
  setTests: () => namedExamples(DEMO, "@umriss-ui/calculation"),
  load: async () => {
    const [{ DEMO: demo }, core] = await Promise.all([import("../demo/examples"), import("@umriss-ui/core")]);
    return { demo, wrap: (content) => <core.ToastProvider>{content}</core.ToastProvider> };
  },
});
