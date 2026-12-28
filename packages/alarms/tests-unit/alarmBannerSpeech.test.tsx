// @vitest-environment jsdom
/* The banner's Acknowledge says which alarm it is for, what stands there after
   it, and takes no key at an alarm that only just moved under it. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { DEFAULT_WORDING as W, resetAnnouncer } from "@umriss-ui/core";
import { AlarmBanner } from "../src";
import { acknowledge, alarmModel } from "../src/alarmModel";
import type { Alarm, AlarmType } from "../src/alarmModel";

const NOW = new Date("2026-03-17T10:30:00Z").getTime();
const TYPES: AlarmType[] = [
  { id: "c", label: "Temperature high", priority: "critical" },
  { id: "l", label: "Disk full", priority: "low" },
];
const alarm = (id: string): Alarm => ({ id, type: id, lifecycle: "active-unacknowledged", raised: NOW - 60_000 });

function Host() {
  const [alarms, setAlarms] = useState([alarm("c"), alarm("l")]);
  return <AlarmBanner view={alarmModel({ alarms, types: TYPES, asOf: NOW })} onAcknowledge={(ids) => setAlarms((a) => acknowledge(a, ids, NOW).alarms)} />;
}

const button = () => screen.getByRole("button", { name: W.alarmAcknowledge });
const said = () => document.querySelector("[data-umriss-announcer]")?.textContent ?? "";
const described = () =>
  button()
    .getAttribute("aria-describedby")!
    .split(" ")
    .map((id) => {
      const el = document.getElementById(id)!;
      return el.getAttribute("aria-label") ?? el.textContent;
    })
    .join(" ");

afterEach(() => {
  resetAnnouncer();
  vi.restoreAllMocks();
});

describe("The banner's Acknowledge", () => {
  it("is described by the alarm it is for", () => {
    render(<Host />);
    expect(described()).toContain("Temperature high");
    expect(described().toLowerCase()).toContain("critical");
  });

  it("says what stands there after it, and at the end that none does", async () => {
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    render(<Host />);
    fireEvent.click(button());
    await vi.waitFor(() => expect(said()).toContain("Disk full"));
    expect(said().toLowerCase()).toContain("low");
    now += 1000;
    fireEvent.click(button());
    await vi.waitFor(() => expect(said()).toBe(W.alarmBannerNone));
  });

  it("takes no Enter for half a second after the alarm under it changed", () => {
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    render(<Host />);
    expect(fireEvent.keyDown(button(), { key: "Enter" })).toBe(true);
    fireEvent.click(button());
    now += 400;
    expect(fireEvent.keyDown(button(), { key: "Enter" })).toBe(false);
    now += 200;
    expect(fireEvent.keyDown(button(), { key: "Enter" })).toBe(true);
  });
});
