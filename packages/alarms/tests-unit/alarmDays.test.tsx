/* A time of day alone only where the day is the as-of day in the formats' zone. */

import { expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LanguageProvider } from "@umriss-ui/core";
import { AlarmBanner, AlarmList, alarmModel } from "../src";
import type { Alarm, AlarmType } from "../src";

const TYPES: AlarmType[] = [{ id: "c", label: "Reactor trip", priority: "critical" }];
const at = (iso: string) => Date.parse(iso);

it("dates the banner's alarm where it was raised on another day", () => {
  const view = alarmModel({ alarms: [{ id: "1", type: "c", lifecycle: "active-unacknowledged", raised: at("2026-03-14T08:00:05Z") }], types: TYPES, asOf: at("2026-03-17T10:00:00Z") });
  render(<LanguageProvider formats={{ timeZone: "UTC" }}><AlarmBanner view={view} /></LanguageProvider>);
  expect(screen.getByRole("region").textContent).toContain("14/03/2026, 08:00:05");
});

it("dates a shelve that ends on another day of the named zone", () => {
  /* 23:30 and 00:30 in Tokyo; one day for a reader in Berlin. */
  const alarm: Alarm = { id: "1", type: "c", lifecycle: "active-unacknowledged", raised: at("2026-03-17T14:30:00Z"), availability: "snoozed", snooze: { until: at("2026-03-17T15:30:00Z"), by: "K" } };
  render(<LanguageProvider formats={{ timeZone: "Asia/Tokyo" }}><AlarmList view={alarmModel({ alarms: [alarm], types: TYPES, asOf: at("2026-03-17T14:30:00Z") })} /></LanguageProvider>);
  expect(screen.getByText("Shelved until 18/03/2026, 00:30 by K")).toBeTruthy();
});
