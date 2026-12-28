/* Where things lie on the plot: subtask boxes, dependency paths, and what a
   pointer at a point hits.

   Every horizontal position goes through the scale (ADR-0001) from WORKING
   time: a wall-clock instant is mapped through the calendar first, and one in
   removed time lands on the seam it collapses onto. Positions are rounded to
   whole pixels, so a fill and the hairline beside it meet on the same pixel
   instead of blending into a colour of their own - the measure against the
   charts' non-reproducible pictures (docs/testing.md, Known open).

   Free of the DOM and of the canvas. */

import { toWorkingTimeClamped, type CalendarInput, type Scale } from "@umriss-ui/charts";
import { resolveAppearance } from "./appearance";
import { laneAtY, slotOf, type Rows, type Slot } from "./rows";
import {
  arrival,
  departure,
  occupied,
  endMarksOf,
  type Milestone,
  type Subtask,
  type Dependency,
  type DependencyAttachment,
  type DependencyEnds,
  type DependencyRoute,
} from "./model";

/** What the geometry needs to know about the view. */
export interface Viewport {
  /** Working time → pixel, across the plot's width. */
  readonly scale: Scale;
  readonly calendar: CalendarInput;
  /** How far the lanes are scrolled up, in pixels. */
  readonly scrollY: number;
  /** What is laid out from top to bottom, and where every lane sits in it
      (`rows.ts`). Every y in the package comes from here: the multiplication
      of a lane index by a lane height is gone, because a folded group is one
      row and its lanes are strips inside it (ADR-0025). */
  readonly rows: Rows;
  /** How much larger than the default the root font size is; marks grow by it. */
  readonly fontScale?: number;
}

/** Distance of a bar from the edges of its lane, before any offset. */
export const BAR_INSET = 6;
/** How wide the cap of a fixed bar is and how far it sits in from the bar's
    end and edges. They stand here rather than with the drawing because the
    LABEL has to know them too: a mark and a word must not share a place. */
export const CAP = 3;
export const CAP_INSET = 2;
/** How far each level of overlap moves a bar down, and the deepest level that
    still moves it: the bar is made short enough that the deepest one stays in
    its lane. */
export const DEPTH_STEP = 3;
export const MAX_DEPTH = 3;

/** A subtask as drawn: its three parts along x, its bar along y. */
export interface SubtaskBox {
  readonly subtask: Subtask;
  /** Whether it is drawn as a strip inside a folded group. */
  readonly miniature: boolean;
  /** How many earlier subtasks it covers on its lane - its offset level. */
  readonly depth: number;
  readonly y: number;
  readonly height: number;
  /** Start of the lead-in, start and end of the main time, end of the lead-out. */
  readonly outerFrom: number;
  readonly mainFrom: number;
  readonly mainTo: number;
  readonly outerTo: number;
}

/** A wall-clock instant on the axis. A calendar has no place for an infinite
    one, a blocked time's open end: it stands at the calendar's own end. */
export function axisTime(instant: number, calendar: Viewport["calendar"]): number {
  const at = toWorkingTimeClamped(instant, calendar);
  return Number.isNaN(at) ? toWorkingTimeClamped(Math.sign(instant) * Number.MAX_VALUE, calendar) : at;
}

/** The pixel of a wall-clock instant. */
export function xOf(view: Viewport, instant: number): number {
  return Math.round(view.scale.toPx(axisTime(instant, view.calendar)));
}

/** Where a lane is drawn on the plot, scroll included - its own row, or its
    strip inside a folded group. Null for a lane this plot does not have. */
export function slotAt(view: Viewport, lane: string): Slot | null {
  const slot = slotOf(view.rows, lane);
  return slot === null ? null : { ...slot, top: slot.top - view.scrollY };
}

/** Where a milestone's diamond stands: its centre and half its width. Null on
    a lane this plot does not have. In a folded group's strip it is as small
    as the strip lets it be. */
export function milestoneMark(view: Viewport, milestone: Milestone): { x: number; y: number; half: number } | null {
  const slot = slotAt(view, milestone.lane);
  if (slot === null) return null;
  return { x: xOf(view, milestone.at), y: slot.top + slot.height / 2, half: Math.max(2, Math.min(7 * (view.fontScale ?? 1), slot.height * 0.3)) };
}

/** The lane under a y, or null off every lane - a group's head and the inset
    of a miniature are both "no lane". */
export function laneAt(view: Viewport, y: number): string | null {
  return laneAtY(view.rows, y + view.scrollY);
}

export function subtaskBox(view: Viewport, subtask: Subtask, slot: Slot, depth: number): SubtaskBox {
  /* Per SLOT, not per lane height: a strip inside a folded group is
     a few pixels tall, and a bar on it has to be too. */
  const inset = slot.miniature ? 0 : BAR_INSET;
  const offset = slot.miniature ? 0 : MAX_DEPTH * DEPTH_STEP;
  const height = Math.max(slot.miniature ? 1 : 4, slot.height - 2 * inset - offset);
  /* Depth 0 sits centred in its lane; each level below moves down by a step. */
  const top = slot.top - view.scrollY + Math.floor((slot.height - height) / 2);
  const outer = occupied(subtask);
  return {
    subtask,
    miniature: slot.miniature,
    depth,
    y: top + (slot.miniature ? 0 : Math.min(depth, MAX_DEPTH) * DEPTH_STEP),
    height,
    outerFrom: xOf(view, outer.from),
    mainFrom: xOf(view, subtask.from),
    mainTo: xOf(view, subtask.to),
    outerTo: xOf(view, outer.to),
  };
}

/** The part of a subtask a point hits, or null. A bar narrower than a few
    pixels is widened for the pointer, or a short subtask could not be hit. */
export function partAt(box: SubtaskBox, x: number, y: number): "leadIn" | "main" | "leadOut" | null {
  if (y < box.y || y > box.y + box.height) return null;
  /* A bar that ends before it starts is drawn as a hairline at its start, and
     is pointed at like any other sliver. */
  const end = Math.max(box.outerFrom, box.outerTo);
  const slack = Math.max(0, (6 - (end - box.outerFrom)) / 2);
  if (x < box.outerFrom - slack || x > end + slack) return null;
  if (x < box.mainFrom) return "leadIn";
  if (x > box.mainTo) return "leadOut";
  return "main";
}

/** Which edge of the main time a point is on, within `reach` pixels. With
    `movable`, a press on the bar itself reaches no further than a third of it,
    so that a short bar keeps its middle for the move. */
export function edgeAt(box: SubtaskBox, x: number, y: number, movable = false, reach = 5): "from" | "to" | null {
  if (y < box.y || y > box.y + box.height) return null;
  if (movable && x > box.mainFrom && x < box.mainTo) reach = Math.min(reach, (box.mainTo - box.mainFrom) / 3);
  const toFrom = Math.abs(x - box.mainFrom);
  const toTo = Math.abs(x - box.mainTo);
  if (Math.min(toFrom, toTo) > reach) return null;
  /* On a bar narrower than both reaches, the nearer edge wins. */
  return toFrom <= toTo ? "from" : "to";
}

/** Whether any part of a subtask's box lies within the plot. */
export function inView(box: SubtaskBox, plotWidth: number, plotHeight: number): boolean {
  return box.outerTo >= 0 && box.outerFrom <= plotWidth && box.y + box.height >= 0 && box.y <= plotHeight;
}

/** Whether a dependency's drawn line, with its ends and stroke, touches the
    plot. It is the box around the whole route, so a route that crosses the plot
    with both ends outside it is in. */
export function pathInView(path: DependencyPath, plotWidth: number, plotHeight: number): boolean {
  const reach = 8;
  let x0 = Math.min(path.x1, path.x2, path.c1x, path.c2x);
  let x1 = Math.max(path.x1, path.x2, path.c1x, path.c2x);
  let y0 = Math.min(path.y1, path.y2);
  let y1 = Math.max(path.y1, path.y2);
  /* A curve lies within its ends and control points, taken above, and its line
     is sampled only for the hit. */
  const points = path.kind === "curve" ? [] : path.points;
  for (let i = 0; i + 1 < points.length; i += 2) {
    x0 = Math.min(x0, path.points[i]!);
    x1 = Math.max(x1, path.points[i]!);
    y0 = Math.min(y0, path.points[i + 1]!);
    y1 = Math.max(y1, path.points[i + 1]!);
  }
  return x1 >= -reach && x0 <= plotWidth + reach && y1 >= -reach && y0 <= plotHeight + reach;
}

/** The narrowest bar that still gets a label.

    Measured, not guessed: at the type size the labels are set in, a 47-pixel
    bar showed "A-…" - a letter and an ellipsis, which says less than nothing
    and costs a reader a glance. Sixty-four pixels hold about seven characters,
    which is an order number. Below that the bar stays silent, and the tooltip
    answers instead. */
export const MIN_LABEL_WIDTH = 64;

/** How high the line of a bar's label is, in pixels at the default font size. */
export const LABEL_LINE = 12;

/** How far the progress rail sits in from the bar's bottom edge, in pixels. */
export const RAIL_INSET = 2;

/** How high the progress rail of a bar is. */
export function railHeight(barHeight: number): number {
  return Math.min(4, Math.max(2, Math.round(barHeight / 6)));
}

/** Where a bar's label lies, or null where there is no room for one.

    The label belongs to the main time - the lead-in is not the work - and to the
    VISIBLE part of it: a bar that began before the view keeps its label at the
    view's edge, the way the day band keeps its date.

    A word lies on nothing: it takes the first stretch of that part, wide enough
    to read, that is free of `marks` - the milestones of the bar's lane - and of
    `above`, the bars of its lane drawn over it, lead-in and lead-out
    included. */
export function barLabelBox(
  box: SubtaskBox,
  plotWidth: number,
  marks: readonly { readonly x: number; readonly half: number }[] = [],
  above: readonly SubtaskBox[] = [],
  line = LABEL_LINE,
): { x: number; width: number; y: number; height: number } | null {
  /* A strip of a miniature carries no word at all: three pixels of height
     hold no text, and a label floating over a folded group would name work
     the reader cannot see the shape of. */
  if (box.miniature) return null;
  /* A label stands above the rail, whole or not at all. */
  const height = box.height - (!Number.isFinite(box.subtask.progress) ? 0 : railHeight(box.height) + RAIL_INSET);
  if (height < line) return null;
  /* Fixed work is capped at both ends, and a word must not lie on a mark - the
     hatch across a bar's face was taken away for exactly that reason. So the
     label of a capped bar begins after its cap and stops before the other
     one. */
  const capped = resolveAppearance(box.subtask.appearance).fixed ? CAP_INSET + CAP + 1 : 0;
  let x = Math.max(box.mainFrom + capped, 0);
  let end = Math.min(box.mainTo - capped, plotWidth);
  const taken = [
    /* A mark with its ring of one pixel; the label's padding is the gap. */
    ...marks.map((mark) => [mark.x - mark.half - 1, mark.x + mark.half + 1] as const),
    ...above.map((other) => [other.outerFrom, other.outerTo] as const),
  ].sort((a, b) => a[0] - b[0]);
  for (const [from, to] of taken) {
    if (to <= x) continue;
    if (from - x >= MIN_LABEL_WIDTH) {
      end = Math.min(end, from);
      break;
    }
    x = to;
  }
  const width = end - x;
  if (width < MIN_LABEL_WIDTH) return null;
  /* No appearance takes from the height: muted work says it in saturation. */
  return { x, width, y: box.y, height };
}

/** How the dependencies of a schedule are drawn, where a dependency does not say
    otherwise. */
export interface DependencyStyle {
  readonly route: DependencyRoute;
  readonly attach: DependencyAttachment;
  readonly ends: DependencyEnds;
}

/** A dependency as drawn: its two ends, the shape between them, and the polyline
    it is hit along - the same line that is drawn. */
export interface DependencyPath {
  readonly dependency: Dependency;
  readonly kind: DependencyRoute;
  /** Whether its ends are marked: a dot and an arrowhead. */
  readonly ends: DependencyEnds;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  /** The two control points of the cubic curve; only a curve has them. */
  readonly c1x: number;
  readonly c2x: number;
  /** The drawn line as a polyline, for the hit. */
  readonly points: readonly number[];
}

/** How far an orthogonal route runs straight out of its bar before it turns. */
const STUB = 10;

/** The y of an end, by the attach: the middle of the bar, or the edge facing
    the other stop. Both ends ask the same question - does the other one lie
    below me? - so a line between two lanes leaves the lower edge of the upper
    bar and meets the upper edge of the lower one. Within one lane there is no
    nearer edge, so both anchors mean the middle: a move that changes nothing
    but time stays in its lane.

    The edge is a pixel INSIDE the bar, not the boundary itself. A bar drawn
    from `y` over `height` fills the rows `y … y + height - 1`, and a line
    centred on `y + height` lies entirely below the last of them - which reads
    as a hairline gap between the line and the bar it leaves. */
function attachY(attach: DependencyAttachment, box: SubtaskBox, other: SubtaskBox): number {
  const middle = Math.round(box.y + box.height / 2);
  /* Slots' tops rather than lane indices: a bar inside a folded group and one
     on a lane below it are still "the other lies below me", and a lane index
     could not say so, as the two are not both rows. */
  if (attach === "centre" || other.y === box.y) return middle;
  return Math.round(other.y > box.y ? box.y + box.height - 1 : box.y + 1);
}

export function dependencyPath(
  view: Viewport,
  dependency: Dependency,
  from: SubtaskBox,
  to: SubtaskBox,
  style: DependencyStyle,
): DependencyPath {
  const route = dependency.route ?? style.route;
  const attach = dependency.attach ?? style.attach;
  const ends = endMarksOf(dependency) ?? style.ends;
  const x1 = xOf(view, departure(dependency, from.subtask));
  const x2 = xOf(view, arrival(dependency, to.subtask));
  const y1 = attachY(attach, from, to);
  const y2 = attachY(attach, to, from);

  if (route === "straight") {
    return { dependency, kind: route, ends, x1, y1, x2, y2, c1x: x1, c2x: x2, points: [x1, y1, x2, y2] };
  }

  if (route === "orthogonal") {
    /* Out of the bar, across, and in again. The turn lies halfway between the
       stub and the arrival, so two dependencies of neighbouring stops do not
       share a vertical. */
    const out = x1 + STUB;
    const turn = y1 === y2 ? out : Math.round((out + x2) / 2);
    const points = y1 === y2 ? [x1, y1, x2, y2] : [x1, y1, turn, y1, turn, y2, x2, y2];
    return { dependency, kind: route, ends, x1, y1, x2, y2, c1x: x1, c2x: x2, points };
  }

  /* A curve that leaves forwards and arrives forwards, even where the arrival
     lies before the departure - a violated dependency then loops back, which is the
     picture of what it is. */
  const bend = Math.max(14, Math.abs(x2 - x1) / 2);
  const c1x = x1 + bend;
  const c2x = x2 - bend;
  return new Curve(dependency, ends, x1, y1, x2, y2, c1x, c2x);
}

/** A curve's path. A class and not a literal with a getter, which is several
    times slower to make. */
class Curve implements DependencyPath {
  readonly kind = "curve";
  private sampled: number[] | null = null;

  constructor(
    readonly dependency: Dependency,
    readonly ends: DependencyEnds,
    readonly x1: number,
    readonly y1: number,
    readonly x2: number,
    readonly y2: number,
    readonly c1x: number,
    readonly c2x: number,
  ) {}

  /** Sampled when first read: every layout makes all paths, only a hit reads them. */
  get points(): number[] {
    if (this.sampled !== null) return this.sampled;
    const { x1, y1, x2, y2, c1x, c2x } = this;
    const points: number[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const u = 1 - t;
      points.push(
        u * u * u * x1 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x2,
        u * u * u * y1 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y2,
      );
    }
    return (this.sampled = points);
  }
}

/** Distance from a point to a dependency's curve, in pixels. */
export function distanceTo(path: DependencyPath, x: number, y: number): number {
  let best = Infinity;
  const p = path.points;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i]!;
    const ay = p[i + 1]!;
    const bx = p[i + 2]!;
    const by = p[i + 3]!;
    const dx = bx - ax;
    const dy = by - ay;
    const length = dx * dx + dy * dy;
    const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length));
    best = Math.min(best, Math.hypot(x - (ax + t * dx), y - (ay + t * dy)));
  }
  return best;
}
