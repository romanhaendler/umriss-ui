// @vitest-environment jsdom
/* A move to a screen of another pixel density leaves the size alone: the
   schedule draws anew on the density's own media query. */

import { describe, expect, it, vi } from "vitest";
import { ScheduleScene } from "../src/scene";

describe("the pixel density", () => {
  it("is watched while the plot is there, and draws anew when it changes", () => {
    const listeners = new Set<() => void>();
    vi.stubGlobal("matchMedia", () => ({
      addEventListener: (_: string, l: () => void) => listeners.add(l),
      removeEventListener: (_: string, l: () => void) => listeners.delete(l),
    }));
    const frame = vi.fn(() => 1);
    vi.stubGlobal("requestAnimationFrame", frame);
    const scene = new ScheduleScene();
    scene.bind(document.createElement("div"), document.createElement("div"), document.createElement("canvas"), document.createElement("canvas"));
    expect(listeners.size).toBe(1);
    frame.mockClear();
    scene.unbind();
    scene.bind(document.createElement("div"), document.createElement("div"), document.createElement("canvas"), document.createElement("canvas"));
    for (const listener of [...listeners]) listener();
    expect(listeners.size).toBe(1);
    expect(frame).toHaveBeenCalled();
    scene.unbind();
    expect(listeners.size).toBe(0);
    vi.unstubAllGlobals();
  });
});
