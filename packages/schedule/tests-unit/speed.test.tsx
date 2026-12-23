// @vitest-environment jsdom
/* What the schedule does not do again: one rebuild and one layout for a commit
   however many parts it changes, no data canvas for a pointer that only moves
   something on the overlay, no colour probe for a colour already known. */

import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { HOUR } from "@umriss-ui/charts";
import { useSchedule } from "../src";
import { SceneData } from "../src/sceneData";
import { ScheduleScene } from "../src/scene";
import { SceneView, type SceneOptions } from "../src/sceneView";
import { pathInView, type DependencyPath } from "../src/geometry";
import * as findings from "../src/findings";
import type { Subtask } from "../src/model";

vi.mock("../src/findings", async (original) => {
  const real = await original<typeof findings>();
  return { ...real, overlaps: vi.fn(real.overlaps) };
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const IDS = Array.from({ length: 100 }, (_, i) => `l${i}`);
const SUBTASKS: Subtask[] = [{ id: "s", task: "a", lane: "l0", from: HOUR, to: 2 * HOUR }];
const TASKS = [{ id: "a", color: "red" }];

let redraw: () => void;
let reorder: () => void;
let relabel: () => void;
const capture = (a: () => void, b: () => void) => {
  redraw = a;
  reorder = b;
};
const captureLabel = (a: () => void) => {
  relabel = a;
};

function Plan() {
  const { Schedule, Lane, Subtasks } = useSchedule();
  const [round, setRound] = useState(0);
  const [ids, setIds] = useState(IDS);
  capture(
    () => setRound((r) => r + 1),
    () => {
      setRound((r) => r + 1);
      setIds((now) => [...now].reverse());
    },
  );
  return (
    <Schedule aria-label="Plan">
      <Subtasks data={SUBTASKS} tasks={TASKS} />
      {ids.map((id) => (
        <Lane key={id} id={id} label={<b>{`${id}/${round}`}</b>} />
      ))}
    </Schedule>
  );
}

/* A wrapper with state of its own: the Schedule does not render again. */
function Lanes({ Lane }: { Lane: ReturnType<typeof useSchedule>["Lane"] }) {
  const [round, setRound] = useState(0);
  captureLabel(() => setRound((r) => r + 1));
  return IDS.map((id) => <Lane key={id} id={id} label={<b>{`${id}/${round}`}</b>} />);
}

function Wrapped() {
  const { Schedule, Lane } = useSchedule();
  return (
    <Schedule aria-label="Plan">
      <Lanes Lane={Lane} />
    </Schedule>
  );
}

const first = (host: HTMLElement) => host.querySelector("[data-schedule-headers] [data-row]")?.textContent;

describe("a commit that changes a hundred lanes", () => {
  it("lays the plan out once at the mount", () => {
    const layout = vi.spyOn(SceneView.prototype, "layout");
    render(<Plan />);
    /* The options, the parts' settle and what the bound plot reports. */
    expect(layout.mock.calls.length).toBeLessThan(5);
  });

  it("lays the plan out once for new label elements, and shows them", async () => {
    const { container } = render(<Plan />);
    const layout = vi.spyOn(SceneView.prototype, "layout");
    await act(async () => redraw());
    expect(layout).toHaveBeenCalledTimes(1);
    expect(first(container)).toBe("l0/1");
  });

  it("takes new labels and a new order in one", async () => {
    const { container } = render(<Plan />);
    const layout = vi.spyOn(SceneView.prototype, "layout");
    await act(async () => reorder());
    expect(layout).toHaveBeenCalledTimes(1);
    expect(first(container)).toBe("l99/1");
  });

  it("lays out once where only the lanes' own component renders", async () => {
    const { container } = render(<Wrapped />);
    const layout = vi.spyOn(SceneView.prototype, "layout");
    await act(async () => relabel());
    expect(layout).toHaveBeenCalledTimes(1);
    expect(first(container)).toBe("l0/1");
  });

  it("searches the plan for findings only when a layer changed", () => {
    const data = new SceneData(() => {});
    const lane = data.registerLane({ id: "a", label: "A" });
    data.registerLayer({ kind: "subtasks", data: SUBTASKS, tasks: TASKS });
    data.rebuild();
    vi.mocked(findings.overlaps).mockClear();
    data.updateLane(lane, { id: "a", label: "B" });
    data.rebuild();
    expect(findings.overlaps).not.toHaveBeenCalled();
    expect(data.lanes[0]!.label).toBe("B");
  });
});

const OPTIONS: SceneOptions = {
  laneHeight: 44,
  calendar: [],
  zoomLimits: { min: HOUR, max: 100 * HOUR },
  snap: false,
  intents: ["move"],
  now: null,
  route: "curve",
  attach: "centre",
  ends: "dot",
};

/* The scene bound to a data canvas that counts how often it is wiped, and
   frames run by hand. Eight hours over 800 pixels; the bar from x 200 to 400. */
function bound(tasks = TASKS) {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const wiped = vi.fn();
  const context = (clearRect: () => void) =>
    new Proxy({} as CanvasRenderingContext2D, { get: (_, name) => (name === "clearRect" ? clearRect : () => {}), set: () => true });
  const [dataCanvas, overlayCanvas] = [document.createElement("canvas"), document.createElement("canvas")];
  vi.spyOn(dataCanvas, "getContext").mockReturnValue(context(wiped) as never);
  vi.spyOn(overlayCanvas, "getContext").mockReturnValue(context(() => {}) as never);
  const scene = new ScheduleScene({ domain: [0, 8 * HOUR] });
  scene.registerLane({ id: "l0", label: "Press" });
  const layer = scene.registerLayer({ kind: "subtasks", data: [{ id: "s", task: "a", lane: "l0", from: 2 * HOUR, to: 4 * HOUR }], tasks });
  scene.setOptions(OPTIONS);
  scene.bind(document.createElement("div"), document.createElement("div"), dataCanvas, overlayCanvas);
  scene.resize(800, 200);
  const draw = () => {
    for (const frame of frames.splice(0)) frame(0);
  };
  draw();
  wiped.mockClear();
  return { scene, layer, draw, wiped };
}

const pointer = (type: string, x: number, y = 20) => new PointerEvent(type, { pointerId: 1, pointerType: "mouse", clientX: x, clientY: y, button: 0 });

describe("a pointer that moves what the overlay draws", () => {
  it("hovers a bar that may be moved without drawing the data again", () => {
    const { scene, draw, wiped } = bound();
    scene.pointerMove(pointer("pointermove", 300));
    draw();
    expect(scene.getSnapshot().cursor).toBe("grab");
    expect(wiped).not.toHaveBeenCalled();
  });

  it("drags with the data drawn once, at the start", () => {
    const { scene, draw, wiped } = bound();
    scene.pointerDown(pointer("pointerdown", 300));
    scene.pointerMove(pointer("pointermove", 350));
    draw();
    expect(wiped).toHaveBeenCalledTimes(1);
    const before = scene.getSnapshot();
    scene.pointerMove(pointer("pointermove", 400));
    draw();
    expect(wiped).toHaveBeenCalledTimes(1);
    expect(scene.getSnapshot().ghost!.from).toBe(3 * HOUR);
    expect(scene.getSnapshot().headers).toBe(before.headers);
  });

  it("assesses a ghost once, however often it is asked for", () => {
    const { scene, draw } = bound();
    scene.pointerDown(pointer("pointerdown", 300));
    scene.pointerMove(pointer("pointermove", 350));
    draw();
    vi.mocked(findings.overlaps).mockClear();
    scene.pointerMove(pointer("pointermove", 400));
    draw();
    expect(findings.overlaps).toHaveBeenCalledTimes(1);
  });
});

describe("the colours", () => {
  const probes = (tasks: readonly { id: string; color: string }[]) => {
    const { scene, layer, draw } = bound([...tasks]);
    const read = vi.spyOn(window, "getComputedStyle");
    read.mockClear();
    scene.updateLayer(layer, { kind: "subtasks", data: [{ id: "s", task: "a", lane: "l0", from: 3 * HOUR, to: 5 * HOUR }], tasks: [...tasks] });
    draw();
    return read.mock.calls.length;
  };
  const many = (color: (i: number) => string) => Array.from({ length: 20 }, (_, i) => ({ id: i === 0 ? "a" : `t${i}`, color: color(i) }));

  it("asks for a literal colour once, and for one with a var() every time", () => {
    const none = probes([]);
    expect(probes(many((i) => `rgb(${i}, 0, 0)`))).toBe(none);
    expect(probes(many((i) => `var(--task-${i})`))).toBe(none + 20);
  });
});

describe("a curve's sampled line", () => {
  it("is not needed to tell whether it is in view", () => {
    const path = {
      kind: "curve",
      x1: 10,
      y1: 10,
      x2: 90,
      y2: 50,
      c1x: 50,
      c2x: 50,
      get points(): number[] {
        throw new Error("sampled");
      },
    } as unknown as DependencyPath;
    expect(pathInView(path, 800, 200)).toBe(true);
  });
});
