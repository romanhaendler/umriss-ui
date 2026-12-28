// @vitest-environment jsdom
/* The sheets for paper, built at `beforeprint` alone, as a browser that prints a copy of the page does: the plot is
   800 by 200 pixels and an hour 100 of them. */

import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { HOUR } from "@umriss-ui/charts";
import { useSchedule } from "../src";
import { SceneGestures } from "../src/sceneGestures";
import { ScheduleScene } from "../src/scene";
import type { Subtask } from "../src";

vi.stubGlobal("ResizeObserver", class { observe(): void {} unobserve(): void {} disconnect(): void {} });
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width: 800, height: 200, right: 800, bottom: 200, toJSON: () => ({}),
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SUBTASK: Subtask = { id: "a-1", task: "a", lane: "press", from: 2 * HOUR, to: 4 * HOUR };

function Plan({ work = [SUBTASK], loading = false, tooltip }: { work?: readonly Subtask[]; loading?: boolean; tooltip?: false }) {
  const { Schedule, Lane, Subtasks } = useSchedule({ initialView: { domain: [0, 8 * HOUR] } });
  return (
    <Schedule aria-label="Plan" loading={loading} {...(tooltip === false ? { tooltip } : {})}>
      <Lane id="press" label={<>Press <canvas data-own="" width={7} /></>} />
      <Subtasks data={work} tasks={[{ id: "a", color: "red" }]} />
    </Schedule>
  );
}

const print = () => act(() => void window.dispatchEvent(new Event("beforeprint")));
const sheets = (host: HTMLElement) => host.querySelector<HTMLElement>("[data-schedule-sheets]")!;

describe("on paper", () => {
  it("draws each row on its own canvas and leaves a canvas in a lane's label alone", () => {
    const { container } = render(<Plan />);
    print();
    for (const canvas of sheets(container).querySelectorAll<HTMLCanvasElement>("canvas[data-own]")) expect(canvas.width).toBe(7);
    expect(sheets(container).querySelector("[data-schedule-row] > canvas")!.getAttribute("width")).not.toBeNull();
  });

  it("places the bands' marks as shares of the width, as the rows are", () => {
    const { container } = render(<Plan />);
    print();
    const marks = [...sheets(container).querySelectorAll<HTMLElement>("[data-schedule-ticks] > span, [data-schedule-days] > span")];
    expect(marks.length).toBeGreaterThan(0);
    for (const mark of marks) expect(mark.style.left).toMatch(/%$/);
    expect(marks.map((mark) => mark.style.left)).toContain("25%");
  });

  it("says that a plan with lanes and no work holds nothing", () => {
    const { container } = render(<Plan work={[]} />);
    print();
    expect(sheets(container).querySelector("[data-schedule-empty]")).not.toBeNull();
  });

  it("stands the placeholders of a loading plan, and no empty line", () => {
    const { container } = render(<Plan work={[]} loading />);
    print();
    expect(sheets(container).querySelector("[data-schedule-waiting]")).not.toBeNull();
    expect(sheets(container).querySelector("[data-schedule-empty]")).toBeNull();
  });

  it("ends the print where the schedule goes away before afterprint", () => {
    const scene = new ScheduleScene();
    const bind = () => scene.bind(document.createElement("div"), document.createElement("div"), document.createElement("canvas"), document.createElement("canvas"));
    scene.registerLane({ id: "press", label: "Press" });
    bind();
    scene.resize(800, 200);
    expect(scene.beginPrint(600)).toBe(true);
    scene.unbind();
    bind();
    scene.resize(500, 200);
    expect(scene.getSnapshot().width).toBe(500);
  });
});

describe("a tap's hover without a tooltip", () => {
  it.each(["scroll", "pointerdown"])("goes with a %s elsewhere", (type) => {
    const tapped: SceneGestures[] = [];
    const untap = SceneGestures.prototype.untap;
    vi.spyOn(SceneGestures.prototype, "untap").mockImplementation(function (this: SceneGestures) {
      tapped.push(this);
      untap.call(this);
    });
    const { container } = render(<Plan tooltip={false} />);
    const plot = container.querySelector("[role='application']")!;
    const at = { pointerId: 1, pointerType: "touch", clientX: 300, clientY: 20, button: 0 };
    act(() => {
      fireEvent.pointerDown(plot, at);
      fireEvent.pointerUp(plot, at);
    });
    act(() => void (type === "scroll" ? window.dispatchEvent(new Event("scroll")) : fireEvent.pointerDown(document.body)));
    expect(tapped).not.toHaveLength(0);
    expect(tapped[0]!.hover.kind).toBe("nothing");
  });
});
