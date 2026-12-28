/* A waterfall on a phone: seven category names in 290 px. Every category keeps a label - two lines, then cut
   short with an ellipsis where that drops three letters or more - before any is left out. */

import { describe, expect, it } from "vitest";
import { CLASS_TICK, apart, computeLayout, rowNames, shortened } from "../src/layout";

const names = ["Start", "New customers", "Upselling", "Churn", "Price cut", "Renewals", "End"];

const measure = (text: string, className: string) => ({
  width: Math.max(...text.split("\n").map((l) => l.length)) * 7,
  height: className === CLASS_TICK ? 14 : 16,
});

describe("category names that do not fit", () => {
  it("every category keeps a label that stands apart from its neighbours", () => {
    const layout = computeLayout({
      width: 300,
      height: 300,
      padding: { top: 0, right: 0, bottom: 0, left: 0 },
      axes: [
        {
          key: "x:x",
          id: "x",
          orientation: "x",
          position: "bottom",
          grid: false,
          extent: [-0.4, 6.4],
          domainMode: "nice",
          tickValues: names.map((_, i) => i),
          tickFormat: (v: number) => names[v] ?? "",
        },
      ],
      measure,
      hysteresis: new Map(),
    });
    const ticks = layout.axes[0]!.ticks;
    expect(ticks).toHaveLength(names.length);
    expect(apart(ticks)).toBe(true);
    expect(ticks.map((t) => t.label)).toEqual(["Start", "New\ncust…", "Upse…", "Churn", "Price\ncut", "Rene…", "End"]);
  });

  it("shortened cuts each line and leaves a short one", () => {
    const w = (t: string) => t.length * 7;
    expect(shortened("Customers\nok", 30, w)).toBe("Cus…\nok");
  });
});

describe("many long row names that differ only late", () => {
  it("are cut without measuring every length of every name", () => {
    let calls = 0;
    const width = (text: string) => {
      calls++;
      return text.length * 7;
    };
    const rows = Array.from({ length: 100 }, (_, i) => `Assembly line in the northern hall, station number ${i + 1} (backup)`);
    const out = rowNames(rows, 180, width);
    expect(new Set(out).size).toBe(rows.length);
    expect(out.every((name) => name.length * 7 <= 180)).toBe(true);
    // Under a dozen per name and way of cutting: the measure cache holds them all.
    expect(calls).toBeLessThan(4000);
  });
});
