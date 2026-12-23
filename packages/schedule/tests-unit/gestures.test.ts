// @vitest-environment jsdom
/* The gestures where they are not the platform's: a finger's tap, a pinch that
   ends in a pan, a cancelled pan, a drag cut short by an unmount, and a new
   calendar under a view panned past the old one's ends. Driven through the
   scene, with jsdom's plot at the origin - a client point is a plot point. */

import { describe, expect, it } from "vitest";
import { HOUR } from "@umriss-ui/charts";
import { ScheduleScene } from "../src/scene";
import type { SceneOptions } from "../src/sceneView";
import type { Subtask } from "../src/model";

const OPTIONS: SceneOptions = {
  laneHeight: 44,
  calendar: [],
  zoomLimits: { min: HOUR, max: 100 * HOUR },
  snap: false,
  intents: ["move", "lane"],
  now: null,
  route: "curve",
  attach: "centre",
  ends: "dot",
};

/* Eight hours over 800 pixels: an hour is 100 pixels. The bar runs from x 200
   to 400 and, on the first lane, from y 10 to 33. */
const SUBTASK: Subtask = { id: "a-1", task: "a", lane: "press", from: 2 * HOUR, to: 4 * HOUR };

function sceneWith(options: Partial<SceneOptions> = {}) {
  const scene = new ScheduleScene({ domain: [0, 8 * HOUR] });
  const selected: (string | null)[] = [];
  scene.registerLane({ id: "press", label: "Press" });
  scene.registerLayer({ kind: "subtasks", data: [SUBTASK], tasks: [{ id: "a", color: "red" }] });
  scene.setOptions({ ...OPTIONS, ...options });
  scene.setHandlers({ onSelectedTaskChange: (task) => selected.push(task) });
  const root = document.createElement("div");
  const plot = document.createElement("div");
  scene.bind(root, plot, document.createElement("canvas"), document.createElement("canvas"));
  scene.resize(800, 200);
  return { scene, selected };
}

const pointer = (type: string, id: number, x: number, y: number, pointerType = "mouse") =>
  new PointerEvent(type, { pointerId: id, pointerType, clientX: x, clientY: y, button: 0 });

describe("a finger", () => {
  it("selects with a tap that wanders a few pixels", () => {
    const { scene, selected } = sceneWith();
    scene.pointerDown(pointer("pointerdown", 1, 300, 20, "touch"));
    scene.pointerMove(pointer("pointermove", 1, 305, 22, "touch"));
    scene.pointerUp(pointer("pointerup", 1, 305, 22, "touch"));
    expect(selected).toEqual(["a"]);
  });

  it("pans on with the finger that stays when a pinch ends", () => {
    const { scene } = sceneWith();
    scene.pointerDown(pointer("pointerdown", 1, 100, 20, "touch"));
    scene.pointerDown(pointer("pointerdown", 2, 200, 20, "touch"));
    scene.pointerUp(pointer("pointerup", 2, 200, 20, "touch"));
    const before = scene.view.domain[0];
    scene.pointerMove(pointer("pointermove", 1, 50, 20, "touch"));
    expect(scene.view.domain[0]).toBeCloseTo(before + HOUR / 2);
  });

  it("keeps a pinch when a third finger joins", () => {
    const { scene } = sceneWith();
    scene.pointerDown(pointer("pointerdown", 1, 100, 20, "touch"));
    scene.pointerDown(pointer("pointerdown", 2, 200, 20, "touch"));
    scene.pointerDown(pointer("pointerdown", 3, 400, 20, "touch"));
    const span = scene.view.domain[1] - scene.view.domain[0];
    scene.pointerMove(pointer("pointermove", 2, 300, 20, "touch"));
    expect(scene.view.domain[1] - scene.view.domain[0]).toBeCloseTo(span / 2);
  });
});

describe("a gesture cut short", () => {
  it("gives the cursor back when a pan is cancelled", () => {
    const { scene } = sceneWith();
    scene.pointerDown(pointer("pointerdown", 1, 600, 100));
    scene.pointerMove(pointer("pointermove", 1, 550, 100));
    expect(scene.getSnapshot().cursor).toBe("grabbing");
    scene.pointerCancel(pointer("pointercancel", 1, 550, 100));
    expect(scene.getSnapshot().cursor).toBe("default");
  });

  it("ends a drag when the schedule unmounts under it", () => {
    const { scene } = sceneWith();
    scene.pointerDown(pointer("pointerdown", 1, 300, 20));
    scene.pointerMove(pointer("pointermove", 1, 795, 20));
    expect(scene.gestures.editing).toBe(true);
    scene.unbind();
    expect(scene.gestures.idle).toBe(true);
  });
});

describe("a new calendar", () => {
  it("keeps a view panned before the old calendar's start", () => {
    const day = { from: 6 * HOUR, to: 22 * HOUR };
    const { scene } = sceneWith({ calendar: [day] });
    scene.view.pan(-1600, 0);
    const [from, to] = scene.view.domain;
    expect(from).toBeLessThan(0);
    /* The same calendar, as a caller writing it inline hands it over anew. */
    scene.setOptions({ ...OPTIONS, calendar: [{ ...day }] });
    expect(scene.view.domain[0]).toBeCloseTo(from);
    expect(scene.view.domain[1]).toBeCloseTo(to);
  });
});

describe("a milestone on a subtask's edge", () => {
  /* The milestone stands on the bar's end, at x 400 and the lane's middle. */
  function press(selectFirst: boolean, intents: SceneOptions["intents"] = ["stretch"]) {
    const { scene } = sceneWith({ intents });
    scene.registerLayer({ kind: "milestones", data: [{ id: "m", lane: "press", at: 4 * HOUR }] });
    const reported: string[] = [];
    scene.setHandlers({ onIntent: (intent) => reported.push(intent.kind) });
    if (selectFirst) {
      scene.pointerDown(pointer("pointerdown", 1, 300, 20));
      scene.pointerUp(pointer("pointerup", 1, 300, 20));
    }
    scene.pointerDown(pointer("pointerdown", 1, 400, 22));
    scene.pointerMove(pointer("pointermove", 1, 500, 22));
    scene.pointerUp(pointer("pointerup", 1, 500, 22));
    return reported;
  }

  it("leaves the selected subtask its edge", () => {
    expect(press(true)).toEqual(["stretch"]);
  });

  it("is hit first where the subtask is not selected", () => {
    expect(press(false)).toEqual([]);
  });

  it("is hit first where the caller handles no stretch", () => {
    expect(press(true, ["move"])).toEqual([]);
  });
});

describe("after a drop", () => {
  it("reads the hover where the pointer let go", () => {
    const { scene } = sceneWith();
    scene.pointerMove(pointer("pointermove", 1, 300, 20));
    scene.pointerDown(pointer("pointerdown", 1, 300, 20));
    scene.pointerMove(pointer("pointermove", 1, 600, 20));
    scene.pointerUp(pointer("pointerup", 1, 600, 20));
    expect(scene.getSnapshot().tooltip).toBeNull();
  });

  it("shows no tooltip where the drag was cancelled", () => {
    const { scene } = sceneWith();
    scene.pointerMove(pointer("pointermove", 1, 300, 20));
    scene.pointerDown(pointer("pointerdown", 1, 300, 20));
    scene.pointerMove(pointer("pointermove", 1, 600, 20));
    scene.cancelEdit();
    expect(scene.getSnapshot().tooltip).toBeNull();
  });
});

describe("a pinch of three fingers", () => {
  it("does not jump when one of the first two lifts", () => {
    const { scene } = sceneWith();
    scene.pointerDown(pointer("pointerdown", 1, 100, 20, "touch"));
    scene.pointerDown(pointer("pointerdown", 2, 200, 20, "touch"));
    scene.pointerDown(pointer("pointerdown", 3, 600, 20, "touch"));
    scene.pointerUp(pointer("pointerup", 1, 100, 20, "touch"));
    const span = scene.view.domain[1] - scene.view.domain[0];
    scene.pointerMove(pointer("pointermove", 3, 601, 20, "touch"));
    expect((scene.view.domain[1] - scene.view.domain[0]) / span).toBeCloseTo(1, 1);
  });
});

describe("a plot that goes away under a finger", () => {
  it("forgets the press: the next mount hovers", () => {
    const { scene } = sceneWith();
    scene.pointerDown(pointer("pointerdown", 1, 100, 20, "touch"));
    scene.unbind();
    scene.bind(document.createElement("div"), document.createElement("div"), document.createElement("canvas"), document.createElement("canvas"));
    scene.pointerMove(pointer("pointermove", 2, 300, 20));
    expect(scene.getSnapshot().tooltip).not.toBeNull();
  });
});

describe("Ctrl with the wheel", () => {
  it("takes three lines of a mouse wheel for a notch, not a pinch", () => {
    const { scene } = sceneWith();
    const span = scene.view.domain[1] - scene.view.domain[0];
    scene.wheel(new WheelEvent("wheel", { ctrlKey: true, deltaMode: 1, deltaY: 3, clientX: 400 }));
    expect((scene.view.domain[1] - scene.view.domain[0]) / span).toBeLessThan(1.2);
  });
});

describe("a view in removed time", () => {
  const at = (day: number, hour: number) => day * 24 * HOUR + hour * HOUR;
  const calendar = [0, 1, 4].map((d) => ({ from: at(d, 8), to: at(d, 17) }));

  it("is widened to the narrowest span, and can be left", () => {
    const { scene } = sceneWith({ calendar });
    scene.setDomain([at(2, 0), at(3, 0)]);
    expect(scene.view.domain[1] - scene.view.domain[0]).toBe(HOUR);
    const before = scene.visibleDomain();
    scene.view.pan(400, 0);
    expect(scene.visibleDomain()).not.toEqual(before);
  });

  it("is widened where it lies behind the calendar's end", () => {
    const { scene } = sceneWith({ calendar });
    scene.setDomain([at(9, 0), at(10, 0)]);
    const [from, to] = scene.visibleDomain();
    expect(to - from).toBe(HOUR);
  });

  it("is never reported without a length", () => {
    const { scene } = sceneWith({ calendar });
    const frame = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = undefined as never;
    try {
      scene.setDomain([at(0, 8), at(4, 17)]);
      scene.wheel(new WheelEvent("wheel", { deltaX: 3000, cancelable: true }));
      const [from, to] = scene.getView().domain!;
      expect(to).toBeGreaterThan(from);
    } finally {
      globalThis.requestAnimationFrame = frame;
    }
  });
});

describe("a bar shorter than the raster step", () => {
  /* From x 500 to 550 on the only lane. */
  const short: Subtask = { id: "s", task: "a", lane: "press", from: 5 * HOUR, to: 5.5 * HOUR };

  function drag(from: number, to: number) {
    const { scene } = sceneWith({ intents: ["stretch"], snap: HOUR });
    scene.registerLayer({ kind: "subtasks", data: [short], tasks: [] });
    const reported: { from: number; to: number }[] = [];
    scene.setHandlers({ onIntent: (intent) => intent.kind === "stretch" && reported.push({ from: intent.from, to: intent.to }) });
    scene.pointerDown(pointer("pointerdown", 1, from, 20));
    scene.pointerMove(pointer("pointermove", 1, to, 20));
    scene.pointerUp(pointer("pointerup", 1, to, 20));
    return reported;
  }

  it("is not lengthened by a drag that shortens its end", () => {
    expect(drag(549, 520)).toEqual([]);
  });

  it("is not lengthened by a drag that shortens its start", () => {
    expect(drag(501, 530)).toEqual([]);
  });

  it("is still stretched by a drag that lengthens it", () => {
    expect(drag(549, 700)).toEqual([{ from: 5 * HOUR, to: 7 * HOUR }]);
    expect(drag(501, 300)).toEqual([{ from: 3 * HOUR, to: 5.5 * HOUR }]);
  });
});
