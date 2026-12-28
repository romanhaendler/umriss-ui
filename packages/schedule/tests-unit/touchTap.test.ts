// @vitest-environment jsdom
/* A tap on a bar shows its tooltip; a tap elsewhere or a scroll takes it away. The plot sits at the origin, an hour is
   100 pixels, the bar runs from x 200 to 400 and, on the first lane, from y 10 to 33. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOUR } from "@umriss-ui/charts";
import { ScheduleScene } from "../src/scene";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup() {
  const scene = new ScheduleScene({ domain: [0, 8 * HOUR] });
  scene.registerLane({ id: "press", label: "Press" });
  scene.registerLayer({ kind: "subtasks", data: [{ id: "a-1", task: "a", lane: "press", from: 2 * HOUR, to: 4 * HOUR }], tasks: [{ id: "a", color: "red" }] });
  scene.setOptions({ laneHeight: 44, calendar: [], zoomLimits: { min: HOUR, max: 100 * HOUR }, snap: false, intents: ["move"], now: null, route: "curve", attach: "centre", ends: "dot" });
  scene.bind(document.createElement("div"), document.createElement("div"), document.createElement("canvas"), document.createElement("canvas"));
  scene.resize(800, 200);
  return scene;
}

const pointer = (type: string, x: number, y: number) => new PointerEvent(type, { pointerId: 1, pointerType: "touch", clientX: x, clientY: y, button: 0 });
function tap(scene: ScheduleScene, x: number, y = 20) {
  scene.pointerDown(pointer("pointerdown", x, y));
  scene.pointerUp(pointer("pointerup", x, y));
  /* A finger that lifts leaves. */
  scene.pointerLeave("touch");
}
const tooltip = (scene: ScheduleScene) => {
  vi.advanceTimersByTime(50);
  return scene.getSnapshot().tooltip;
};

describe("a finger's tap", () => {
  it("on a bar shows its tooltip, which stays after the finger left", () => {
    const scene = setup();
    tap(scene, 300);
    expect(tooltip(scene)?.target.kind).toBe("subtask");
  });

  it("elsewhere on the plot takes it away", () => {
    const scene = setup();
    tap(scene, 300);
    tap(scene, 600);
    expect(tooltip(scene)).toBeNull();
  });

  it("is forgotten by a scroll or a tap outside the plot", () => {
    const scene = setup();
    tap(scene, 300);
    scene.untap();
    expect(tooltip(scene)).toBeNull();
  });

  it("is forgotten by a pan, which shows nothing where the finger lifts", () => {
    const scene = setup();
    tap(scene, 300);
    scene.pointerDown(pointer("pointerdown", 600, 20));
    scene.pointerMove(pointer("pointermove", 500, 20));
    scene.pointerUp(pointer("pointerup", 300, 20));
    scene.pointerLeave("touch");
    expect(tooltip(scene)).toBeNull();
  });

  it("leaves no tooltip behind a long press and drag", () => {
    const scene = setup();
    tap(scene, 300);
    scene.pointerDown(pointer("pointerdown", 300, 20));
    vi.advanceTimersByTime(500);
    expect(scene.gestures.editing).toBe(true);
    scene.pointerMove(pointer("pointermove", 400, 20));
    scene.pointerUp(pointer("pointerup", 400, 20));
    scene.pointerLeave("touch");
    expect(tooltip(scene)).toBeNull();
  });
});
