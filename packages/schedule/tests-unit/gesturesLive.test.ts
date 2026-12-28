// @vitest-environment jsdom
/* Gestures and keys while the plan changes under them, at an edge, and with a
   second finger or button. Driven through the scene, jsdom's plot at the
   origin - a client point is a plot point. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { HOUR } from "@umriss-ui/charts";
import { ScheduleScene } from "../src/scene";
import type { SceneOptions } from "../src/sceneView";
import type { Intent, Subtask } from "../src/model";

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

/* Eight hours over 1000 pixels: an hour is 125 pixels. The bar runs from x 250
   to 500 on the first lane. */
const BAR: Subtask = { id: "a", task: "t", lane: "press", from: 2 * HOUR, to: 4 * HOUR };

function sceneWith(options: Partial<SceneOptions> = {}, data: Subtask[] = [BAR], lanes = ["press"]) {
  const scene = new ScheduleScene({ domain: [0, 8 * HOUR] });
  const intents: Intent[] = [];
  const selected: (string | null)[] = [];
  for (const id of lanes) scene.registerLane({ id, label: id });
  const layer = scene.registerLayer({ kind: "subtasks", data, tasks: [{ id: "t", color: "red" }] });
  scene.setOptions({ ...OPTIONS, ...options });
  scene.setHandlers({ onIntent: (i) => intents.push(i), onSelectedTaskChange: (t) => selected.push(t) });
  scene.bind(document.createElement("div"), document.createElement("div"), document.createElement("canvas"), document.createElement("canvas"));
  scene.resize(1000, 100);
  const change = (next: Subtask[]) => scene.updateLayer(layer, { kind: "subtasks", data: next, tasks: [{ id: "t", color: "red" }] });
  return { scene, intents, selected, change };
}

const pointer = (type: string, x: number, y = 20, more: PointerEventInit = {}) =>
  new PointerEvent(type, { pointerId: 1, pointerType: "mouse", clientX: x, clientY: y, button: 0, ...more });
const key = (k: string, init: KeyboardEventInit = {}) => new KeyboardEvent("keydown", { key: k, ...init });
const said = (scene: ScheduleScene) => scene.getSnapshot().spoken;

/** The frames a drag asks for, run by hand. */
function frames() {
  let next: FrameRequestCallback | null = null;
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => ((next = run), 1));
  vi.stubGlobal("cancelAnimationFrame", () => (next = null));
  return (at: number) => {
    const run = next;
    next = null;
    run?.(at);
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("live data under a drag", () => {
  it("drops the length the data gave the bar meanwhile", () => {
    const { scene, intents, change } = sceneWith();
    scene.pointerDown(pointer("pointerdown", 300));
    scene.pointerMove(pointer("pointermove", 425));
    change([{ ...BAR, to: 5 * HOUR }]);
    expect(scene.getSnapshot().ghost).toMatchObject({ from: 3 * HOUR, to: 6 * HOUR });
    scene.pointerMove(pointer("pointermove", 550));
    scene.pointerUp(pointer("pointerup", 550));
    expect(intents).toEqual([{ kind: "move", subtask: "a", from: 4 * HOUR, to: 7 * HOUR }]);
  });

  it("does not send a bar back to the lane the data took it from", () => {
    const { scene, intents, change } = sceneWith({ intents: ["move", "lane"] }, [BAR], ["press", "weld"]);
    scene.pointerDown(pointer("pointerdown", 300));
    scene.pointerMove(pointer("pointermove", 425));
    change([{ ...BAR, lane: "weld" }]);
    scene.pointerUp(pointer("pointerup", 425));
    expect(intents.map((i) => i.kind)).toEqual(["move"]);
  });

  it("ends the drag, and says so, where the data removed the bar", () => {
    vi.useFakeTimers();
    const { scene, intents, change } = sceneWith();
    scene.pointerDown(pointer("pointerdown", 300));
    scene.pointerMove(pointer("pointermove", 425));
    change([]);
    expect(scene.gestures.editing).toBe(false);
    expect(scene.getSnapshot().ghost).toBeNull();
    vi.advanceTimersByTime(200);
    expect(said(scene)).toMatchObject({ gone: true });
    scene.pointerUp(pointer("pointerup", 425));
    expect(intents).toEqual([]);
  });
});

describe("a drag at an edge", () => {
  const run = (moves: number[], times = [0, 1000 / 60]) => {
    const frame = frames();
    const { scene } = sceneWith();
    scene.setDomain([1.96 * HOUR, 9.96 * HOUR]);
    const before = scene.view.domain[0];
    /* The bar's start now lies at x 5, inside the zone. */
    scene.pointerDown(pointer("pointerdown", 8));
    for (const x of moves) scene.pointerMove(pointer("pointermove", x));
    for (const at of times) frame(at);
    return scene.view.domain[0] - before;
  };

  it("does not pan under a hand that took a bar there and heads away", () => {
    expect(run([12])).toBe(0);
  });

  it("pans once the pointer heads for the edge", () => {
    expect(run([1])).toBeLessThan(0);
  });

  it("pans once the pointer has left the zone and come back", () => {
    expect(run([100, 12])).toBeLessThan(0);
  });

  it("pans by the time that passed, whatever the screen's rate", () => {
    const at = (rate: number) => run([100, -20], Array.from({ length: rate / 2 }, (_, i) => (i * 1000) / rate));
    expect(at(120)).toBeCloseTo(at(60), -6);
  });

  it("passes the same share of the view per second in a narrow plot", () => {
    const share = (width: number) => {
      const frame = frames();
      const { scene } = sceneWith();
      scene.resize(width, 100);
      scene.pointerDown(pointer("pointerdown", (300 * width) / 1000));
      scene.pointerMove(pointer("pointermove", width + 10));
      const before = scene.view.domain[0];
      frame(0);
      return (scene.view.domain[0] - before) / HOUR;
    };
    expect(share(400)).toBeCloseTo(share(1000), 5);
  });
});

describe("other pointers and buttons during a drag", () => {
  const drag = () => {
    const made = sceneWith();
    made.scene.pointerDown(pointer("pointerdown", 300));
    made.scene.pointerMove(pointer("pointermove", 425));
    return made;
  };

  it("does not hear a finger that touches during a mouse drag", () => {
    const { scene, intents } = drag();
    const finger = { pointerId: 2, pointerType: "touch" };
    scene.pointerDown(pointer("pointerdown", 700, 60, finger));
    scene.pointerMove(pointer("pointermove", 750, 60, finger));
    scene.pointerCancel(pointer("pointercancel", 750, 60, finger));
    scene.pointerMove(pointer("pointermove", 550));
    scene.pointerUp(pointer("pointerup", 550));
    expect(intents).toMatchObject([{ kind: "move", from: 4 * HOUR }]);
  });

  it("neither drops nor loses the bar at a right click", () => {
    const { scene, intents } = drag();
    scene.pointerDown(pointer("pointerdown", 425, 20, { button: 2, buttons: 3 }));
    const menu = new MouseEvent("contextmenu", { button: 2, cancelable: true });
    scene.contextMenu(menu);
    scene.pointerUp(pointer("pointerup", 425, 20, { button: 2, buttons: 1 }));
    expect(menu.defaultPrevented).toBe(true);
    expect(intents).toEqual([]);
    expect(scene.gestures.editing).toBe(true);
  });
});

describe("two fingers", () => {
  const finger = (type: string, id: number, x: number) => pointer(type, x, 20, { pointerId: id, pointerType: "touch" });
  const under = (scene: ScheduleScene, x: number) => scene.view.timeAt(x);

  it("pan where they move together", () => {
    const { scene } = sceneWith();
    scene.pointerDown(finger("pointerdown", 1, 600));
    scene.pointerDown(finger("pointerdown", 2, 700));
    const [a, b] = [under(scene, 600), under(scene, 700)];
    scene.pointerMove(finger("pointermove", 2, 760));
    scene.pointerMove(finger("pointermove", 1, 660));
    expect(under(scene, 660)).toBeCloseTo(a, -1);
    expect(under(scene, 760)).toBeCloseTo(b, -1);
  });

  it("keep their instants under them in a pinch", () => {
    const { scene } = sceneWith();
    scene.pointerDown(finger("pointerdown", 1, 400));
    scene.pointerDown(finger("pointerdown", 2, 600));
    const [a, b] = [under(scene, 400), under(scene, 600)];
    scene.pointerMove(finger("pointermove", 2, 800));
    expect(under(scene, 400)).toBeCloseTo(a, -1);
    expect(under(scene, 800)).toBeCloseTo(b, -1);
  });
});

describe("the snap to the ticks", () => {
  it("is the raster of the lines drawn", () => {
    const { scene } = sceneWith({ snap: "ticks" });
    scene.resize(320, 100);
    scene.view.showWall([7 * HOUR, 17 * HOUR]);
    expect(scene.gestures.snapStep().step).toBe(scene.view.bands().step);
  });
});

describe("milestones on one another", () => {
  it("are all named by the tooltip", () => {
    const { scene } = sceneWith();
    scene.registerLayer({ kind: "milestones", data: [1, 2, 3].map((i) => ({ id: `m${i}`, lane: "press", at: 6 * HOUR })) });
    scene.pointerMove(pointer("pointermove", 750, 22));
    expect(scene.getSnapshot().tooltip?.target).toMatchObject({ milestone: { id: "m3" }, also: [{ id: "m1" }, { id: "m2" }] });
  });
});

describe("the keys", () => {
  it("read the new place of a move a caller applies late", () => {
    vi.useFakeTimers();
    const { scene, change } = sceneWith({ snap: HOUR });
    scene.key(key("ArrowRight"));
    scene.key(key("ArrowRight", { altKey: true }));
    vi.advanceTimersByTime(200);
    const first = said(scene)!.count;
    vi.advanceTimersByTime(400);
    change([{ ...BAR, from: 3 * HOUR, to: 5 * HOUR }]);
    vi.advanceTimersByTime(200);
    expect(said(scene)).toMatchObject({ count: first + 1, target: { subtask: { from: 3 * HOUR } } });
  });

  it("select and clear with Enter, and say which", () => {
    vi.useFakeTimers();
    const { scene, selected } = sceneWith();
    scene.key(key("ArrowRight"));
    scene.key(key("Enter"));
    vi.advanceTimersByTime(200);
    expect(said(scene)).toMatchObject({ selected: true });
    scene.key(key("Enter"));
    vi.advanceTimersByTime(200);
    expect(said(scene)).toMatchObject({ selected: false });
    expect(selected).toEqual(["t", null]);
  });

  it("clear the selection with the first Escape and leave the bar with the second", () => {
    const { scene, selected } = sceneWith();
    scene.key(key("ArrowRight"));
    scene.key(key("Enter"));
    expect(scene.key(key("Escape"))).toBe(true);
    expect(selected).toEqual(["t", null]);
    expect(scene.gestures.hover.kind).toBe("subtask");
    expect(scene.key(key("Escape"))).toBe(true);
    expect(scene.gestures.hover.kind).toBe("nothing");
    expect(scene.key(key("Escape"))).toBe(false);
  });

  it("claim Escape after a click only while there is a selection", () => {
    const { scene } = sceneWith();
    scene.pointerDown(pointer("pointerdown", 300));
    scene.pointerUp(pointer("pointerup", 300));
    expect(scene.key(key("Escape"))).toBe(true);
    expect(scene.key(key("Escape"))).toBe(false);
  });

  it("scroll the lanes by a page where a page key has nothing to walk to", () => {
    const lanes = Array.from({ length: 20 }, (_, i) => (i === 0 ? "press" : `lane ${i}`));
    const { scene } = sceneWith({}, [BAR], lanes);
    scene.key(key("ArrowRight"));
    scene.key(key("PageDown"));
    expect(scene.view.scrollY).toBe(100);
    scene.key(key("PageDown"));
    expect(scene.view.scrollY).toBe(200);
    scene.key(key("PageUp"));
    expect(scene.view.scrollY).toBe(100);
    expect(sceneWith({}, [], lanes).scene.key(key("PageDown"))).toBe(true);
  });
});

describe("a folded group opened under a held bar", () => {
  it("says that it is open", () => {
    vi.useFakeTimers();
    const scene = new ScheduleScene({ domain: [0, 8 * HOUR], folded: ["g"] });
    scene.registerLane({ id: "press", label: "press" });
    scene.registerGroup({ id: "g", label: "g" });
    scene.registerLane({ id: "weld", label: "weld", parent: "g" });
    scene.registerLayer({ kind: "subtasks", data: [BAR], tasks: [] });
    scene.setOptions({ ...OPTIONS, intents: ["lane"] });
    scene.bind(document.createElement("div"), document.createElement("div"), document.createElement("canvas"), document.createElement("canvas"));
    scene.resize(1000, 200);
    const folded = scene.view.rows.rows.find((row) => row.group === "g")!;
    scene.pointerDown(pointer("pointerdown", 300));
    scene.pointerMove(pointer("pointermove", 300, folded.top + 5));
    vi.advanceTimersByTime(700);
    const head = scene.getSnapshot().headers.find((h) => h.group === "g" && h.kind !== "lane");
    expect(head?.collapsed).toBe(false);
  });
});

describe("two subtasks with one id", () => {
  it("moves the one taken in hand", () => {
    const first: Subtask = { ...BAR };
    const second: Subtask = { ...BAR, lane: "paint", from: 5 * HOUR, to: 7 * HOUR };
    const { scene, intents } = sceneWith({}, [first, second], ["press", "paint"]);
    scene.pointerDown(pointer("pointerdown", 300));
    scene.pointerMove(pointer("pointermove", 425));
    scene.pointerUp(pointer("pointerup", 425));
    expect(intents).toMatchObject([{ kind: "move", from: 3 * HOUR }]);
  });
});
