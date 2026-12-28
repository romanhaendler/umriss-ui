/* The marks of places and findings on the plot: the hatch of a refused lane and
   of blocked time, and the bands a finding lays over the time it concerns.
   Functions over what they are given, like the rest of the drawing. */

import { slotAt, xOf, type Viewport } from "./geometry";
import { successorOf } from "./model";
import { rowAt } from "./rows";
import { WASH, type DrawInput } from "./sceneDraw";

/** The distance between two lines of the hatch, in pixels. */
const REFUSED_HATCH_STEP = 6;

/** Diagonal lines, clipped to a rectangle. */
function hatch(
  ctx: CanvasRenderingContext2D,
  from: number,
  top: number,
  width: number,
  height: number,
  colour: string,
  alpha = 0.35,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(from, top, width, height);
  ctx.clip();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1;
  ctx.beginPath();
  /* One phase for all of the plot, so that two areas side by side are one hatch. */
  for (let x = Math.floor((from - height) / REFUSED_HATCH_STEP) * REFUSED_HATCH_STEP; x < from + width + height; x += REFUSED_HATCH_STEP) {
    ctx.moveTo(x, top + height);
    ctx.lineTo(x + height, top);
  }
  ctx.stroke();
  ctx.restore();
}

/** The lanes a drag in flight may not put its work on: drawn back under a wash
    of the surface, and hatched.

    The hatch is here and on blocked time (`drawBlocked`), and nowhere else on
    the plot. "Not available" is what a hatch says on a plan - a statement about
    a PLACE, not about a bar. No warning colour: a mould that fits one press is nobody's mistake
    (CONTEXT.md, **Refusal**). */
export function drawRefusedLanes(
  ctx: CanvasRenderingContext2D,
  input: DrawInput,
  viewport: Viewport,
  lanes: ReadonlySet<string>,
): void {
  if (lanes.size === 0) return;
  const { width, height } = input.view;
  for (const id of lanes) {
    const slot = slotAt(viewport, id);
    if (slot === null) continue;
    const { top, height: laneHeight } = slot;
    if (top + laneHeight < 0 || top > height) continue;
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = input.colours.surface;
    ctx.fillRect(0, top, width, laneHeight);
    ctx.globalAlpha = 1;
    hatch(ctx, 0, top, width, laneHeight, input.colours.muted);
  }
}

/** A violated dependency whose arrival lies inside a folded group, marked on that
    group's row.

    A line between two strips is a few pixels of a few pixels, and the thing a
    planner must not miss is that this order cannot be delivered on time.
    Folding is a planner tidying the view and must never be a planner hiding a
    finding (ADR-0025), so the row says it the way a lane's own overlap says
    it: the danger tone, at the top, over the time that is short. */
export function drawViolatedInFolds(ctx: CanvasRenderingContext2D, input: DrawInput, viewport: Viewport): void {
  const { data } = input;
  if (data.violatedById.size === 0 || !viewport.rows.rows.some((row) => row.kind === "miniature")) return;
  for (const violated of data.violatedById.values()) {
    const dependency = data.dependencyById.get(violated.dependency);
    const to = dependency === undefined ? undefined : data.subtaskById.get(successorOf(dependency));
    if (to === undefined) continue;
    const slot = slotAt(viewport, to.lane);
    if (slot === null || !slot.miniature) continue;
    const row = rowAt(viewport.rows, slot.top + viewport.scrollY);
    if (row === null) continue;
    /* The time that is missing: from when it had to have arrived to when it
       can. */
    const x0 = xOf(viewport, violated.arrival);
    const x1 = Math.max(x0 + 2, xOf(viewport, violated.arrival + violated.shortBy));
    findingBand(ctx, input, x0, x1, row.top - viewport.scrollY + 1, 3);
  }
}

/** The band a finding lays over the time it concerns. Under forced colours it
    is in the text colour like the work beneath it, so it is dashed - the
    mark says "finding" by its pattern, as a violated dependency's line does. */
function findingBand(ctx: CanvasRenderingContext2D, input: DrawInput, x0: number, x1: number, y: number, height: number): void {
  if (!input.colours.forced) {
    ctx.fillStyle = input.colours.alarm;
    ctx.fillRect(x0, y, x1 - x0, height);
    return;
  }
  ctx.strokeStyle = input.colours.alarm;
  ctx.lineWidth = height;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(x0, y + height / 2);
  ctx.lineTo(x1, y + height / 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** The blocked times: per lane a band of the muted ink under the hatch, behind
    all the work; times that touch or cross are one band, so nothing doubles.
    The hatch says "not available" of a place, as it does on a refused lane -
    here of a place in time, and in ink strong enough to be read on its own.
    Under forced colours both are GrayText on Canvas, and the hatch alone
    carries it. */
export function drawBlocked(ctx: CanvasRenderingContext2D, input: DrawInput): void {
  const byLane = new Map<string, { x0: number; x1: number; y0: number; y1: number }[]>();
  for (const blocked of input.view.shownBlocked()) {
    const rect = input.view.blockedRect(blocked);
    if (rect === null || rect.y1 < 0 || rect.y0 > input.view.height) continue;
    const lane = byLane.get(blocked.lane) ?? [];
    lane.push(rect);
    byLane.set(blocked.lane, lane);
  }
  for (const rects of byLane.values()) {
    rects.sort((a, b) => a.x0 - b.x0);
    const bands = [{ ...rects[0]! }];
    for (const rect of rects) {
      const last = bands.at(-1)!;
      if (rect.x0 <= last.x1) last.x1 = Math.max(last.x1, rect.x1);
      else bands.push({ ...rect });
    }
    for (const { x0: from, x1: to, y0, y1 } of bands) {
      const x0 = Math.max(0, from);
      const x1 = Math.min(input.view.width, to);
      if (x1 <= x0) continue;
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = input.colours.muted;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.globalAlpha = 1;
      hatch(ctx, x0, y0, x1 - x0, y1 - y0, input.colours.muted, 0.75);
    }
  }
}

/** The mark of a finding on a lane - two subtasks overlapping, or a subtask in
    blocked time: a wash of the danger tone over the time it concerns, and a
    band at the top. */
export function drawOverlap(
  ctx: CanvasRenderingContext2D,
  input: DrawInput,
  viewport: Viewport,
  overlap: { readonly lane: string; readonly from: number; readonly to: number },
): void {
  const slot = slotAt(viewport, overlap.lane);
  if (slot === null) return;
  const x0 = xOf(viewport, overlap.from);
  const x1 = Math.max(x0 + 2, xOf(viewport, overlap.to));
  ctx.fillStyle = input.colours.alarm;
  ctx.globalAlpha = WASH;
  ctx.fillRect(x0, slot.top + 1, x1 - x0, Math.max(1, slot.height - 2));
  ctx.globalAlpha = 1;
  findingBand(ctx, input, x0, x1, slot.top + 1, Math.min(3, Math.max(1, slot.height - 1)));
  /* Inside a folded group the mark goes on the ROW as well. Folding is a
     planner tidying the view; it must never be a planner hiding a finding
     (ADR-0025), and a three-pixel strip is not where an alarm can live
     alone. */
  if (slot.miniature) {
    const row = rowAt(viewport.rows, slot.top + viewport.scrollY);
    if (row !== null) findingBand(ctx, input, x0, x1, row.top - viewport.scrollY + 1, 3);
  }
}
