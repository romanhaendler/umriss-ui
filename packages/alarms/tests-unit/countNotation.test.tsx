// @vitest-environment jsdom
/* The counts of a flood carry the language's group separator. */

import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { LanguageProvider } from "@umriss-ui/core";
import { GERMAN_FORMATS, GERMAN_WORDING } from "@umriss-ui/core/wording/de";
import { AlarmBanner } from "../src";
import { alarmModel } from "../src/alarmModel";
import type { Alarm, AlarmType } from "../src/alarmModel";

const NOW = new Date("2026-03-17T10:30:00Z").getTime();
const TYPES: AlarmType[] = [{ id: "t", label: "Temperature high", priority: "critical" }];
const alarms: Alarm[] = Array.from({ length: 3334 }, (_, i) => ({ id: `a${i}`, type: "t", lifecycle: "active-unacknowledged", raised: NOW - 60_000 }) as Alarm);
const view = alarmModel({ alarms, types: TYPES, asOf: NOW }, {});

describe("AlarmBanner with thousands of alarms", () => {
  it("groups its counts in English", () => {
    const { container } = render(<AlarmBanner view={view} />);
    expect(container.textContent).toContain("3,333 more");
    expect(container.textContent).toContain("3,334");
    expect(container.querySelector('[role="group"]')!.getAttribute("aria-label")).toContain("3,334");
  });

  it("groups them in German", () => {
    const { container } = render(
      <LanguageProvider wording={GERMAN_WORDING} formats={GERMAN_FORMATS}>
        <AlarmBanner view={view} />
      </LanguageProvider>,
    );
    expect(container.textContent).toContain("3.333 weitere");
    expect(container.textContent).toContain("3.334");
  });
});
