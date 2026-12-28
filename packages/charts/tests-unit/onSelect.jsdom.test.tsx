// @vitest-environment jsdom

/* charts-on-select: the chart reports the hit and keeps nothing. What a person
   observes: a click on a hit reports it once, the end of a drag does not, a
   double click reports once, Enter reports the Active point, new rows lose no
   input that comes before their frame, and the summary names the key only where
   `onSelect` is given. */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Tooltip, type TooltipHit, useChart } from "../src";
import { focusPlot, frame, plotOf, press, renderChart, sizePlot, tooltipOf } from "./renderChart";

const ROWS = [
  { t: 0, a: 10 },
  { t: 1, a: 20 },
  { t: 2, a: 15 },
];

let unmount: (() => void) | null = null;
beforeEach(() => sizePlot());
afterEach(() => {
  unmount?.();
  unmount = null;
  vi.restoreAllMocks();
});

function Course({
  rows = ROWS,
  onSelect,
  tooltip = true,
  zoomable = false,
}: {
  rows?: typeof ROWS;
  onSelect?: (hit: TooltipHit) => void;
  tooltip?: boolean;
  zoomable?: boolean;
}) {
  const { Chart, XAxis, YAxis, Line } = useChart(rows, { onSelect });
  return (
    <Chart aria-label="One course">
      <XAxis value="t" zoomable={zoomable} />
      <YAxis />
      <Line value="a" name="A" />
      {tooltip && <Tooltip />}
    </Chart>
  );
}

const rest = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
const summary = (host: HTMLElement) => document.getElementById(plotOf(host).getAttribute("aria-describedby") ?? "")?.textContent ?? "";

const pointer = (type: string, x: number, init: MouseEventInit = {}) => {
  const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: 150, buttons: type === "pointerup" ? 0 : 1, ...init });
  Object.defineProperty(e, "offsetX", { value: x });
  Object.defineProperty(e, "offsetY", { value: 150 });
  Object.defineProperty(e, "pointerId", { value: 1 });
  Object.defineProperty(e, "pointerType", { value: "mouse" });
  return e;
};

async function fire(host: HTMLElement, ...events: Event[]) {
  for (const e of events) await act(async () => void plotOf(host).dispatchEvent(e));
  await frame();
}

describe("onSelect", () => {
  it("reports the hit of a click once, and of the keyboard's Enter", async () => {
    const onSelect = vi.fn();
    const r = await renderChart(<Course onSelect={onSelect} />);
    unmount = r.unmount;
    await fire(r.host, pointer("pointermove", 200, { buttons: 0 }), pointer("click", 200, { detail: 1 }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    const hit = onSelect.mock.calls[0]?.[0] as TooltipHit;
    expect(hit.points[0]?.seriesName).toBe("A");
    expect(hit.points[0]?.datum).toBe(ROWS[hit.points[0]?.index ?? 0]);
    await fire(r.host, pointer("click", 200, { detail: 2 }));
    expect(onSelect).toHaveBeenCalledTimes(1);

    onSelect.mockClear();
    await focusPlot(r.host);
    await press(r.host, "ArrowRight");
    expect(await press(r.host, "Enter")).toBe(true);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("does not report the end of a drag", async () => {
    const onSelect = vi.fn();
    const r = await renderChart(<Course onSelect={onSelect} zoomable />);
    unmount = r.unmount;
    await fire(r.host, pointer("pointermove", 200, { buttons: 0 }), pointer("pointerdown", 200), pointer("pointermove", 260), pointer("pointerup", 260), pointer("click", 260, { detail: 1 }));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("names Enter in the summary only where onSelect is given", async () => {
    const withIt = await renderChart(<Course onSelect={() => undefined} />);
    await rest(150);
    expect(summary(withIt.host)).toContain("Enter chooses");
    withIt.unmount();
    const without = await renderChart(<Course />);
    unmount = without.unmount;
    await rest(150);
    expect(summary(without.host)).toContain("Left and right arrows");
    expect(summary(without.host)).not.toContain("Enter chooses");
  });

  it("warns in development without a Tooltip", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const r = await renderChart(<Course onSelect={() => undefined} tooltip={false} />);
    unmount = r.unmount;
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("`onSelect` needs a <Tooltip>"));
  });
});

/* Frames come only when the test says so: what is fired after new rows lies before their frame for certain. */
describe("input between new rows and their frame", () => {
  const NEW = ROWS.map((row) => ({ ...row, a: row.a + 1 }));
  let frames: Map<number, FrameRequestCallback>;
  beforeEach(() => {
    frames = new Map();
    let id = 0;
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => (frames.set(++id, cb), id));
    vi.stubGlobal("cancelAnimationFrame", (handle: number) => frames.delete(handle));
  });
  afterEach(() => vi.unstubAllGlobals());

  const paint = () =>
    act(async () => {
      const due = [...frames.values()];
      frames.clear();
      for (const cb of due) cb(0);
    });
  const send = (host: HTMLElement, ...events: Event[]) =>
    act(async () => {
      for (const e of events) plotOf(host).dispatchEvent(e);
    });

  /** A chart on screen; `turn` gives it other rows and lets no frame pass. */
  async function mounted(onSelect: (hit: TooltipHit) => void) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const turn = (rows: typeof ROWS) => act(async () => root.render(<Course rows={rows} onSelect={onSelect} />));
    unmount = () => {
      act(() => root.unmount());
      host.remove();
    };
    await turn(ROWS);
    await paint();
    await paint();
    return { host, turn };
  }
  const datum = (onSelect: ReturnType<typeof vi.fn>) => (onSelect.mock.calls[0]?.[0] as TooltipHit | undefined)?.points[0]?.datum;

  it("a press and its click report the new rows, and the tooltip stays", async () => {
    const onSelect = vi.fn();
    const { host, turn } = await mounted(onSelect);
    await send(host, pointer("pointermove", 200, { buttons: 0 }));
    expect(tooltipOf(host)).toContain("20");
    await turn(NEW);
    await send(host, pointer("pointerdown", 200));
    expect(tooltipOf(host)).toContain("21");
    await send(host, pointer("pointerup", 200), pointer("click", 200, { detail: 1 }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(datum(onSelect)).toBe(NEW[1]);
    await paint();
    expect(tooltipOf(host)).toContain("21");
  });

  it("rows that come while the button is down are the ones reported", async () => {
    const onSelect = vi.fn();
    const { host, turn } = await mounted(onSelect);
    await send(host, pointer("pointermove", 200, { buttons: 0 }), pointer("pointerdown", 200));
    await turn(NEW);
    await send(host, pointer("pointerup", 200), pointer("click", 200, { detail: 1 }));
    expect(datum(onSelect)).toBe(NEW[1]);
  });

  it("a click where the new rows leave nothing reports nothing", async () => {
    const onSelect = vi.fn();
    const { host, turn } = await mounted(onSelect);
    await send(host, pointer("pointermove", 200, { buttons: 0 }));
    await turn([]);
    await send(host, pointer("pointerdown", 200), pointer("pointerup", 200), pointer("click", 200, { detail: 1 }));
    expect(onSelect).not.toHaveBeenCalled();
    expect(host.querySelector(".uc-tooltip")?.textContent ?? "").not.toContain("20");
  });

  it("the keyboard walks and chooses on the new rows", async () => {
    const onSelect = vi.fn();
    const { host, turn } = await mounted(onSelect);
    const key = (name: string) => send(host, new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
    await key("Home");
    await turn(NEW);
    await key("ArrowRight");
    await key("Enter");
    expect(datum(onSelect)).toBe(NEW[1]);
    onSelect.mockClear();
    await turn(ROWS);
    await key("Enter");
    expect(datum(onSelect)).toBe(ROWS[1]);
  });

  it("the focus that comes in stands on the new rows", async () => {
    const { host, turn } = await mounted(() => undefined);
    await turn(NEW);
    await act(async () => plotOf(host).focus());
    expect(tooltipOf(host)).toContain("16");
  });
});
