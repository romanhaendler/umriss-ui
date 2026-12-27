// @vitest-environment jsdom

/* Zoom and pan through the chart's view (ADR-0047): only
   where the x axis is `zoomable`, by gesture and by key,
   within the zoom limits, reported whole through `onViewChange`, and two
   charts kept in step through `onViewChange` and `setView`. */

import { act, useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Tooltip, useChart, type ChartParts, type ChartView, type ZoomLimits } from "../src";
import { focusPlot, frame, plotOf, press as pressOn, renderChart, sizePlot, tooltipOf } from "./renderChart";

interface Row {
  t: number;
  a: number;
}

const data: Row[] = Array.from({ length: 11 }, (_, t) => ({ t: t * 10, a: t }));

let unmount: (() => void) | null = null;
beforeEach(() => sizePlot());
afterEach(() => {
  unmount?.();
  unmount = null;
  vi.restoreAllMocks();
});

interface ZoomableProps {
  zoomable?: boolean;
  zoomLimits?: ZoomLimits;
  initialView?: ChartView;
  onViewChange?: (view: ChartView) => void;
  seen?: (parts: ChartParts<Row> & { view: ChartView }) => void;
}

function Zoomable({ zoomable = true, zoomLimits, initialView, onViewChange, seen }: ZoomableProps) {
  const parts = useChart(data, { initialView, onViewChange });
  seen?.(parts);
  const { Chart, XAxis, YAxis, Line } = parts;
  return (
    <Chart aria-label="Zoomable">
      <XAxis value="t" domain={[0, 100]} zoomable={zoomable} zoomLimits={zoomLimits} />
      <YAxis />
      <Line value="a" name="A" />
      <Tooltip />
    </Chart>
  );
}

async function chart(props: ZoomableProps = {}): Promise<HTMLElement> {
  const r = await renderChart(<Zoomable {...props} />);
  unmount = r.unmount;
  await focusPlot(r.host);
  return r.host;
}

const press = (host: HTMLElement, key: string, shiftKey = false) => pressOn(host, key, { shiftKey });

/** The span of the lone x axis in the last view reported. */
const lastSpan = (views: ChartView[]) => views.at(-1)?.domains?.x;

async function wheel(host: HTMLElement, init: WheelEventInit): Promise<boolean> {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init });
  await act(async () => {
    plotOf(host).dispatchEvent(event);
  });
  await frame();
  return event.defaultPrevented;
}

describe("Zoom by key", () => {
  it("zooms in and out around the Active point", async () => {
    const views: ChartView[] = [];
    const host = await chart({ onViewChange: (v) => views.push(v), zoomLimits: { min: 1, max: 1000 } });
    // The walk starts at the newest value, 100: the zoom keeps it in place.
    await press(host, "+");
    const [from, to] = lastSpan(views) ?? [0, 0];
    expect(to).toBeCloseTo(100);
    expect(to - from).toBeCloseTo(80);
    // Back at the axis' own domain, the span leaves the view.
    await press(host, "-");
    expect(views.at(-1)).toEqual({});
    await press(host, "-");
    const [from2, to2] = lastSpan(views) ?? [0, 0];
    expect(to2 - from2).toBeCloseTo(125);
  });

  it("pans by a tenth with Shift and the arrows", async () => {
    const views: ChartView[] = [];
    const host = await chart({ onViewChange: (v) => views.push(v) });
    await press(host, "+");
    await press(host, "ArrowLeft", true);
    // [20, 100] zoomed in, then a tenth of that span earlier.
    expect(lastSpan(views)?.[0]).toBeCloseTo(12);
    expect(lastSpan(views)?.[1]).toBeCloseTo(92);
  });

  it("stops panning at either end of the axis", async () => {
    const views: ChartView[] = [];
    const host = await chart({ onViewChange: (v) => views.push(v) });
    // At its own domain there is nowhere to go.
    await press(host, "ArrowLeft", true);
    await press(host, "ArrowRight", true);
    expect(views).toEqual([]);
    await press(host, "+");
    for (let i = 0; i < 5; i++) await press(host, "ArrowLeft", true);
    expect(lastSpan(views)).toEqual([0, 80]);
    for (let i = 0; i < 5; i++) await press(host, "ArrowRight", true);
    expect(lastSpan(views)).toEqual([20, 100]);
  });

  it("leaves a span set beyond the axis where it is, and pans it back but no further out", async () => {
    let parts: (ChartParts<Row> & { view: ChartView }) | null = null;
    const host = await chart({ seen: (p) => (parts = p) });
    await act(async () => parts?.setView({ domains: { x: [90, 130] } }));
    await frame();
    await press(host, "ArrowRight", true);
    expect(parts!.domains).toEqual({ x: [90, 130] });
    await press(host, "ArrowLeft", true);
    expect(parts!.domains).toEqual({ x: [86, 126] });
  });

  it("goes back to the axis' own domain with 0", async () => {
    const views: ChartView[] = [];
    const host = await chart({ onViewChange: (v) => views.push(v) });
    await press(host, "+");
    await press(host, "ArrowLeft", true);
    expect(lastSpan(views)).toBeDefined();
    await press(host, "0");
    expect(views.at(-1)).toEqual({});
  });

  it("leaves the keys alone where the axis is not zoomable", async () => {
    const onViewChange = vi.fn();
    const host = await chart({ zoomable: false, onViewChange });
    expect(await press(host, "+")).toBe(false);
    expect(await press(host, "ArrowLeft", true)).toBe(false);
    expect(onViewChange).not.toHaveBeenCalled();
  });
});

describe("Zoom by gesture", () => {
  it("zooms with Ctrl and the wheel where the axis is zoomable", async () => {
    const views: ChartView[] = [];
    const host = await chart({ onViewChange: (v) => views.push(v) });
    expect(await wheel(host, { ctrlKey: true, deltaY: -10 })).toBe(true);
    const [from, to] = lastSpan(views) ?? [0, 100];
    expect(to - from).toBeLessThan(100);
  });

  it("keeps a horizontal or Shift wheel it pans with, and leaves a vertical one to the page", async () => {
    const host = await chart({});
    expect(await wheel(host, { deltaX: 40 })).toBe(true);
    expect(await wheel(host, { shiftKey: true, deltaY: 40 })).toBe(true);
    expect(await wheel(host, { deltaY: 40 })).toBe(false);
  });

  it("leaves the wheel to the page where it is not", async () => {
    const onViewChange = vi.fn();
    const host = await chart({ zoomable: false, onViewChange });
    expect(await wheel(host, { ctrlKey: true, deltaY: -10 })).toBe(false);
    expect(await wheel(host, { shiftKey: true, deltaY: 10 })).toBe(false);
    expect(onViewChange).not.toHaveBeenCalled();
  });
});

describe("Zoom limits", () => {
  it("stops at the narrowest span named", async () => {
    const views: ChartView[] = [];
    const host = await chart({ onViewChange: (v) => views.push(v), zoomLimits: { min: 50, max: 100 } });
    for (let i = 0; i < 6; i++) await press(host, "+");
    const [from, to] = lastSpan(views) ?? [0, 0];
    expect(to - from).toBeCloseTo(50);
  });

  it("shows the whole again when zoomed out, wherever the span was panned to", async () => {
    const views: ChartView[] = [];
    const host = await chart({ onViewChange: (v) => views.push(v) });
    await press(host, "+");
    for (let i = 0; i < 4; i++) await press(host, "ArrowLeft", true);
    for (let i = 0; i < 12; i++) await press(host, "-");
    expect(views.at(-1)).toEqual({});
  });

  it("stops at three data steps and the data's extent without limits", async () => {
    const views: ChartView[] = [];
    const host = await chart({ onViewChange: (v) => views.push(v) });
    for (let i = 0; i < 12; i++) await press(host, "+");
    const [from, to] = lastSpan(views) ?? [0, 0];
    expect(to - from).toBeCloseTo(30);
    // The data's extent is the axis' own domain here: the default, no span.
    for (let i = 0; i < 12; i++) await press(host, "-");
    expect(views.at(-1)).toEqual({});
  });
});

describe("The view on the hook", () => {
  it("puts a span in view with setDomain, and the whole back with null", async () => {
    let parts: (ChartParts<Row> & { view: ChartView }) | null = null;
    const views: ChartView[] = [];
    await chart({ onViewChange: (v) => views.push(v), seen: (p) => (parts = p) });
    await act(async () => parts?.setDomain("x", [20, 60]));
    await frame();
    expect(parts!.domains).toEqual({ x: [20, 60] });
    expect(views).toEqual([{ domains: { x: [20, 60] } }]);
    await act(async () => parts?.setDomain("x", null));
    await frame();
    expect(parts!.domains).toEqual({});
    expect(views.at(-1)).toEqual({});
  });

  it("starts from initialView without reporting it", async () => {
    const onViewChange = vi.fn();
    const host = await chart({ initialView: { domains: { x: [40, 60] } }, onViewChange });
    await press(host, "End");
    expect(tooltipOf(host)).toContain("60");
    expect(onViewChange).not.toHaveBeenCalled();
  });

  it("lets the span of an axis that does not zoom here fall out", async () => {
    let parts: (ChartParts<Row> & { view: ChartView }) | null = null;
    await chart({ initialView: { domains: { x: [40, 60], gone: [1, 2] } }, seen: (p) => (parts = p) });
    expect(parts!.view).toEqual({ domains: { x: [40, 60] } });
  });

  it("takes the start without what falls out of it as where it starts, and reports nothing until the reader acts", async () => {
    const views: ChartView[] = [];
    const host = await chart({
      initialView: { domains: { x: [40, 60], gone: [1, 2] }, hidden: ["nobody"] },
      onViewChange: (v) => views.push(v),
    });
    expect(views).toEqual([]);
    await press(host, "ArrowLeft", true);
    expect(views).toHaveLength(1);
    expect(views[0]?.domains?.x?.[0]).toBeCloseTo(38);
    expect(Object.keys(views[0]?.domains ?? {})).toEqual(["x"]);
    expect(views[0]?.hidden).toBeUndefined();
  });
});

describe("Two charts in step", () => {
  function Pair({ log }: { log: { a: ChartView[]; b: ChartView[] } }) {
    const parts = useRef<{ a?: ChartParts<Row>; b?: ChartParts<Row> }>({});
    return (
      <>
        <Zoomable seen={(p) => (parts.current.a = p)} onViewChange={(v) => (log.a.push(v), parts.current.b?.setView(v))} />
        <Zoomable seen={(p) => (parts.current.b = p)} onViewChange={(v) => (log.b.push(v), parts.current.a?.setView(v))} />
      </>
    );
  }

  it("zoom together through setView, and the other reports nothing", async () => {
    const log = { a: [] as ChartView[], b: [] as ChartView[] };
    const r = await renderChart(<Pair log={log} />);
    unmount = r.unmount;
    const [a, b] = [...r.host.querySelectorAll<HTMLElement>(".uc-root")];
    await act(async () => plotOf(a!).focus());
    await frame();
    await pressOn(a!, "+");
    await pressOn(a!, "ArrowLeft", { shiftKey: true });
    await pressOn(a!, "ArrowLeft", { shiftKey: true });
    await frame();
    expect(log.a.map((v) => v.domains?.x?.[0])).toEqual([20, 12, 4]);
    // B stands where A stands, and A is not answered.
    expect(log.b).toEqual([]);
    await act(async () => plotOf(b!).focus());
    await pressOn(b!, "End");
    expect(tooltipOf(b!)).toContain("80");
  });

  it("keeps the Active point across setView", async () => {
    let parts: ChartParts<Row> | null = null;
    const r = await renderChart(<Zoomable seen={(p) => (parts = p)} />);
    unmount = r.unmount;
    await focusPlot(r.host);
    await press(r.host, "ArrowLeft");
    await press(r.host, "ArrowLeft");
    expect(tooltipOf(r.host)).toContain("8");
    await act(async () => parts?.setView({ domains: { x: [50, 90] } }));
    expect(tooltipOf(r.host)).toContain("8");
    await press(r.host, "ArrowLeft");
    expect(tooltipOf(r.host)).toContain("7");
  });
});

describe("Zoom keys without a tooltip (ADR-0030)", () => {
  it("is one tab stop that zooms, says the span and helps with the zoom keys only", async () => {
    const views: ChartView[] = [];
    function Bare() {
      const { Chart, XAxis, YAxis, Line } = useChart(data, { onViewChange: (v) => views.push(v) });
      return (
        <Chart aria-label="Bare">
          <XAxis value="t" domain={[0, 100]} zoomable tickFormat={(v) => `t${v}`} />
          <YAxis />
          <Line value="a" name="A" />
        </Chart>
      );
    }
    const r = await renderChart(<Bare />);
    unmount = r.unmount;
    const plot = plotOf(r.host);
    expect(plot.getAttribute("role")).toBe("application");
    expect(plot.getAttribute("aria-roledescription")).toBe("chart");
    expect(plot.tabIndex).toBe(0);
    await focusPlot(r.host);
    // No walk: an arrow is not taken.
    expect(await press(r.host, "ArrowLeft")).toBe(false);
    expect(await press(r.host, "+")).toBe(true);
    expect(lastSpan(views)).toBeDefined();
    expect(r.host.querySelector("[aria-live='polite']")?.textContent).toBe("From t10 to t90.");
    await act(async () => new Promise<void>((done) => setTimeout(done, 400)));
    const help = document.getElementById(plot.getAttribute("aria-describedby") ?? "")?.textContent ?? "";
    expect(help).toContain("Plus and minus zoom");
    expect(help).not.toContain("Left and right arrows");
  });
});
