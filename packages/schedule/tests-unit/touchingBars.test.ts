// @vitest-environment jsdom
/* Bars that touch and bars that are short: which one a press takes, and the
   edge drawn between two that meet. An hour is 100 pixels, the first lane's
   bars run from y 10 to 33. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOUR } from "@umriss-ui/charts";
import { ScheduleScene } from "../src/scene";
import { drawData, type DrawInput } from "../src/sceneDraw";
import { SceneData } from "../src/sceneData";
import { SceneView, type SceneOptions } from "../src/sceneView";
import type { Intent, Subtask } from "../src/model";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const OPTIONS: SceneOptions = {
  laneHeight: 44,
  calendar: [],
  zoomLimits: { min: HOUR, max: 100 * HOUR },
  snap: false,
  intents: ["move", "stretch"],
  now: null,
  route: "curve",
  attach: "centre",
  ends: "dot",
};
const bar = (id: string, from: number, to: number): Subtask => ({ id, task: "t", lane: "press", from: from * HOUR, to: to * HOUR });

function drag(subtasks: Subtask[], x: number, by: number, pointerType = "mouse") {
  const scene = new ScheduleScene({ domain: [0, 8 * HOUR] });
  const intents: Intent[] = [];
  scene.registerLane({ id: "press", label: "Press" });
  scene.registerLayer({ kind: "subtasks", data: subtasks, tasks: [{ id: "t", color: "red" }] });
  scene.setOptions(OPTIONS);
  scene.setHandlers({ onIntent: (i) => intents.push(i) });
  scene.bind(document.createElement("div"), document.createElement("div"), document.createElement("canvas"), document.createElement("canvas"));
  scene.resize(800, 200);
  const pointer = (type: string, at: number) => new PointerEvent(type, { pointerId: 1, pointerType, clientX: at, clientY: 20, button: 0 });
  scene.pointerDown(pointer("pointerdown", x));
  if (pointerType === "touch") vi.advanceTimersByTime(500);
  scene.pointerMove(pointer("pointermove", x + by));
  scene.pointerUp(pointer("pointerup", x + by));
  return intents.map((i) => `${i.kind} ${"subtask" in i ? i.subtask : ""}`);
}

/* a ends and b begins at x 400. */
const TOUCHING = [bar("a", 2, 4), bar("b", 4, 6)];
/* 9 pixels: x 200 to 209. */
const SHORT = [bar("s", 2, 2.09)];

describe("two bars that touch", () => {
  it.each([399, 397, 395])("gives the end of the first to the first (x %i)", (x) => {
    expect(drag(TOUCHING, x, -50)).toEqual(["stretch a"]);
  });

  it("gives the start of the second to the second", () => {
    expect(drag(TOUCHING, 402, 50)).toEqual(["stretch b"]);
  });

  it("moves under a finger the bar it is on, at its edge too", () => {
    expect(drag(TOUCHING, 398, -50, "touch")).toEqual(["move a"]);
  });
});

describe("a short bar", () => {
  it("is moved by its middle third", () => {
    expect(drag(SHORT, 204.5, 50)).toEqual(["move s"]);
  });

  it.each([201, 208])("is stretched by its outer thirds (x %i)", (x) => {
    expect(drag(SHORT, x, x < 204 ? -50 : 50)).toEqual(["stretch s"]);
  });

  it("is stretched from just outside", () => {
    expect(drag(SHORT, 212, 50)).toEqual(["stretch s"]);
  });

  it("is moved under a finger by any part", () => {
    expect(drag(SHORT, 201, 50, "touch")).toEqual(["move s"]);
  });
});

/* The 1 px fills in the surface colour, by their x. */
function edges(subtasks: Subtask[]) {
  const data = new SceneData(() => {});
  data.registerLane({ id: "press", label: "Press" });
  data.registerLayer({ kind: "subtasks", data: subtasks, tasks: [{ id: "t", color: "red" }] });
  data.rebuild();
  const view = new SceneView(data);
  view.width = 800;
  view.height = 200;
  view.domain = [0, 8 * HOUR];
  view.layout();
  const found: number[] = [];
  const ctx = new Proxy({ fillStyle: "" } as Record<string | symbol, unknown>, {
    get: (target, key) =>
      key in target
        ? target[key]
        : key === "fillRect"
          ? (x: number, _y: number, width: number) => width === 1 && target.fillStyle === "#fefefe" && found.push(x)
          : () => {},
  }) as unknown as CanvasRenderingContext2D;
  const colours = { surface: "#fefefe", muted: "#888888", text: "#111111", onAccent: "#ffffff", tasks: new Map([["t", "#ff0000"]]) };
  drawData(ctx, { data, view, colours, ghost: null, selectedTask: null, selectedSubtask: null, hover: { kind: "nothing" }, bands: { days: [], months: [], ticks: [], seams: [] } } as unknown as DrawInput);
  return found;
}

describe("the edge between two bars", () => {
  it("is drawn where they meet", () => {
    expect(edges(TOUCHING)).toEqual([400]);
  });

  it("is not drawn across a gap or an overlap", () => {
    expect(edges([bar("a", 2, 4), bar("b", 5, 6)])).toEqual([]);
    expect(edges([bar("a", 2, 4), bar("b", 3, 6)])).toEqual([]);
  });
});
