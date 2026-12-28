// @vitest-environment jsdom

/* New rows lie in the chart before the frame that lays them out and draws them.
   What a person observes: an input that falls between the two meets the new
   rows - a click, a key, a focus, a drag, a wheel, the end of a range -, and is
   neither lost nor answered with the rows before. Frames come only when a test
   says so: what is fired after new rows lies before their frame for certain. */

import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Tooltip, type TooltipHit, useChart, type ChartView } from "../src";
import { plotOf, sizePlot, tooltipOf } from "./renderChart";

let frames: Map<number, FrameRequestCallback>;
let unmount: (() => void) | null = null;
beforeEach(() => {
  sizePlot();
  frames = new Map();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => (frames.set(++id, cb), id));
  vi.stubGlobal("cancelAnimationFrame", (handle: number) => frames.delete(handle));
});
afterEach(() => {
  unmount?.();
  unmount = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const paint = () =>
  act(async () => {
    const due = [...frames.values()];
    frames.clear();
    for (const cb of due) cb(0);
  });

/** A chart on screen; `turn` gives it other rows and lets no frame pass. */
async function mount<Row>(chart: (rows: Row[]) => ReactNode, rows: Row[]) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const turn = (next: Row[]) => act(async () => root.render(chart(next)));
  unmount = () => {
    act(() => root.unmount());
    host.remove();
  };
  await turn(rows);
  await paint();
  await paint();
  const send = async (...events: Event[]) => {
    for (const e of events) await act(async () => void plotOf(host).dispatchEvent(e));
  };
  return { host, turn, send };
}

const at = <E extends Event>(event: E, x: number, y: number): E => {
  for (const [name, value] of Object.entries({ offsetX: x, offsetY: y, pointerId: 1, pointerType: "mouse" })) {
    Object.defineProperty(event, name, { value });
  }
  return event;
};
const pointer = (type: string, x: number, y = 150, init: MouseEventInit = {}) =>
  at(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, buttons: type === "pointerup" ? 0 : 1, ...init }), x, y);
const hover = (x: number, y = 150) => pointer("pointermove", x, y, { buttons: 0 });
const click = (x: number, y = 150) => [pointer("pointerup", x, y), pointer("click", x, y, { detail: 1 })];
const key = (name: string) => new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true });

interface Reading {
  t: number;
  a: number;
}
interface Handlers {
  onSelect?: (hit: TooltipHit) => void;
  onViewChange?: (view: ChartView) => void;
}
function Course({ rows, zoomable = false, ...handlers }: { rows: Reading[]; zoomable?: boolean } & Handlers) {
  const { Chart, XAxis, YAxis, Line } = useChart(rows, handlers);
  return (
    <Chart aria-label="One course">
      <XAxis value="t" zoomable={zoomable} />
      <YAxis />
      <Line value="a" name="A" />
      <Tooltip />
    </Chart>
  );
}
const ROWS: Reading[] = [
  { t: 0, a: 10 },
  { t: 1, a: 20 },
  { t: 2, a: 15 },
];
const NEW = ROWS.map((row) => ({ ...row, a: row.a + 1 }));
/** Long enough to zoom into. */
const course = (from: number): Reading[] => Array.from({ length: 101 }, (_, i) => ({ t: from + i, a: i }));
const datum = (onSelect: ReturnType<typeof vi.fn>) => (onSelect.mock.calls[0]?.[0] as TooltipHit | undefined)?.points[0]?.datum;

describe("a click between new rows and their frame", () => {
  it("reports the new rows, and the tooltip under the pointer stays", async () => {
    const onSelect = vi.fn();
    const { host, turn, send } = await mount((rows) => <Course rows={rows} onSelect={onSelect} />, ROWS);
    await send(hover(200));
    expect(tooltipOf(host)).toContain("20");
    await turn(NEW);
    await send(pointer("pointerdown", 200));
    expect(tooltipOf(host)).toContain("21");
    await send(...click(200));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(datum(onSelect)).toBe(NEW[1]);
    await paint();
    expect(tooltipOf(host)).toContain("21");
  });

  it("reports the rows that came while the button was down", async () => {
    const onSelect = vi.fn();
    const { turn, send } = await mount((rows) => <Course rows={rows} onSelect={onSelect} />, ROWS);
    await send(hover(200), pointer("pointerdown", 200));
    await turn(NEW);
    await send(...click(200));
    expect(datum(onSelect)).toBe(NEW[1]);
  });

  it("reports nothing where the new rows leave nothing", async () => {
    const onSelect = vi.fn();
    const { host, turn, send } = await mount((rows) => <Course rows={rows} onSelect={onSelect} />, ROWS);
    await send(hover(200));
    await turn([]);
    await send(pointer("pointerdown", 200), ...click(200));
    expect(onSelect).not.toHaveBeenCalled();
    expect(tooltipOf(host)).not.toContain("20");
  });

  it("is not lost to a pixel of movement on a chart that zooms", async () => {
    interface CellRow {
      t: number;
      m: string;
      v: number;
    }
    const heat = (lanes: number): CellRow[] =>
      Array.from({ length: lanes }, (_, m) => [0, 1, 2, 3, 4].map((t) => ({ t, m: `M${m}`, v: t + m }))).flat();
    function Heat({ rows, onSelect }: { rows: CellRow[] } & Handlers) {
      const { Chart, XAxis, YAxis, Matrix } = useChart(rows, { onSelect });
      return (
        <Chart aria-label="Heat">
          <XAxis value="t" zoomable />
          <YAxis />
          <Matrix row="m" level="v" name="Load" />
          <Tooltip />
        </Chart>
      );
    }
    const onSelect = vi.fn();
    const { turn, send } = await mount((rows) => <Heat rows={rows} onSelect={onSelect} />, heat(10));
    await send(hover(200, 60), pointer("pointerdown", 200, 60));
    await turn(heat(2));
    await send(pointer("pointermove", 201, 60), ...click(201, 60));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});

describe("the keyboard between new rows and their frame", () => {
  it("walks and chooses on the new rows", async () => {
    const onSelect = vi.fn();
    const { turn, send } = await mount((rows) => <Course rows={rows} onSelect={onSelect} />, ROWS);
    await send(key("Home"));
    await turn(NEW);
    await send(key("ArrowRight"), key("Enter"));
    expect(datum(onSelect)).toBe(NEW[1]);
    onSelect.mockClear();
    await turn(ROWS);
    await send(key("Enter"));
    expect(datum(onSelect)).toBe(ROWS[1]);
  });

  it("comes in on the new rows", async () => {
    const { host, turn } = await mount((rows) => <Course rows={rows} />, ROWS);
    await turn(NEW);
    await act(async () => plotOf(host).focus());
    expect(tooltipOf(host)).toContain("16");
  });

  it("reports several zoom keys of one frame once", async () => {
    const onViewChange = vi.fn();
    const { send } = await mount((rows) => <Course rows={rows} zoomable onViewChange={onViewChange} />, course(0));
    await send(key("+"), key("+"), key("+"));
    await paint();
    expect(onViewChange).toHaveBeenCalledTimes(1);
  });
});

describe("a gesture between new rows and their frame", () => {
  it("a pixel of movement does not hold a live chart at the span before", async () => {
    const onViewChange = vi.fn();
    const { turn, send } = await mount((rows) => <Course rows={rows} zoomable onViewChange={onViewChange} />, course(0));
    await send(hover(200), pointer("pointerdown", 200));
    await turn(course(10));
    await send(pointer("pointermove", 201), pointer("pointerup", 201));
    await paint();
    expect(onViewChange).not.toHaveBeenCalled();
  });

  it("the wheel zooms into the new rows", async () => {
    const onViewChange = vi.fn();
    const { turn, send } = await mount((rows) => <Course rows={rows} zoomable onViewChange={onViewChange} />, course(0));
    await turn(course(1000));
    await send(at(new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -100, ctrlKey: true }), 200, 100));
    await paint();
    expect((onViewChange.mock.lastCall?.[0] as ChartView).domains?.["x"]?.[0]).toBeGreaterThan(999);
  });

  it("a range that ends there names the new categories", async () => {
    interface Named {
      t: string;
      a: number;
    }
    const named = (names: string): Named[] => [...names].map((t, a) => ({ t, a }));
    const onRange = vi.fn();
    function Bars({ rows }: { rows: Named[] }) {
      const { Chart, XAxis, YAxis, Bar } = useChart(rows, { onRange });
      return (
        <Chart aria-label="Bars">
          <XAxis value="t" />
          <YAxis />
          <Bar value="a" name="A" />
          <Tooltip />
        </Chart>
      );
    }
    const { turn, send } = await mount((rows) => <Bars rows={rows} />, named("ABCDE"));
    await send(pointer("pointerdown", 150), pointer("pointermove", 200), pointer("pointermove", 250));
    await turn(named("VWXYZ"));
    await send(pointer("pointerup", 250));
    expect(onRange.mock.calls[0]?.[0].from).toMatch(/[V-Z]/);
  });
});
