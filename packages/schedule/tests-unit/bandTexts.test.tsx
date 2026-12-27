// @vitest-environment jsdom
/* The dates of the day band. The plot is as wide
   as the test says and 200 pixels high. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { useSchedule } from "../src";

const at = (day: number, hour = 0) => new Date(2026, 2, day, hour).getTime();

afterEach(() => vi.restoreAllMocks());

function Plan({ view }: { view: [number, number] }) {
  const { Schedule, Lane, Subtasks } = useSchedule({ initialView: { domain: view } });
  return (
    <Schedule aria-label="Plan">
      <Lane id="press" label="Press" />
      <Subtasks data={[{ id: "c", task: "o", lane: "press", from: view[0] + 3_600_000, to: view[0] + 4 * 3_600_000 }]} tasks={[{ id: "o", color: "red" }]} />
    </Schedule>
  );
}

async function plan(view: [number, number], width = 800) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width, height: 200, right: width, bottom: 200, toJSON: () => ({}),
  });
  const { container } = render(<Plan view={view} />);
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 100)));
  return container;
}

const dates = (host: HTMLElement) => [...host.querySelectorAll("[data-schedule-days] [data-schedule-overlay='day label']")].map((e) => e.textContent).filter(Boolean);
/* "Tuesday, 17 March 2026" and "3/17/2026" differ in form; two dates of one
   form differ in their digits and names only. */
const forms = (host: HTMLElement) => new Set(dates(host).map((text) => text!.replace(/[A-Za-z]+/g, "a").replace(/\d+/g, "0")));

describe("the day band", () => {
  it("writes one form in a row and leaves out the day cut too short for it", async () => {
    const host = await plan([at(16, 12), at(19, 6)]);
    expect(forms(host).size).toBe(1);
    expect(dates(host).length).toBeGreaterThanOrEqual(2);
    expect(dates(host).join()).not.toMatch(/3\/16|March 16/);
  });

  it("shortens where no day has room for the form of a whole one", async () => {
    const host = await plan([at(16, 18), at(17, 6)], 200);
    expect(dates(host)).toHaveLength(2);
    expect(forms(host).size).toBe(1);
  });
});
