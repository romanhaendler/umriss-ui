// @vitest-environment jsdom
/* The keyboard through the scene: the active subtask
   is the hover the pointer would make, pointer and keys hand it over, the view
   follows it, the brackets follow a dependency, and Alt proposes exactly the
   intents a drag of one step would. jsdom's plot lies at the origin, so a
   client point is a plot point. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { HOUR } from "@umriss-ui/charts";
import { ScheduleScene } from "../src/scene";
import type { SceneOptions } from "../src/sceneView";
import type { Intent, Subtask, Dependency } from "../src/model";

const OPTIONS: SceneOptions = {
  laneHeight: 44,
  calendar: [],
  zoomLimits: { min: HOUR, max: 100 * HOUR },
  snap: HOUR,
  intents: ["move", "stretch"],
  now: null,
  route: "curve",
  attach: "centre",
  ends: "dot",
};

/* Eight hours over 800 pixels: an hour is 100 pixels. */
const WORK: Subtask[] = [
  { id: "p1", task: "a", lane: "press", from: 1 * HOUR, to: 2 * HOUR, name: "Press 1" },
  { id: "p2", task: "b", lane: "press", from: 4 * HOUR, to: 5 * HOUR },
  { id: "p3", task: "b", lane: "press", from: 20 * HOUR, to: 21 * HOUR },
  { id: "w1", task: "a", lane: "weld", from: 3 * HOUR, to: 4 * HOUR },
];
const DEPENDENCIES: Dependency[] = [{ id: "t1", predecessor: "p1", successor: "w1", lag: HOUR / 2 }];

function sceneWith(options: Partial<SceneOptions> = {}) {
  const scene = new ScheduleScene({ domain: [0, 8 * HOUR] });
  const intents: Intent[] = [];
  const selected: [string | null, string | null][] = [];
  scene.registerLane({ id: "press", label: "Press" });
  scene.registerLane({ id: "weld", label: "Weld" });
  scene.registerLayer({ kind: "subtasks", data: WORK, tasks: [{ id: "a", color: "red" }, { id: "b", color: "blue" }] });
  scene.registerLayer({ kind: "dependencies", data: DEPENDENCIES });
  scene.setOptions({ ...OPTIONS, ...options });
  scene.setHandlers({ onIntent: (i) => intents.push(i), onSelectedTaskChange: (t, s) => selected.push([t, s]) });
  scene.bind(document.createElement("div"), document.createElement("div"), document.createElement("canvas"), document.createElement("canvas"));
  scene.resize(800, 200);
  return { scene, intents, selected };
}

const key = (k: string, init: KeyboardEventInit = {}) => new KeyboardEvent("keydown", { key: k, ...init });
const active = (scene: ScheduleScene) => {
  const hover = scene.gestures.hover;
  return hover.kind === "subtask" ? hover.subtask.id : hover.kind === "dependency" ? hover.dependency.id : null;
};
const pointer = (type: string, x: number, y: number) => new PointerEvent(type, { pointerId: 1, pointerType: "mouse", clientX: x, clientY: y, button: 0 });

afterEach(() => vi.useRealTimers());

describe("the tab stop and the active subtask", () => {
  it("starts on the first subtask in view when the focus comes by keyboard, and not by a click", () => {
    const { scene } = sceneWith();
    scene.focus(false);
    expect(active(scene)).toBeNull();
    scene.focus(true);
    expect(active(scene)).toBe("p1");
  });

  it("walks along and across the lanes, and shows the tooltip as the pointer's hover would", () => {
    const { scene } = sceneWith();
    scene.focus(true);
    expect(scene.key(key("ArrowRight"))).toBe(true);
    expect(active(scene)).toBe("p2");
    scene.key(key("ArrowDown"));
    expect(active(scene)).toBe("w1");
    expect(scene.getSnapshot().tooltip?.target.kind).toBe("subtask");
  });

  it("brings a subtask out of view into it, and the view takes the new span", async () => {
    const { scene } = sceneWith();
    const domains: (readonly [number, number] | undefined)[] = [];
    scene.subscribeView(() => domains.push(scene.getView().domain));
    scene.focus(true);
    scene.key(key("End"));
    expect(active(scene)).toBe("p3");
    const [from, to] = scene.visibleDomain();
    expect(from).toBeLessThanOrEqual(20 * HOUR);
    expect(to).toBeGreaterThanOrEqual(21 * HOUR);
    expect(to - from).toBeCloseTo(8 * HOUR);
    /* Reported once per frame, as the gestures' pans are. */
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(domains).toEqual([scene.visibleDomain()]);
  });

  it("selects with Space and Enter as a click does", () => {
    const { scene, selected } = sceneWith();
    scene.focus(true);
    scene.key(key(" "));
    scene.key(key("ArrowRight"));
    scene.key(key("Enter"));
    expect(selected).toEqual([
      ["a", "p1"],
      ["b", "p2"],
    ]);
  });

  it("hands over to the pointer, keeps its own subtask when the pointer leaves, and walks on from the pointer's", () => {
    const { scene } = sceneWith();
    scene.focus(true);
    scene.pointerLeave();
    expect(active(scene)).toBe("p1");
    /* The pointer onto p2 (x 400-500 on the first lane). */
    scene.pointerMove(pointer("pointermove", 450, 20));
    expect(active(scene)).toBe("p2");
    scene.key(key("ArrowLeft"));
    expect(active(scene)).toBe("p1");
  });

  it("lets go on Escape and on blur, and leaves a pointer's hover to the pointer", () => {
    const { scene } = sceneWith();
    scene.focus(true);
    expect(scene.key(key("Escape"))).toBe(true);
    expect(active(scene)).toBeNull();
    scene.focus(true);
    scene.blur();
    expect(active(scene)).toBeNull();
    scene.pointerMove(pointer("pointermove", 450, 20));
    scene.blur();
    expect(active(scene)).toBe("p2");
    expect(scene.key(key("Escape"))).toBe(false);
  });

  it("follows its subtask to its new times when the data changes", () => {
    const { scene } = sceneWith();
    scene.focus(true);
    /* Registered in order: two lanes, then the subtasks as entry 3. */
    const moved = WORK.map((s) => (s.id === "p1" ? { ...s, from: 2 * HOUR, to: 3 * HOUR } : s));
    scene.updateLayer(3, { kind: "subtasks", data: moved, tasks: [] });
    const hover = scene.gestures.hover;
    expect(hover.kind === "subtask" && hover.subtask.from).toBe(2 * HOUR);
  });
});

describe("along a dependency", () => {
  it("goes out with ] onto the dependency and on to its stop, and back with [", () => {
    const { scene } = sceneWith();
    scene.focus(true);
    scene.key(key("]"));
    expect(active(scene)).toBe("t1");
    expect(scene.getSnapshot().tooltip?.target.kind).toBe("dependency");
    scene.key(key("]"));
    expect(active(scene)).toBe("w1");
    scene.key(key("["));
    scene.key(key("["));
    expect(active(scene)).toBe("p1");
  });

  it("takes the brackets as a German keyboard sends them, with AltGr", () => {
    const { scene } = sceneWith();
    scene.focus(true);
    expect(scene.key(key("]", { ctrlKey: true, altKey: true }))).toBe(true);
    expect(active(scene)).toBe("t1");
  });

  it("takes t out and Shift+T back as the brackets' equals, and leaves Ctrl and Alt with t alone", () => {
    const { scene } = sceneWith();
    scene.focus(true);
    expect(scene.key(key("t"))).toBe(true);
    expect(active(scene)).toBe("t1");
    scene.key(key("t"));
    expect(active(scene)).toBe("w1");
    expect(scene.key(key("T", { shiftKey: true }))).toBe(true);
    expect(active(scene)).toBe("t1");
    expect(scene.key(key("t", { ctrlKey: true }))).toBe(false);
    expect(scene.key(key("t", { altKey: true }))).toBe(false);
  });

  it("walks on from a dependency's first stop", () => {
    const { scene } = sceneWith();
    scene.focus(true);
    scene.key(key("]"));
    scene.key(key("ArrowRight"));
    expect(active(scene)).toBe("p2");
  });
});

describe("editing by key proposes what the drag would", () => {
  /* p2 runs 04:00-05:00, x 400-500 on the first lane; its right edge is the
     stretch handle. */
  const drag = (scene: ScheduleScene, x0: number, x1: number) => {
    scene.pointerDown(pointer("pointerdown", x0, 20));
    scene.pointerMove(pointer("pointermove", x1, 20));
    scene.pointerUp(pointer("pointerup", x1, 20));
  };
  const onP2 = (scene: ScheduleScene) => {
    scene.focus(true);
    scene.key(key("ArrowRight"));
  };

  it("moves by one step of the raster with Alt+→ and Alt+←", () => {
    const keyed = sceneWith();
    onP2(keyed.scene);
    keyed.scene.key(key("ArrowRight", { altKey: true }));
    keyed.scene.key(key("ArrowLeft", { altKey: true }));
    const dragged = sceneWith();
    drag(dragged.scene, 450, 550);
    drag(dragged.scene, 450, 350);
    expect(keyed.intents).toEqual(dragged.intents);
    expect(keyed.intents[0]).toEqual({ kind: "move", subtask: "p2", from: 5 * HOUR, to: 6 * HOUR });
  });

  it("stretches the end by one step with Alt+Shift+→, never below a step", () => {
    const keyed = sceneWith();
    onP2(keyed.scene);
    keyed.scene.key(key("ArrowRight", { altKey: true, shiftKey: true }));
    const dragged = sceneWith();
    drag(dragged.scene, 499, 599);
    expect(keyed.intents).toEqual(dragged.intents);
    expect(keyed.intents).toEqual([{ kind: "stretch", subtask: "p2", from: 4 * HOUR, to: 6 * HOUR }]);
    /* One hour long, a step of one hour: shorter it cannot get. */
    keyed.scene.key(key("ArrowLeft", { altKey: true, shiftKey: true }));
    expect(keyed.intents).toHaveLength(1);
  });

  it("lengthens the lead-in with Alt+I and the lead-out with Alt+O by one step, and Shift shortens them", () => {
    const { scene, intents } = sceneWith({ intents: ["leadIn", "leadOut"] });
    onP2(scene);
    scene.key(key("i", { altKey: true, code: "KeyI" }));
    scene.key(key("ø", { altKey: true, code: "KeyO" }));
    expect(intents).toEqual([
      { kind: "leadIn", subtask: "p2", leadIn: HOUR },
      { kind: "leadOut", subtask: "p2", leadOut: HOUR },
    ]);
    /* Nothing to shorten where there is no lead: no intent. */
    scene.key(key("I", { altKey: true, shiftKey: true, code: "KeyI" }));
    expect(intents).toHaveLength(2);
  });

  it("has the readout name the lead that changed and its new length, zero included", () => {
    vi.useFakeTimers();
    const { scene } = sceneWith({ intents: ["leadIn", "leadOut"] });
    onP2(scene);
    scene.key(key("i", { altKey: true, code: "KeyI" }));
    vi.advanceTimersByTime(500);
    expect(scene.getSnapshot().spoken?.lead).toEqual({ side: "leadIn", length: HOUR });
    scene.key(key("ø", { altKey: true, code: "KeyO" }));
    vi.advanceTimersByTime(500);
    expect(scene.getSnapshot().spoken?.lead).toEqual({ side: "leadOut", length: HOUR });
    /* Not applied by the caller: shortening a lead the data lacks changes nothing and names nothing. */
    scene.key(key("O", { altKey: true, shiftKey: true, code: "KeyO" }));
    vi.advanceTimersByTime(500);
    expect(scene.getSnapshot().spoken?.lead).toBeUndefined();
  });

  it("names a lead shortened to nothing", () => {
    vi.useFakeTimers();
    const { scene } = sceneWith({ intents: ["leadOut"] });
    scene.updateLayer(3, {
      kind: "subtasks",
      data: [{ id: "m", task: "a", lane: "press", from: 4 * HOUR, to: 5 * HOUR, leadOut: HOUR }],
      tasks: [{ id: "a", color: "red" }],
    });
    scene.focus(true);
    scene.key(key("O", { altKey: true, shiftKey: true, code: "KeyO" }));
    vi.advanceTimersByTime(500);
    expect(scene.getSnapshot().spoken?.lead).toEqual({ side: "leadOut", length: 0 });
  });

  it("shortens a lead the data has, never below nothing", () => {
    const { scene, intents } = sceneWith({ intents: ["leadIn"] });
    scene.updateLayer(3, {
      kind: "subtasks",
      data: [{ id: "m", task: "a", lane: "press", from: 4 * HOUR, to: 5 * HOUR, leadIn: 2 * HOUR }],
      tasks: [{ id: "a", color: "red" }],
    });
    scene.focus(true);
    scene.key(key("I", { altKey: true, shiftKey: true, code: "KeyI" }));
    scene.key(key("I", { altKey: true, shiftKey: true, code: "KeyI" }));
    expect(intents[0]).toEqual({ kind: "leadIn", subtask: "m", leadIn: HOUR });
  });

  it("refuses a lead-out that would run into blocked time, and says so", () => {
    vi.useFakeTimers();
    const { scene, intents } = sceneWith({ intents: ["leadOut"] });
    scene.registerLayer({ kind: "blocked", data: [{ id: "b", lane: "press", from: 5 * HOUR, to: 6 * HOUR }] });
    onP2(scene);
    expect(scene.key(key("o", { altKey: true, code: "KeyO" }))).toBe(true);
    vi.advanceTimersByTime(500);
    expect(intents).toEqual([]);
    expect(scene.getSnapshot().spoken?.refused).toBe("blocked");
  });

  describe("a step that blocked time refuses is read out, as the lead chord's is", () => {
    const refusedBy = (blocked: { lane: string; from: number; to: number }, chord: KeyboardEventInit) => {
      vi.useFakeTimers();
      const { scene, intents } = sceneWith({ intents: ["move", "stretch", "lane"] });
      scene.registerLayer({ kind: "blocked", data: [{ id: "b", ...blocked }] });
      onP2(scene);
      expect(scene.key(key(chord.shiftKey === true ? "ArrowRight" : "ArrowDown", { altKey: true, ...chord }))).toBe(true);
      vi.advanceTimersByTime(500);
      expect(intents).toEqual([]);
      expect(scene.getSnapshot().spoken?.refused).toBe("blocked");
    };

    it("for a stretch into it", () => refusedBy({ lane: "press", from: 5 * HOUR, to: 6 * HOUR }, { shiftKey: true }));
    it("for a change to a lane where it would lie in it", () => refusedBy({ lane: "weld", from: 4 * HOUR, to: 5 * HOUR }, {}));

    it("for a move that finds no way over it", () => {
      vi.useFakeTimers();
      const { scene, intents } = sceneWith({ intents: ["move"] });
      scene.registerLayer({ kind: "blocked", data: [{ id: "b", lane: "press", from: 5 * HOUR, to: 5000 * HOUR }] });
      onP2(scene);
      scene.key(key("ArrowRight", { altKey: true }));
      vi.advanceTimersByTime(500);
      expect(intents).toEqual([]);
      expect(scene.getSnapshot().spoken?.refused).toBe("blocked");
    });

    it("and says nothing of a step nothing refuses", () => {
      vi.useFakeTimers();
      const { scene } = sceneWith();
      onP2(scene);
      scene.key(key("ArrowRight", { altKey: true }));
      vi.advanceTimersByTime(500);
      expect(scene.getSnapshot().spoken?.refused).toBe(undefined);
    });
  });

  it("proposes nothing the caller does not handle", () => {
    const { scene, intents } = sceneWith({ intents: [] });
    onP2(scene);
    /* Taken all the same: Alt+←/→ is the browser's Back and Forward. */
    expect(scene.key(key("ArrowRight", { altKey: true }))).toBe(true);
    expect(scene.key(key("ArrowRight", { altKey: true, shiftKey: true }))).toBe(true);
    expect(intents).toEqual([]);
  });

  it("steps back across a night the calendar removes", () => {
    /* 06:00-22:00 on two days; p2 moved to the first morning's start. */
    const day = (d: number) => ({ from: d * 24 * HOUR + 6 * HOUR, to: d * 24 * HOUR + 22 * HOUR });
    const { scene, intents } = sceneWith({ calendar: [day(0), day(1)] });
    scene.updateLayer(3, {
      kind: "subtasks",
      data: [{ id: "m", task: "a", lane: "press", from: 30 * HOUR, to: 31 * HOUR }],
      tasks: [{ id: "a", color: "red" }],
    });
    scene.focus(true);
    scene.key(key("ArrowLeft", { altKey: true }));
    expect(intents).toEqual([{ kind: "move", subtask: "m", from: 21 * HOUR, to: 22 * HOUR }]);
  });
});

describe("zooming by key", () => {
  const span = (scene: ScheduleScene) => {
    const [from, to] = scene.visibleDomain();
    return to - from;
  };

  it("narrows the span with + and = by the chart's factor about the active subtask, and - and _ widen it back", () => {
    const { scene } = sceneWith();
    scene.focus(true);
    expect(active(scene)).toBe("p1");
    const about = 1.5 * HOUR;
    const x = scene.view.viewport().scale.toPx(about);
    expect(scene.key(key("+"))).toBe(true);
    expect(span(scene)).toBeCloseTo((8 * HOUR) / 1.25);
    expect(scene.view.viewport().scale.toPx(about)).toBeCloseTo(x);
    scene.key(key("_"));
    expect(span(scene)).toBeCloseTo(8 * HOUR);
    scene.key(key("="));
    scene.key(key("-"));
    expect(span(scene)).toBeCloseTo(8 * HOUR);
    expect(active(scene)).toBe("p1");
  });

  it("zooms about the middle of the plot without an active subtask", () => {
    const { scene } = sceneWith();
    scene.key(key("+"));
    const [from, to] = scene.visibleDomain();
    expect((from + to) / 2).toBeCloseTo(4 * HOUR);
  });

  it("stops at zoomLimits", () => {
    const { scene } = sceneWith({ zoomLimits: { min: 7 * HOUR, max: 9 * HOUR } });
    scene.key(key("+"));
    scene.key(key("+"));
    expect(span(scene)).toBeCloseTo(7 * HOUR);
    for (let i = 0; i < 8; i++) scene.key(key("-"));
    expect(span(scene)).toBeCloseTo(9 * HOUR);
  });

  it("fits the work with 0 and leaves the view without a domain", () => {
    const { scene } = sceneWith();
    scene.key(key("+"));
    expect(scene.key(key("0"))).toBe(true);
    expect(scene.getView().domain).toBeUndefined();
    const [from, to] = scene.visibleDomain();
    expect(from).toBeLessThanOrEqual(HOUR);
    expect(to).toBeGreaterThanOrEqual(21 * HOUR);
  });

  it("reports each key through onViewChange once", async () => {
    const { scene } = sceneWith();
    let n = 0;
    scene.subscribeView(() => n++);
    scene.key(key("+"));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(n).toBe(1);
    scene.key(key("0"));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(n).toBe(2);
  });

  it("speaks the span once the keys rest, also for a key at a limit", () => {
    vi.useFakeTimers();
    const { scene } = sceneWith({ zoomLimits: { min: 8 * HOUR, max: 9 * HOUR } });
    scene.key(key("+"));
    scene.key(key("+"));
    expect(scene.getSnapshot().spoken).toBeNull();
    vi.advanceTimersByTime(200);
    const spoken = scene.getSnapshot().spoken;
    expect(spoken?.span).toEqual(scene.visibleDomain());
    scene.key(key("+"));
    vi.advanceTimersByTime(200);
    expect(scene.getSnapshot().spoken?.count).toBe((spoken?.count ?? 0) + 1);
  });

  it("leaves Ctrl with a key, Alt with a key and a key during a drag alone", () => {
    const { scene } = sceneWith();
    expect(scene.key(key("+", { ctrlKey: true }))).toBe(false);
    expect(scene.key(key("0", { ctrlKey: true }))).toBe(false);
    expect(scene.key(key("-", { altKey: true }))).toBe(false);
    expect(span(scene)).toBeCloseTo(8 * HOUR);
    scene.pointerDown(pointer("pointerdown", 150, 20));
    scene.pointerMove(pointer("pointermove", 170, 20));
    expect(scene.key(key("-"))).toBe(false);
    expect(span(scene)).toBeCloseTo(8 * HOUR);
  });
});

describe("a working calendar of 08:00-17:00 on five days", () => {
  const at = (day: number, hour: number) => day * 24 * HOUR + hour * HOUR;
  /* Day 0 is a Thursday: 4, 5 and 6 would be Monday on; the calendar alone decides. */
  const week = [0, 1, 4, 5, 6].map((d) => ({ from: at(d, 8), to: at(d, 17) }));
  const one = (from: number, to: number, options: Partial<SceneOptions> = {}) => {
    const set = sceneWith({ calendar: week, intents: ["move", "stretch", "leadIn", "leadOut"], ...options });
    set.scene.updateLayer(3, { kind: "subtasks", data: [{ id: "m", task: "a", lane: "press", from, to }], tasks: [{ id: "a", color: "red" }] });
    set.scene.focus(true);
    return set;
  };
  const alt = (k: string, init: KeyboardEventInit = {}) => key(k, { altKey: true, ...init });

  it("ends work at closing time, not at the next opening", () => {
    const { scene, intents } = one(at(4, 14), at(4, 16));
    scene.key(alt("ArrowRight", { shiftKey: true }));
    expect(intents).toEqual([{ kind: "stretch", subtask: "m", from: at(4, 14), to: at(4, 17) }]);
  });

  it("steps an end on from closing time to the next day, and back", () => {
    const later = one(at(4, 14), at(4, 17));
    later.scene.key(alt("ArrowRight", { shiftKey: true }));
    expect(later.intents).toMatchObject([{ to: at(5, 9) }]);
    const sooner = one(at(4, 14), at(5, 9));
    sooner.scene.key(alt("ArrowLeft", { shiftKey: true }));
    expect(sooner.intents).toMatchObject([{ to: at(4, 17) }]);
  });

  it("gives a lead-out of one hour up to closing time", () => {
    const { scene, intents } = one(at(4, 14), at(4, 16));
    scene.key(alt("o", { code: "KeyO" }));
    expect(intents).toEqual([{ kind: "leadOut", subtask: "m", leadOut: HOUR }]);
  });

  it("drags an end to closing time", () => {
    /* Thu 08:00 to Fri 17:00 is eighteen hours of working time over 800 pixels... */
    const scene0 = one(at(4, 14), at(4, 16), { intents: ["stretch"] });
    const { scene, intents } = scene0;
    scene.setDomain([at(4, 8), at(5, 17)]);
    scene.getSnapshot();
    const x = (working: number) => (working / (18 * HOUR)) * 800;
    scene.pointerDown(pointer("pointerdown", x(8 * HOUR) - 1, 20));
    scene.pointerMove(pointer("pointermove", x(9 * HOUR), 20));
    scene.pointerUp(pointer("pointerup", x(9 * HOUR), 20));
    expect(intents).toEqual([{ kind: "stretch", subtask: "m", from: at(4, 14), to: at(4, 17) }]);
  });

  it("moves by one step of a day raster, not by a day of working time", () => {
    const right = one(at(4, 8), at(4, 10), { snap: 24 * HOUR });
    right.scene.key(alt("ArrowRight"));
    expect(right.intents).toMatchObject([{ kind: "move", from: at(5, 8) }]);
    /* Back over the weekend: Monday's one step earlier is Friday. */
    const left = one(at(4, 8), at(4, 10), { snap: 24 * HOUR });
    left.scene.key(alt("ArrowLeft"));
    expect(left.intents).toMatchObject([{ kind: "move", from: at(1, 8) }]);
  });
});

describe("a lane that refuses, by key", () => {
  const three = (canMoveTo: (lane: string) => boolean) => {
    const set = sceneWith({ intents: ["lane"] });
    set.scene.registerLane({ id: "paint", label: "Paint" });
    set.scene.setOptions({ ...OPTIONS, intents: ["lane"] });
    set.scene.setHandlers({ onIntent: (i) => set.intents.push(i), canMoveTo: (_, lane) => canMoveTo(lane) });
    set.scene.focus(true);
    return set;
  };

  it("is passed over", () => {
    const { scene, intents } = three((lane) => lane !== "weld");
    scene.key(key("ArrowDown", { altKey: true }));
    expect(intents).toEqual([{ kind: "lane", subtask: "p1", lane: "paint" }]);
  });

  it("is read out where no lane behind it takes the work", () => {
    vi.useFakeTimers();
    const { scene, intents } = three(() => false);
    scene.key(key("ArrowDown", { altKey: true }));
    vi.advanceTimersByTime(200);
    expect(intents).toEqual([]);
    expect(scene.getSnapshot().spoken?.refused).toBe("lane");
  });
});

describe("the context menu from the keys", () => {
  it("is about the active subtask, wherever the browser puts the event", () => {
    const { scene } = sceneWith();
    const reported: unknown[] = [];
    scene.setHandlers({ onInteraction: (e) => reported.push(e) });
    scene.focus(true);
    scene.contextMenu(new MouseEvent("contextmenu", { button: 0, clientX: 700, clientY: 60 }));
    /* Press 1 runs from x 100 to 200 in the first lane. */
    expect(reported).toMatchObject([{ type: "contextmenu", hit: { kind: "subtask", subtask: { id: "p1" } }, clientX: 150 }]);
  });
});

describe("a bar shorter than the raster step", () => {
  const short: Subtask = { id: "s", task: "a", lane: "press", from: 4 * HOUR, to: 4.5 * HOUR };

  it("is not lengthened by Alt+Shift+←", () => {
    const { scene, intents } = sceneWith();
    scene.registerLayer({ kind: "subtasks", data: [short], tasks: [] });
    scene.keys.show({ kind: "subtask", id: "s" });
    scene.key(key("ArrowLeft", { altKey: true, shiftKey: true }));
    expect(intents).toEqual([]);
  });
});

describe("Escape where the caller keeps the selection", () => {
  it("asks once to clear it, then leaves the key to the plot and whatever is around it", () => {
    const { scene, selected } = sceneWith();
    /* One task is always selected: what is asked for with null is ignored. */
    scene.setControlledTask("a");
    scene.focus(true);
    expect(scene.key(key("Escape"))).toBe(true);
    expect(selected).toEqual([[null, null]]);
    /* The keys' place goes next, and the press after it is the dialog's. */
    expect(scene.key(key("Escape"))).toBe(true);
    expect(active(scene)).toBeNull();
    expect(scene.key(key("Escape"))).toBe(false);
    expect(selected).toEqual([[null, null]]);
  });

  it("asks again after a walk", () => {
    const { scene, selected } = sceneWith();
    scene.setControlledTask("a");
    scene.focus(true);
    scene.key(key("Escape"));
    scene.key(key("ArrowRight"));
    expect(scene.key(key("Escape"))).toBe(true);
    expect(selected).toEqual([[null, null], [null, null]]);
  });
});

describe("a held Enter or Space", () => {
  it.each(["Enter", " "])("selects once: the repeats of %j change nothing and stay on the plot", (held) => {
    const { scene, selected } = sceneWith();
    scene.focus(true);
    scene.key(key(held));
    expect(scene.key(key(held, { repeat: true }))).toBe(true);
    scene.key(key(held, { repeat: true }));
    expect(selected).toEqual([["a", "p1"]]);
  });
});
