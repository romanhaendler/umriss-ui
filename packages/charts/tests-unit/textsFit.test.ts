/* What a chart's layout and texts keep: a number at each end of an axis, labels
   inside the chart, names that stay apart, numbers a reader reads. */

import { describe, expect, it } from "vitest";
import { barEdges } from "../src/colourBar";
import { formatTick, formatValue } from "../src/format";
import { CLASS_TICK, computeLayout, cutNames, rowNames, shortened, spread, type AxisInput } from "../src/layout";
import { niceDomain } from "../src/ticks";
import { timeStepFor, timeLabels, timeTicks } from "../src/time";
import { DEFAULT_CHARTS_WORDING as EN } from "../src/wording";
import { GERMAN_CHARTS_WORDING as DE } from "../src/wording/de";

const measure = (text: string, className: string) => ({
  width: Math.max(...text.split("\n").map((l) => l.length)) * 7,
  height: className === CLASS_TICK ? 14 : 16,
});

function layout(width: number, height: number, axis: Partial<AxisInput> & Pick<AxisInput, "orientation" | "extent">) {
  const { orientation } = axis;
  return computeLayout({
    width,
    height,
    padding: { top: 0, right: 0, bottom: 0, left: 0 },
    axes: [{ key: orientation, id: orientation, position: orientation === "x" ? "bottom" : "left", grid: false, domainMode: "nice", ...axis }],
    measure,
    hysteresis: new Map(),
  }).axes[0]!;
}

describe("an axis of numbers", () => {
  it("has a number at each end, whatever the data and the height", () => {
    let seed = 7;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 500; i++) {
      const min = (random() - 0.5) * 10 ** Math.floor(random() * 6);
      const max = min + random() * 10 ** Math.floor(random() * 6);
      const { ticks, domain } = layout(400, 60 + random() * 400, { orientation: "y", extent: [min, max] });
      expect(ticks.length, `${min}..${max}`).toBeGreaterThanOrEqual(2);
      expect([ticks[0]!.value, ticks.at(-1)!.value], `${min}..${max}`).toEqual([domain[0], domain[1]]);
    }
  });

  it("takes the next finer step where fewer than five numbers would stand 30 px apart", () => {
    // -3 to 43 at three numbers rounds to -50..50; a step of 20 has room.
    expect(layout(400, 170, { orientation: "y", extent: [-3, 43] }).domain).toEqual([-20, 60]);
    // Too low for that: the coarse step stays.
    expect(layout(400, 90, { orientation: "y", extent: [-3, 43] }).domain).toEqual([-50, 50]);
    // A count the caller asks for is kept.
    expect(layout(400, 170, { orientation: "y", extent: [-3, 43], tickCount: 2 }).domain).toEqual([-50, 50]);
    expect(layout(240, 200, { orientation: "x", extent: [0, 23] }).domain).toEqual([0, 25]);
  });

  it("gives a bar below zero the room a bar above it gets", () => {
    expect(niceDomain(-10, 0, 5, true)).toEqual([-12, 0]);
    expect(niceDomain(-10, 10, 5, true)).toEqual([-15, 15]);
  });
});

describe("limit labels along y", () => {
  it("stay inside the chart", () => {
    const at = spread([2, 3, 4, 95], 14, 7, 93);
    expect(Math.min(...at)).toBeGreaterThanOrEqual(7);
    expect(Math.max(...at)).toBeLessThanOrEqual(93);
    expect(at[1]! - at[0]!).toBeCloseTo(14);
  });

  it("keep the order of their values where they want one place", () => {
    expect(spread([50, 50, 50], 14, 0, 100, [600, 600.2, 599])).toEqual([50, 36, 64]);
  });
});

describe("names", () => {
  const w = (t: string) => Array.from(t).length * 7;

  it("are never cut through a sign", () => {
    const family = "👨‍👩‍👧‍👦";
    const width = (t: string) => [...new Intl.Segmenter().segment(t)].length * 14;
    expect(shortened(family.repeat(6), 60, width)).toBe(`${family.repeat(3)}…`);
    expect(shortened("🇨🇭🇨🇭🇨🇭🇨🇭", 45, width)).toBe("🇨🇭🇨🇭…");
    // Measured by code unit: half an apple would still have had room.
    expect(shortened("🍎🍎🍎🍎", 32, (t) => t.length * 7)).toBe("🍎…");
  });

  it("are cut only where four signs stay, three go and they stay apart", () => {
    expect(cutNames(["Marketing"], 40, w)).toEqual(["Mark…"]);
    expect(cutNames(["Design"], 40, w)).toBeNull(); // two would go
    expect(cutNames(["Marketing"], 30, w)).toBeNull(); // three would stay
    expect(cutNames(["LINE-0001", "LINE-0002"], 50, w)).toBeNull(); // one name twice
  });

  it("of rows are cut in their middle where their ends tell them apart", () => {
    const names = ["LINE-0001", "LINE-0002", "LINE-0003"];
    const out = rowNames(names, 50, w);
    expect(new Set(out).size).toBe(3);
    for (const name of out) expect(name).toMatch(/^L.*….*000\d$|^L.*…\d+$/);
    for (const name of out) expect(w(name)).toBeLessThanOrEqual(50);
  });

  const CC = ["Sales", "Marketing", "Engineering", "Design", "Customer service", "Finance", "People", "IT", "Facilities"];
  const names = (width: number, all: readonly string[]) =>
    layout(width, 300, {
      orientation: "x",
      extent: [-0.5, all.length - 0.5],
      tickValues: all.map((_, i) => i),
      tickFormat: (v: number) => all[v] ?? "",
    }).ticks.map((t) => t.label);

  it("along x are left out whole, never cut and left out", () => {
    for (let width = 160; width <= 640; width += 3) {
      const shown = names(width, CC);
      if (shown.length < CC.length) expect(shown.filter((l) => l.includes("…")), `${width}px`).toEqual([]);
      const cut = shown.flatMap((l) => l.split("\n")).filter((l) => l.endsWith("…"));
      for (const l of cut) expect(l.length, `${width}px ${l}`).toBeGreaterThanOrEqual(5);
      expect(new Set(shown).size, `${width}px`).toBe(shown.length);
    }
  });

  it("do not change their texts at every step of a resize", () => {
    let changes = 0;
    let last = "";
    for (let width = 300; width <= 620; width += 2) {
      const now = names(width, CC).join("|");
      if (now !== last) changes++;
      last = now;
    }
    expect(changes).toBeLessThanOrEqual(10);
  });
});

describe("a time axis below a second", () => {
  it("has ticks in milliseconds", () => {
    for (const span of [50, 100, 900, 1500]) {
      const step = timeStepFor(span, 5);
      const ticks = timeTicks(0, span, step, "UTC");
      expect(ticks.length, `${span}`).toBeGreaterThanOrEqual(2);
      expect(timeLabels(ticks, step, "en-GB", "UTC")[1]).toMatch(/^00:00:0\d\.\d{3}$/);
    }
    expect(layout(600, 200, { orientation: "x", extent: [0, 100], time: true, timeZone: "UTC" }).ticks.length).toBeGreaterThan(1);
    // An axis without data is [0, 1]: no tick.
    expect(layout(600, 200, { orientation: "x", extent: [0, 1], time: true, timeZone: "UTC" }).ticks).toEqual([]);
  });
});

describe("number texts", () => {
  it('write a power of ten in superscript, and zero as "0"', () => {
    expect(formatTick(0, 1e-9, "en-GB")).toBe("0");
    expect(formatTick(5e-9, 1e-9, "en-GB")).toBe("5·10⁻⁹");
    expect(formatValue(-1.19e-4, "de-DE")).toBe("−1,19·10⁻⁴");
  });

  it("stand under a colour bar at even parts of it, or at its ends", () => {
    const format = (v: number) => formatValue(v, "en-GB");
    expect(barEdges(7, 10, 30, format).map((e) => e.text)).toEqual(["10", "30"]);
    expect(barEdges(6, 0, 6, format).map((e) => e.at)).toEqual([0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1]);
  });

  it("count with group separators in the wording", () => {
    expect(EN.moreRows(1200, "1,200")).toBe("+1,200 more");
    expect(DE.seriesList(["a", "b"], "2")).toBe("2 Serien: a, b.");
    expect(DE.outlierList(["1"], 1000, { total: "1.001", more: "1.000" })).toBe("1.001: 1 und 1.000 weitere");
    expect(EN.tableCaption("0", "5")).toBe("Rows from 0 to 5.");
  });
});
