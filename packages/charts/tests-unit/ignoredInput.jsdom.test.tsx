// @vitest-environment jsdom

/* What a series is given and does not read is said once in development: a baseline in a stack, text as a value. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useChart } from "../src";
import { renderChart, sizePlot } from "./renderChart";

interface Row {
  x: number;
  low: number;
  lane: string | number | null;
}
const rows = (...lanes: Row["lane"][]): Row[] => lanes.map((lane, x) => ({ x, low: 1, lane }));

let unmount: (() => void) | null = null;
beforeEach(() => sizePlot());
afterEach(() => {
  unmount?.();
  unmount = null;
  vi.restoreAllMocks();
});

/** The warnings of one chart that hold `part`, after a mount and a second render. */
async function said(element: React.ReactElement, part: string): Promise<string[]> {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const mounted = await renderChart(element);
  unmount = mounted.unmount;
  await mounted.rerender(element);
  return warn.mock.calls.map((c) => String(c[0])).filter((text) => text.includes(part));
}

function Stacked({ kind }: { kind: "Bar" | "Area" }) {
  const c = useChart(rows(3, 4));
  const Series = c[kind];
  return (
    <c.Chart aria-label="Stacked" height={200}>
      <c.XAxis value="x" />
      <c.YAxis />
      <Series value="x" baseline="low" stack="s" name={`Stacked ${kind}`} />
    </c.Chart>
  );
}

function Events({ name, data, accessor }: { name: string; data: Row[]; accessor?: boolean }) {
  const { Chart, XAxis, YAxis, Scatter } = useChart(data);
  return (
    <Chart aria-label="Events" height={200}>
      <XAxis value="x" />
      <YAxis />
      <Scatter value={accessor === true ? (d) => d.lane as number : ("lane" as "x")} name={name} />
    </Chart>
  );
}

describe("baseline in a stack", () => {
  it.each(["Bar", "Area"] as const)("warns once for a %s", async (kind) => {
    expect(await said(<Stacked kind={kind} />, "baseline is not read")).toEqual([
      `@umriss-ui/charts: ${kind} "Stacked ${kind}" gives baseline and stack. In a stack the stack below is the lower edge; baseline is not read.`,
    ]);
  });
});

describe("text as a value", () => {
  const WHY = "A series' value is a number; every row is a gap. Categories stand on the x axis (ADR-0052).";

  it("warns once and names the field", async () => {
    expect(await said(<Events name="Field" data={rows("Lane A", null)} />, "reads text")).toEqual([
      `@umriss-ui/charts: Series "Field" reads text from "lane". ${WHY}`,
    ]);
  });

  it("names no field for a function", async () => {
    expect(await said(<Events name="Function" data={rows("Lane A")} accessor />, "reads text")).toEqual([
      `@umriss-ui/charts: Series "Function" reads text. ${WHY}`,
    ]);
  });

  it("is silent where every value is null", async () => {
    expect(await said(<Events name="Null" data={rows(null, null)} />, "reads text")).toEqual([]);
  });

  it("is silent where one row gives a number", async () => {
    expect(await said(<Events name="Mixed" data={rows("Lane A", "Lane B", 2)} />, "reads text")).toEqual([]);
  });
});
