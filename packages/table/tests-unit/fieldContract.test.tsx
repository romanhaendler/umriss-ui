// @vitest-environment jsdom
/* The demos and scenarios of the table mount without a deprecation warning: a core field
   that still gets its old `onChange(value)` names the new one in development (ADR-0081). */

import { describe, expect, it, vi } from "vitest";
import { act } from "react";
import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { DEMO } from "../demo/examples";

async function mountAndUnmount(Component: ComponentType): Promise<void> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(<Component />));
  await act(async () => root.unmount());
  host.remove();
}

/* One test per demo: mounted all in one, their sum ran into the time limit on a busy machine.
   A name warns once per file, so the test that fails names the first demo that calls it. */
const MOUNTED = [
  ...DEMO.examples.map((e) => [`example ${e.pageId}/${e.id}`, e.Component] as const),
  ...DEMO.scenarios.map((s) => [`scenario ${s.id}`, s.Component] as const),
];

describe("the field contract", () => {
  it.each(MOUNTED)("%s calls no core field's deprecated name", async (_name, Component) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      await mountAndUnmount(Component);
      const deprecated = warn.mock.calls.map((c) => String(c[0])).filter((m) => m.includes("is deprecated"));
      expect(deprecated).toEqual([]);
    } finally {
      warn.mockRestore();
    }
  });
});
