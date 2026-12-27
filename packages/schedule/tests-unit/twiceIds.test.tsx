// @vitest-environment jsdom
/* Two subtasks with one id are malformed data and are warned about; they must
   not set off React's own complaint about keys on top of that. */

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, within } from "@testing-library/react";
import { useSchedule } from "../src";
import { ScheduleTooltipContent } from "../src/ScheduleTooltip";
import type { Subtask } from "../src";

const at = (hour: number) => new Date(2026, 2, 17, hour).getTime();
const TWICE: Subtask[] = [
  { id: "same", task: "t", lane: "l", from: at(8), to: at(10) },
  { id: "same", task: "t", lane: "l", from: at(9), to: at(11) },
];

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width: 800, height: 200, right: 800, bottom: 200, toJSON: () => ({}),
  });
});
afterEach(() => vi.restoreAllMocks());

function Plan() {
  const { Schedule, Lane, Subtasks, DataTable } = useSchedule({ initialView: { domain: [at(6), at(14)] } });
  return (
    <Schedule aria-label="Plan" barLabel={(subtask) => subtask.id}>
      <Lane id="l" label="Press" />
      <Subtasks data={TWICE} tasks={[{ id: "t", color: "red" }]} />
      <DataTable />
    </Schedule>
  );
}

it("renders them without a key warning", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const { container } = render(<Plan />);
  expect(container.querySelectorAll("[data-bar-label]")).toHaveLength(2);
  fireEvent.click(within(container).getByRole("button", { name: /show data/i }));
  expect(error).not.toHaveBeenCalled();
});

it("names two dependencies, or two blocked times, with one id without a key warning", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  render(
    <ScheduleTooltipContent
      target={{
        kind: "subtask",
        subtask: TWICE[0]!,
        task: undefined,
        overlapping: [],
        violatedDependencies: [
          { dependency: "d", shortBy: 60_000, departure: at(8), arrival: at(9) },
          { dependency: "d", shortBy: 120_000, departure: at(9), arrival: at(10) },
        ],
        blocked: [
          { id: "b", lane: "l", from: at(8), to: at(9) },
          { id: "b", lane: "l", from: at(9), to: at(10) },
        ],
      }}
    />,
  );
  expect(error).not.toHaveBeenCalled();
});
