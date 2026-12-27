// @vitest-environment jsdom
/* The now line under a working calendar: within it the present has a place,
   removed time falling on its seam; before and after it there is none. */

import { describe, expect, it } from "vitest";
import { HOUR } from "@umriss-ui/charts";
import { ScheduleScene } from "../src/scene";

const calendar = [
  { from: 8 * HOUR, to: 16 * HOUR },
  { from: 32 * HOUR, to: 40 * HOUR },
];

function nowX(now: number) {
  const scene = new ScheduleScene({ domain: [8 * HOUR, 40 * HOUR] });
  scene.setOptions({ laneHeight: 44, calendar, zoomLimits: { min: HOUR, max: 100 * HOUR }, snap: HOUR, intents: [], now, route: "curve", attach: "centre", ends: "dot" });
  scene.bind(document.createElement("div"), document.createElement("div"), document.createElement("canvas"), document.createElement("canvas"));
  scene.resize(1600, 100);
  return scene.view.nowX();
}

describe("the now line outside the calendar", () => {
  it("is not drawn before the first interval or after the last", () => {
    expect(nowX(0)).toBeNull();
    expect(nowX(100 * HOUR)).toBeNull();
  });

  it("stands on the seam while the present is in removed time", () => {
    expect(nowX(20 * HOUR)).toBe(nowX(32 * HOUR));
    expect(nowX(20 * HOUR)).not.toBeNull();
  });
});
