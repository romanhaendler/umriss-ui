// @vitest-environment jsdom

/* A chart that follows the printed page: the change of matchMedia("print")
   takes the plot's new size and draws it in the same task, without a frame. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { useChart } from "../src";
import { renderChart, sizePlot } from "./renderChart";

const rows = [
  { t: 0, a: 1 },
  { t: 1, a: 2 },
];

function Plain() {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label="print" height={200}>
      <XAxis value="t" />
      <YAxis />
      <Line value="a" name="A" />
    </Chart>
  );
}

const listeners = new Map<string, Set<() => void>>();

function fakeMatchMedia(query: string) {
  const set = listeners.get(query) ?? new Set<() => void>();
  listeners.set(query, set);
  return {
    matches: false,
    media: query,
    addEventListener: (_: string, fn: () => void) => set.add(fn),
    removeEventListener: (_: string, fn: () => void) => set.delete(fn),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  listeners.clear();
});

describe("Printing", () => {
  it("takes the plot's size at the change of the print media query, in the same task", async () => {
    vi.stubGlobal("matchMedia", fakeMatchMedia);
    const ctx = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
    vi.stubGlobal("Path2D", function () { return ctx; });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
    sizePlot(400, 200);
    const { host, unmount } = await renderChart(<Plain />);
    const canvas = host.querySelector("canvas") as HTMLCanvasElement;
    expect(canvas.style.width).toBe("400px");

    sizePlot(250, 200);
    act(() => listeners.get("print")?.forEach((fn) => fn()));
    expect(canvas.style.width).toBe("250px");

    unmount();
    expect(listeners.get("print")?.size).toBe(0);
  });

  it("clears no canvas while the page is printed: a clear on paper wipes what lies below", async () => {
    const print = { matches: false };
    vi.stubGlobal("matchMedia", (query: string) => ({ ...fakeMatchMedia(query), get matches() { return query === "print" && print.matches; } }));
    const clears: number[] = [];
    const context = (canvas: HTMLCanvasElement): unknown =>
      new Proxy({}, { get: (_, key) => (key === "canvas" ? canvas : key === "clearRect" ? () => clears.push(1) : () => ({ width: 0 })), set: () => true });
    vi.stubGlobal("Path2D", function () { return context(document.createElement("canvas")); });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
      return context(this) as never;
    });
    sizePlot(400, 200);
    const { unmount } = await renderChart(<Plain />);
    const change = () => act(() => listeners.get("print")?.forEach((fn) => fn()));
    expect(clears.length).toBeGreaterThan(0);

    // Without a new size too: a chart of fixed width is redrawn for paper all the same.
    clears.length = 0;
    const widths = vi.spyOn(HTMLCanvasElement.prototype, "width", "set");
    print.matches = true;
    change();
    // Emptied by a change of width, never by assigning the one it has: that is a recorded clear too.
    expect(widths.mock.calls).toEqual([[401], [400], [401], [400]]);
    expect(clears).toHaveLength(0);

    // The screen clears again.
    print.matches = false;
    change();
    expect(clears).toHaveLength(2);
    unmount();
  });

  it("mounts and unmounts against a media query that only has addListener", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, media: "print", addListener: () => undefined, removeListener: () => undefined }));
    const ctx = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
    vi.stubGlobal("Path2D", function () { return ctx; });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
    sizePlot(400, 200);
    const { unmount } = await renderChart(<Plain />);
    expect(() => unmount()).not.toThrow();
  });
});
