// @vitest-environment jsdom
/* A dependency joining subtasks of two tasks: the keys and the pointer name
   both, and it shows as selected when either task is. jsdom lays out nothing,
   so every element is given the plot's size: 800 by 200 pixels, eight hours
   across - an hour is 100 pixels. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { useSchedule } from "../src";
import { SceneData } from "../src/sceneData";
import type { Dependency, Subtask } from "../src";

const at = (hour: number) => new Date(2026, 2, 17, hour).getTime();
const WORK: Subtask[] = [
  { id: "c", task: "o1", lane: "press", from: at(8), to: at(10), name: "Cutting" },
  { id: "p", task: "o2", lane: "paint", from: at(11), to: at(12), name: "Painting" },
];
const ACROSS: Dependency = { id: "t", predecessor: "c", successor: "p", lag: 0 };

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width: 800, height: 200, right: 800, bottom: 200, toJSON: () => ({}),
  });
});
afterEach(() => vi.restoreAllMocks());

function Plan() {
  const { Schedule, Lane, Subtasks, Dependencies } = useSchedule({ initialView: { domain: [at(6), at(14)] } });
  return (
    <Schedule aria-label="Plan">
      <Lane id="press" label="Press" />
      <Lane id="paint" label="Paint shop" />
      <Dependencies data={[ACROSS]} />
      <Subtasks data={WORK} tasks={[{ id: "o1", color: "red", name: "Order 1" }, { id: "o2", color: "blue", name: "Order 2" }]} />
    </Schedule>
  );
}

describe("a dependency across tasks", () => {
  it("names both tasks in the tooltip and the readout", async () => {
    const { container } = render(<Plan />);
    const plot = container.querySelector<HTMLElement>("[role='application']")!;
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    fireEvent.keyDown(plot, { key: "]" });
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));
    expect(container.querySelector("[aria-live='polite']")!.textContent).toBe("Order 1 → Order 2, Dependency, Cutting → Painting");
    expect(container.querySelector("[role='tooltip']")!.textContent).toBe("Order 1 → Order 2Cutting → PaintingDependency");
  });

  it("is selected with either of its two tasks", () => {
    const data = new SceneData(() => {});
    data.registerLayer({ kind: "subtasks", data: WORK, tasks: [] });
    data.rebuild();
    expect(data.joins(ACROSS, "o1")).toBe(true);
    expect(data.joins(ACROSS, "o2")).toBe(true);
    expect(data.joins(ACROSS, "o3")).toBe(false);
    expect(data.joins(ACROSS, null)).toBe(false);
  });
});
