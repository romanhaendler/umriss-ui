// @vitest-environment jsdom
/* Acknowledge stops a held Enter and nothing else, and takes the focus back
   only from the press the reader is still at. */

import { expect, it } from "vitest";
import { useEffect, useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useTableSelection } from "@umriss-ui/table";
import { DEFAULT_WORDING as W } from "@umriss-ui/core";
import { AlarmBanner, AlarmList, alarmModel } from "../src";
import { acknowledge } from "../src/alarmModel";
import type { Alarm, AlarmType } from "../src/alarmModel";

const NOW = Date.UTC(2026, 2, 17, 10);
const TYPES: AlarmType[] = [{ id: "t", label: "Door", priority: "high" }];
const two: Alarm[] = [
  { id: "a", type: "t", lifecycle: "active-unacknowledged", raised: NOW - 60_000 },
  { id: "b", type: "t", lifecycle: "active-unacknowledged", raised: NOW - 90_000 },
];
let feed!: (alarms: Alarm[]) => void;

/* A host that refuses, or asks its server first: nothing changes on the press. */
function List() {
  const [alarms, setAlarms] = useState(two);
  useEffect(() => void (feed = setAlarms), []);
  const view = alarmModel({ alarms, types: TYPES, asOf: NOW });
  const selection = useTableSelection(view.filtered.map((row) => row.id));
  return <AlarmList view={view} selection={selection} onAcknowledge={() => {}} />;
}

const banner = () => <AlarmBanner view={alarmModel({ alarms: two, types: TYPES, asOf: NOW })} onAcknowledge={() => {}} />;

it.each([
  ["banner", banner, () => screen.getByRole("button", { name: W.alarmAcknowledge })],
  ["list", () => <List />, () => screen.getByRole("button", { name: W.alarmAcknowledge })],
])("lets a held Tab or arrow leave the %s's Acknowledge", (_, ui, button) => {
  render(ui());
  expect(fireEvent.keyDown(button(), { key: "Tab", repeat: true })).toBe(true);
  expect(fireEvent.keyDown(button(), { key: "ArrowDown", repeat: true })).toBe(true);
  expect(fireEvent.keyDown(button(), { key: "Enter", repeat: true })).toBe(false);
});

it("leaves the focus alone when data arrive long after a press the host refused", () => {
  render(<List />);
  fireEvent.click(screen.getAllByRole("checkbox")[0]!);
  const button = screen.getByRole("button", { name: W.alarmAcknowledgeMany(2) });
  button.focus();
  fireEvent.click(button);
  act(() => button.blur());
  act(() => feed(acknowledge(two, ["a", "b"], NOW).alarms));
  expect(document.activeElement).toBe(document.body);
});

it("moves the focus on where the window was left between the press and the answer", () => {
  render(<List />);
  fireEvent.click(screen.getAllByRole("checkbox")[0]!);
  const button = screen.getByRole("button", { name: W.alarmAcknowledgeMany(2) });
  button.focus();
  fireEvent.click(button);
  // Another window takes the focus: the button stays the page's focused element.
  fireEvent.blur(button);
  act(() => feed(acknowledge(two, ["a", "b"], NOW).alarms));
  expect(document.activeElement).not.toBe(button);
  expect(document.activeElement).not.toBe(document.body);
});
