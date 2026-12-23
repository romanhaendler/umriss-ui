// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { AlarmList, alarmModel } from "../src";

const view = alarmModel({ alarms: [], types: [], asOf: 0 });
const warnings = () => vi.mocked(console.warn).mock.calls.filter(([m]) => String(m).includes("selection"));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("says once that shelving cannot be offered without a selection", () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const { rerender } = render(<AlarmList view={view} onAcknowledge={() => {}} />);
  // The key A acknowledges without a selection, so that handler alone is complete.
  expect(warnings()).toHaveLength(0);
  rerender(<AlarmList view={view} onSnooze={() => {}} snoozeDurations={[60_000]} />);
  rerender(<AlarmList view={view} onSnooze={() => {}} snoozeDurations={[60_000]} />);
  expect(warnings()).toHaveLength(1);
});
