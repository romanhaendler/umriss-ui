/* The outline of the active blocked time and the list of the shown ones, at the
   view: nothing is stroked for one out of view, a folded group's strip gets no
   inverted box, and the list is made once per data and calendar. */

import { describe, expect, it } from "vitest";
import { HOUR } from "@umriss-ui/charts";
import { drawOverlay, type DrawInput } from "../src/sceneDraw";
import { drawBlocked } from "../src/sceneMarks";
import { SceneData } from "../src/sceneData";
import { SceneView } from "../src/sceneView";

const BLOCKED = { id: "b", lane: "press", from: 2 * HOUR, to: 4 * HOUR };

function setup(domain: [number, number], collapsed: boolean) {
  const data = new SceneData(() => {});
  data.registerGroup({ id: "g", label: "Group" });
  data.registerLane({ id: "press", label: "Press", parent: "g" });
  data.registerLane({ id: "paint", label: "Paint", parent: "g" });
  /* Enough lanes that a folded group's strips are at their thinnest. */
  for (let i = 0; i < 12; i++) data.registerLane({ id: `more-${i}`, label: "More", parent: "g" });
  data.registerLayer({ kind: "blocked", data: [BLOCKED] });
  data.rebuild();
  const view = new SceneView(data);
  view.width = 800;
  view.height = 200;
  view.domain = domain;
  view.collapsed = new Set(collapsed ? ["g"] : []);
  view.layout();
  return { data, view };
}

function outline(domain: [number, number], collapsed = false) {
  const { data, view } = setup(domain, collapsed);
  const strokes: number[][] = [];
  const ctx = { strokeRect: (...args: number[]) => strokes.push(args) } as unknown as CanvasRenderingContext2D;
  drawOverlay(ctx, { data, view, ghost: null, hover: { kind: "blocked", blocked: BLOCKED }, colours: { active: "red" } } as unknown as DrawInput);
  return strokes;
}

describe("the outline of the active blocked time", () => {
  it("lies inside its lane", () => {
    expect(outline([0, 8 * HOUR])).toHaveLength(1);
  });

  it.each<[string, [number, number]]>([["before", [5 * HOUR, 13 * HOUR]], ["after", [-8 * HOUR, 0]]])("is not drawn for one %s the view", (_, domain) => {
    expect(outline(domain)).toEqual([]);
  });

  it("is not inverted in a folded group's strip", () => {
    const [stroke] = outline([0, 8 * HOUR], true);
    expect(stroke![3]).toBeGreaterThan(0);
  });
});

describe("the shown blocked times", () => {
  it("are made once, until the data or the calendar changes", () => {
    const { data, view } = setup([0, 8 * HOUR], false);
    const first = view.shownBlocked();
    view.hitAt(300, 30);
    expect(view.shownBlocked()).toBe(first);
    view.setOptions({ ...view.options, calendar: [{ from: 0, to: 3 * HOUR }] });
    expect(view.shownBlocked()).not.toBe(first);
    const withCalendar = view.shownBlocked();
    data.registerLayer({ kind: "blocked", data: [{ ...BLOCKED, id: "c" }] });
    data.rebuild();
    expect(view.shownBlocked()).not.toBe(withCalendar);
    expect(view.shownBlocked()).toHaveLength(2);
  });
});

describe("a blocked time the calendar removes, or that ends before it starts", () => {
  it.each([
    ["at night", { from: 23 * HOUR, to: 27 * HOUR }],
    ["reversed", { from: 12 * HOUR, to: 8 * HOUR }],
  ])("is not hatched: %s", (_, times) => {
    const { data, view } = setup([6 * HOUR, 46 * HOUR], false);
    view.setOptions({ ...view.options, calendar: [{ from: 6 * HOUR, to: 22 * HOUR }, { from: 30 * HOUR, to: 46 * HOUR }] });
    data.registerLayer({ kind: "blocked", data: [{ id: "n", lane: "paint", ...times }, { id: "day", lane: "press", from: 14 * HOUR, to: 16 * HOUR }] });
    data.rebuild();
    view.layout();
    const filled: unknown[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (target, name) => (name === "fillRect" ? (...args: number[]) => filled.push(args) : (target[name as string] ??= () => {})),
      set: (target, name, value) => ((target[name as string] = value), true),
    }) as unknown as CanvasRenderingContext2D;
    drawBlocked(ctx, { data, view, colours: { muted: "gray" } } as unknown as DrawInput);
    /* Only the block in working time: the fixture's own, from 2 to 4, is at night too. */
    expect(filled).toHaveLength(1);
  });
});
