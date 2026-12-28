/* What an axis writes where there is too little room for it. */

import { describe, expect, it } from "vitest";
import { barEdges } from "../src/colourBar";
import { computeLayout, type AxisInput } from "../src/layout";

const measure = (text: string) => ({ width: Math.max(...text.split("\n").map((l) => l.length)) * 7, height: 14 });

const layout = (width: number, height: number, axis: Partial<AxisInput> & Pick<AxisInput, "position">) => {
  const orientation = axis.position === "bottom" ? ("x" as const) : ("y" as const);
  return computeLayout({
    width,
    height,
    padding: { top: 0, right: 0, bottom: 0, left: 0 },
    axes: [{ key: `${orientation}:a`, id: "a", orientation, grid: false, extent: [0, 1], domainMode: "nice", ...axis }],
    measure,
    hysteresis: new Map(),
  });
};

const named = (names: readonly string[]): Partial<AxisInput> => ({
  extent: [-0.5, names.length - 0.5],
  tickValues: names.map((_, i) => i),
  tickFormat: (v: number) => names[v] ?? "",
  numeric: false,
});

const rows = Array.from({ length: 40 }, (_, i) => `Kunststoffspritzgussmaschine Halle 7 Nord ${i}`);

describe("rows along y", () => {
  it("cuts long names at their share of the width", () => {
    const l = layout(340, 600, { position: "left", ...named(rows.slice(0, 4)) });
    expect(l.plot.width).toBeGreaterThan(170);
    // Cut in the middle: at their ends the four would read alike.
    const labels = l.axes[0]!.ticks.map((t) => t.label);
    for (const label of labels) expect(label).toContain("…");
    expect(new Set(labels).size).toBe(4);
  });

  it("writes every k-th name where a row is lower than a line", () => {
    const ticks = layout(700, 240, { position: "left", ...named(rows) }).axes[0]!.ticks;
    expect(ticks.length).toBeGreaterThan(5);
    for (let i = 1; i < ticks.length; i++) expect(Math.abs(ticks[i]!.px - ticks[i - 1]!.px)).toBeGreaterThanOrEqual(14);
  });

  it.each([{ tickCount: 30 }, { tickValues: [0, 0.01, 0.02, 0.5, 1] }])("keeps numeric ticks a line apart (%o)", (axis) => {
    const ticks = layout(700, 200, { position: "left", numeric: true, ...axis }).axes[0]!.ticks;
    for (let i = 1; i < ticks.length; i++) expect(Math.abs(ticks[i]!.px - ticks[i - 1]!.px)).toBeGreaterThanOrEqual(14);
  });
});

describe("labels along x", () => {
  const names = ["Start", "New customers", "Upsell", "Churn", "Price cut", "Renewals", "Engineering", "End"];

  it("keeps four characters before an ellipsis, else writes fewer names", () => {
    for (const width of [120, 200, 300]) {
      const ticks = layout(width, 300, { position: "bottom", ...named(names) }).axes[0]!.ticks;
      for (const line of ticks.flatMap((t) => t.label.split("\n"))) {
        if (line.endsWith("…")) expect(line.length).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it("never cuts a formatted number or time", () => {
    const ticks = layout(200, 300, {
      position: "bottom",
      extent: [0, 22],
      numeric: true,
      tickValues: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22],
      tickFormat: (v: number) => `${v}:00 Uhr`,
    }).axes[0]!.ticks;
    expect(ticks.length).toBeGreaterThan(1);
    expect(ticks.map((t) => t.label).join("")).not.toContain("…");
  });
});

describe("a gradient over one value", () => {
  it("writes it once", () => {
    expect(barEdges(8, 3, 3, String).map((e) => e.text)).toEqual(["3"]);
  });
});
