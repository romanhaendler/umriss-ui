// @vitest-environment jsdom
/* Work dragged in from outside, over a lane that refuses it. The plot is 800 by
   200 pixels; the lanes are 44 pixels high. */

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, createEvent, fireEvent, render } from "@testing-library/react";
import { useSchedule } from "../src";
import type { PlacingItem } from "../src";

const at = (hour: number) => new Date(2026, 2, 17, hour).getTime();
const VAN: PlacingItem = { item: "van", task: "o1", duration: 3_600_000 };

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width: 800, height: 200, right: 800, bottom: 200, toJSON: () => ({}),
  });
});
afterEach(() => vi.restoreAllMocks());

function Plan({ placing }: { placing: PlacingItem | null }) {
  const { Schedule, Lane } = useSchedule({ initialView: { domain: [at(6), at(14)] } });
  return (
    <Schedule aria-label="Plan" intents={["place"]} placing={placing} canMoveTo={(_, lane) => lane !== "closed"}>
      <Lane id="closed" />
      <Lane id="open" />
    </Schedule>
  );
}

it.each(["leaves the plot", "ends"])("the cursor says no only until the drag %s", (how) => {
  const { container, rerender } = render(<Plan placing={VAN} />);
  const plot = container.querySelector<HTMLElement>("[role='application']")!;
  const over = createEvent.dragOver(plot);
  Object.defineProperties(over, { clientX: { value: 300 }, clientY: { value: 20 }, dataTransfer: { value: {} } });
  fireEvent(plot, over);
  expect(plot.style.cursor).toBe("not-allowed");
  if (how === "ends") rerender(<Plan placing={null} />);
  else fireEvent.dragLeave(plot);
  expect(plot.style.cursor).toBe("default");
});

function drag(plot: HTMLElement, type: "dragOver" | "drop", y: number) {
  const event = createEvent[type](plot);
  Object.defineProperties(event, { clientX: { value: 300 }, clientY: { value: y }, dataTransfer: { value: {} } });
  fireEvent(plot, event);
  return event;
}

function Folded() {
  const { Schedule, LaneGroup, Lane } = useSchedule({ initialView: { domain: [at(6), at(14)], folded: ["hall"] } });
  return (
    <Schedule aria-label="Plan" intents={["place"]} placing={VAN}>
      <LaneGroup id="hall">
        <Lane id="a" />
        <Lane id="b" />
      </LaneGroup>
      <Lane id="open" />
    </Schedule>
  );
}

it("crossing a folded group during a drag does not open it at once; resting on it does", () => {
  vi.useFakeTimers();
  const { container } = render(<Folded />);
  const plot = container.querySelector<HTMLElement>("[role='application']")!;
  const opened = () => container.querySelector("[data-lane='a']") !== null;
  /* Over the folded group's row and on to the lane below it, well within the rest. */
  drag(plot, "dragOver", 20);
  act(() => vi.advanceTimersByTime(100));
  expect(opened()).toBe(false);
  drag(plot, "dragOver", 60);
  act(() => vi.advanceTimersByTime(2000));
  expect(opened()).toBe(false);
  drag(plot, "dragOver", 20);
  act(() => vi.advanceTimersByTime(2000));
  expect(opened()).toBe(true);
  vi.useRealTimers();
});

it("a drop from outside keeps the browser from opening what was dropped", () => {
  const { container } = render(<Plan placing={VAN} />);
  const plot = container.querySelector<HTMLElement>("[role='application']")!;
  drag(plot, "dragOver", 60);
  expect(drag(plot, "drop", 60).defaultPrevented).toBe(true);
});
