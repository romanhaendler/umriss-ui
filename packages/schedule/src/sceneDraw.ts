/* Drawing: the two canvases of a schedule.

   The data canvas carries the grid, the layers in their registration order,
   the overlaps and the selection; the overlay carries hover and the ghost.
   Functions over what they are given - no state of their own, no access to the
   pointer - so that what is drawn follows from the data, the view and the
   interaction state and from nothing else. */

import { resolveColours } from "@umriss-ui/charts";
import type { ViolatedDependency, Overlap } from "./findings";
import {
  CAP,
  CAP_INSET,
  inView,
  pathInView,
  milestoneMark,
  subtaskBox,
  dependencyPath,
  type SubtaskBox,
  type DependencyPath,
  type Viewport,
  railHeight,
  RAIL_INSET,
} from "./geometry";
import { resolveAppearance, type ResolvedAppearance } from "./appearance";
import { slotOf } from "./rows";
import { predecessorOf, successorOf, type Milestone, type Subtask } from "./model";
import type { SceneData } from "./sceneData";
import { drawBlocked, drawOverlap, drawRefusedLanes, drawViolatedInFolds } from "./sceneMarks";
import type { ScheduleHit, SceneView } from "./sceneView";

const TOKENS = {
  line: "var(--u-hairline)",
  lineStrong: "var(--u-hairline-strong)",
  text: "var(--u-color-text)",
  muted: "var(--u-color-text-muted)",
  alarm: "var(--u-color-danger)",
  surface: "var(--u-color-surface)",
  /* The active subtask's mark - drawn in a colour of its own only under
     forced colours; outside them it is the hover's wash (`drawHover`). */
  active: "var(--u-color-accent)",
  now: "var(--u-color-accent)",
  /* What text and marks take ON a filled bar - the same token the bar labels
     use in CSS, so a cap and the label beside it are one colour. */
  onAccent: "var(--u-color-on-accent)",
} as const;

export type Colours = Record<keyof typeof TOKENS, string> & {
  readonly tasks: ReadonlyMap<string, string>;
  /** The page is in forced colours: every colour above is a system colour. */
  readonly forced: boolean;
};

/* Under forced colours - the Windows contrast mode - the browser repaints the
   page around the plot and none of its pixels, so the plot paints itself in
   the system colours the page now wears, as the charts do: the work in the text colour whatever its task's
   colour - lane and label tell the tasks apart - and lines in GrayText. The
   selection colour is the active subtask's alone: the
   findings take the text colour and say what they are by a dash, and the
   present steps back to GrayText. A system colour an author names is kept
   under forced colours, so the probe reads these back as they are. */
const FORCED: Record<keyof typeof TOKENS, string> = {
  line: "GrayText",
  lineStrong: "CanvasText",
  text: "CanvasText",
  muted: "GrayText",
  alarm: "CanvasText",
  surface: "Canvas",
  active: "Highlight",
  now: "GrayText",
  onAccent: "Canvas",
};

/** The colours the canvas names, before they are resolved: the tokens, or
    the system colours under forced colours. */
export const canvasTokens = (forced: boolean): Readonly<Record<keyof typeof TOKENS, string>> => (forced ? FORCED : TOKENS);

const forcedColours = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(forced-colors: active)").matches;

/** A colour whose value can change with no change of its text or of the theme. */
const FOLLOWS_THE_PAGE = /var\(|currentcolor/i;

/** The tokens and the task colours, resolved to values a canvas can draw.
    `painted` holds the literal colours already asked, which are not asked again. */
export function resolveSceneColours(root: Element, data: SceneData, painted: Map<string, string>): Colours {
  const forced = forcedColours();
  const paintOf = (task: { color: string }) => (forced ? FORCED.text : task.color);
  const taskColours: Record<string, string> = {};
  for (const task of data.tasks.values()) {
    const text = paintOf(task);
    /* Keyed apart from the tokens' names. */
    if (!painted.has(text)) taskColours[`task:${text}`] = text;
  }
  const resolved: Record<string, string> = resolveColours<string>(root, { ...canvasTokens(forced), ...taskColours });
  for (const [key, text] of Object.entries(taskColours)) if (!FOLLOWS_THE_PAGE.test(text)) painted.set(text, resolved[key]!);
  const tasks = new Map<string, string>();
  for (const task of data.tasks.values()) {
    const text = paintOf(task);
    tasks.set(task.id, painted.get(text) ?? resolved[`task:${text}`] ?? task.color);
  }
  return {
    line: resolved.line!,
    lineStrong: resolved.lineStrong!,
    text: resolved.text!,
    muted: resolved.muted!,
    alarm: resolved.alarm!,
    surface: resolved.surface!,
    active: resolved.active!,
    now: resolved.now!,
    onAccent: resolved.onAccent!,
    tasks,
    forced,
  };
}

/** Whether two resolutions paint the same. */
export function sameColours(a: Colours, b: Colours): boolean {
  if (a.forced !== b.forced || a.tasks.size !== b.tasks.size) return false;
  for (const [task, colour] of b.tasks) if (a.tasks.get(task) !== colour) return false;
  return (Object.keys(TOKENS) as (keyof typeof TOKENS)[]).every((name) => a[name] === b[name]);
}

/** The three channels of a resolved colour, or null where it is not one the
    theme resolved - the canvas gets values like "rgb(37, 99, 235)" back, and
    two places here have to take them apart. */
function channels(colour: string): [number, number, number] | null {
  const parts = colour.match(/[\d.]+/g);
  if (parts === null || parts.length < 3) return null;
  return [Number(parts[0]), Number(parts[1]), Number(parts[2])];
}

/** The sRGB relative luminance of a resolved colour, 0 to 1. */
function luminance(colour: string): number {
  const rgb = channels(colour);
  return rgb === null ? 0 : luminanceOf(linear(rgb));
}

/** The channels of an sRGB colour in linear light, 0 to 1. */
function linear(rgb: readonly [number, number, number]): [number, number, number] {
  return rgb.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
}

/** The relative luminance of channels already in linear light - `luminance`
    for a colour that has been taken apart. */
function luminanceOf([r, g, b]: readonly [number, number, number]): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The contrast ratio between two resolved colours, 1 to 21 - the measure
    WCAG defines, used here to CHOOSE between two candidates rather than to
    judge either of them. */
function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Sizes a canvas to the plot at the device's pixel ratio and clears it. */
export function prepareCanvas(canvas: HTMLCanvasElement | null, width: number, height: number): CanvasRenderingContext2D | null {
  if (canvas === null) return null;
  const ratio = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const w = Math.round(width * ratio);
  const h = Math.round(height * ratio);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx === null) return null;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return ctx;
}

/** A drag in flight, as drawing needs it. */
export interface GhostDrawing {
  readonly ghost: Subtask;
  /** The subtask the drag holds; null for work dragged in. */
  readonly held: string | null;
  readonly overlaps: readonly Overlap[];
  readonly violated: readonly ViolatedDependency[];
  /** The lanes this work may not go to, for the whole run of the gesture. */
  readonly refusedLanes: ReadonlySet<string>;
  /** The pointer, while it stands on a refused lane and the ghost therefore
      is not following it; null otherwise. */
  readonly tether: { readonly x: number; readonly y: number } | null;
}

export interface DrawInput extends SelectionColouring {
  readonly data: SceneData;
  readonly view: SceneView;
  readonly colours: Colours;
  readonly bands: {
    readonly days: readonly { x: number; line: boolean }[];
    readonly months: readonly { x: number }[];
    readonly ticks: readonly { x: number; line: boolean }[];
    readonly seams: readonly number[];
  };
  readonly hover: ScheduleHit;
  readonly ghost: GhostDrawing | null;
}

/** How much of the held bar stays while its ghost is out. */
const HELD_ALPHA = 0.35;

function outlineHeld(ctx: CanvasRenderingContext2D, input: DrawInput, box: SubtaskBox): void {
  if (box.miniature || !inView(box, input.view.width, input.view.height)) return;
  ctx.strokeStyle = workColour(input.colours, input, box.subtask.task, box.subtask.id);
  ctx.lineWidth = 1;
  ctx.strokeRect(box.outerFrom + 0.5, box.y + 0.5, Math.max(1, box.outerTo - box.outerFrom - 1), box.height - 1);
}

export function drawData(ctx: CanvasRenderingContext2D, input: DrawInput): void {
  const { data, view } = input;
  const viewport = view.viewport();
  drawGrid(ctx, input, viewport);
  drawBlocked(ctx, input);
  /* Where each lane has a bar end. */
  const ends = new Set(view.boxes.map((box) => `${box.outerTo} ${box.subtask.lane}`));
  drawNow(ctx, input);
  for (const layer of data.layers) {
    if (layer.kind === "blocked" || layer.kind === "milestones") continue;
    const own = new Set<unknown>(layer.data);
    if (layer.kind === "dependencies") {
      for (const path of view.paths) if (own.has(path.dependency) && pathInView(path, view.width, view.height)) drawDependency(ctx, input, path, false);
    } else {
      for (const box of view.boxes) {
        if (!own.has(box.subtask)) continue;
        const held = box.subtask.id === input.ghost?.held;
        drawSubtask(ctx, input, box, held ? HELD_ALPHA : 1, ends.has(`${box.outerFrom} ${box.subtask.lane}`));
        /* Faded it answers "where is it now" with the ghost; its outline still says where it was. */
        if (held) outlineHeld(ctx, input, box);
      }
    }
  }
  for (const overlap of data.overlaps) drawOverlap(ctx, input, viewport, overlap);
  for (const found of data.inBlocked) drawOverlap(ctx, input, viewport, found);
  drawViolatedInFolds(ctx, input, viewport);
  /* Above the work, whatever the order of the layers: a bar beside its
     successor must not hide which way a dependency runs. */
  for (const path of view.paths) if (pathInView(path, view.width, view.height)) drawArrow(ctx, input, path);
  for (const milestone of data.milestones) drawMilestone(ctx, input, viewport, milestone, false);
  drawSelection(ctx, input);
}

export function drawOverlay(ctx: CanvasRenderingContext2D, input: DrawInput): void {
  const { view, hover } = input;
  const viewport = view.viewport();
  if (input.ghost === null) {
    if (hover.kind === "subtask") {
      const box = view.boxById.get(hover.subtask.id);
      if (box !== undefined) drawHover(ctx, input, box);
    } else if (hover.kind === "dependency") {
      const path = view.paths.find((p) => p.dependency === hover.dependency);
      if (path !== undefined) drawDependency(ctx, input, path, true);
    } else if (hover.kind === "milestone") {
      drawMilestone(ctx, input, viewport, hover.milestone, true);
    } else if (hover.kind === "blocked") {
      /* Outlined inside its lane, clear of the plot's focus ring; the hatch stays as it is. */
      const rect = view.blockedRect(hover.blocked);
      const x0 = rect === null ? 0 : Math.max(0, rect.x0);
      const x1 = rect === null ? 0 : Math.min(view.width, rect.x1);
      if (rect !== null && x1 > x0) {
        /* A folded group's strip leaves no room for the whole inset. */
        const inset = Math.min(3, (rect.y1 - rect.y0 - 1) / 2);
        ctx.strokeStyle = input.colours.active;
        ctx.lineWidth = 2;
        ctx.strokeRect(x0 + 3, rect.y0 + inset, Math.max(1, x1 - x0 - 6), rect.y1 - rect.y0 - 2 * inset);
      }
    }
    return;
  }
  const drag = input.ghost;
  const { ghost, overlaps, violated } = drag;
  /* Under everything the drag draws: the lanes this work may not go to are a
     property of the plot while the gesture runs, not of the ghost. */
  drawRefusedLanes(ctx, input, viewport, drag.refusedLanes);
  const box = ghostBox(viewport, ghost);
  if (box === null) return;
  for (const overlap of overlaps) drawOverlap(ctx, input, viewport, overlap);
  const violatedIds = new Set(violated.map((l) => l.dependency));
  for (const dependency of input.data.dependencies) {
    if (predecessorOf(dependency) !== ghost.id && successorOf(dependency) !== ghost.id) continue;
    const other = view.boxById.get(predecessorOf(dependency) === ghost.id ? successorOf(dependency) : predecessorOf(dependency));
    if (other === undefined) continue;
    const path =
      predecessorOf(dependency) === ghost.id
        ? dependencyPath(viewport, dependency, box, other, view.options)
        : dependencyPath(viewport, dependency, other, box, view.options);
    drawDependency(ctx, input, path, true, violatedIds.has(dependency.id));
  }
  /* What is being dragged is what the planner works with right now: the ghost
     in full colour, whatever the selection greys - its dependencies stay as
     the selection draws them. */
  drawSubtask(ctx, { ...input, selectedTask: null }, box, 0.55);
  ctx.strokeStyle = input.colours.text;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 2]);
  ctx.strokeRect(box.outerFrom + 0.5, box.y + 0.5, Math.max(1, box.outerTo - box.outerFrom - 1), box.height - 1);
  ctx.setLineDash([]);
  if (drag.tether !== null) drawTether(ctx, input, box, drag.tether);
}

/** The line from the held ghost to the pointer it is not following: a hairline,
    dashed, from the nearest point of the ghost's box. Without it a ghost that
    has stopped moving reads as one that is stuck; with it, a planner sees that
    it is being held, and by what. */
function drawTether(
  ctx: CanvasRenderingContext2D,
  input: DrawInput,
  box: SubtaskBox,
  pointer: { readonly x: number; readonly y: number },
): void {
  const x = Math.max(box.outerFrom, Math.min(box.outerTo, pointer.x));
  const y = Math.max(box.y, Math.min(box.y + box.height, pointer.y));
  if (Math.hypot(pointer.x - x, pointer.y - y) < 2) return;
  ctx.strokeStyle = input.colours.text;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  ctx.moveTo(x + 0.5, y + 0.5);
  ctx.lineTo(pointer.x + 0.5, pointer.y + 0.5);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Where the ghost is drawn: on its lane, without an offset. */
export function ghostBox(viewport: Viewport, ghost: Subtask): SubtaskBox | null {
  const slot = slotOf(viewport.rows, ghost.lane);
  return slot === null ? null : subtaskBox(viewport, ghost, slot, 0);
}

function drawGrid(ctx: CanvasRenderingContext2D, input: DrawInput, viewport: Viewport): void {
  const { view, colours, bands } = input;
  const { width, height } = view;
  ctx.lineWidth = 1;
  ctx.strokeStyle = colours.line;
  ctx.beginPath();
  /* A line at the plot's very edge would double the header column's. */
  for (const tick of bands.ticks) {
    if (!tick.line || tick.x <= 0) continue;
    ctx.moveTo(tick.x + 0.5, 0);
    ctx.lineTo(tick.x + 0.5, height);
  }
  /* One line under every row - a lane's, a group's head, a miniature's. */
  for (const row of viewport.rows.rows) {
    const y = row.top + row.height - viewport.scrollY - 0.5;
    if (y < 0 || y > height) continue;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  /* Inside a folded group, a hairline where one inner group ends and the next
     begins: a miniature is the plan at a smaller scale, and the structure is
     part of the plan. */
  const strips = [...viewport.rows.slots.values()].filter((slot) => slot.miniature).sort((a, b) => a.top - b.top);
  strips.forEach((slot, i) => {
    const next = strips[i + 1];
    if (next === undefined || next.top !== slot.top + slot.height || next.group === slot.group) return;
    const y = slot.top + slot.height - viewport.scrollY - 0.5;
    if (y < 0 || y > height) return;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  });
  ctx.stroke();
  ctx.strokeStyle = colours.lineStrong;
  ctx.beginPath();
  for (const day of [...bands.days.filter((day) => day.line), ...bands.months]) {
    if (day.x <= 0) continue;
    ctx.moveTo(day.x + 0.5, 0);
    ctx.lineTo(day.x + 0.5, height);
  }
  ctx.stroke();
  /* A seam of the working calendar: time was taken out here, and the plot
     says so as the axis does - where the days are wide enough to tell them
     apart (`gridLines`), and never over months. */
  if (bands.seams.length > 0) {
    ctx.strokeStyle = colours.muted;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    for (const x of bands.seams) {
      if (x <= 0) continue;
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/* The present, across the lanes: above the grid, beneath the work - a subtask
   that runs now is in front of the line, not crossed out by it. */
function drawNow(ctx: CanvasRenderingContext2D, input: DrawInput): void {
  const x = input.view.nowX();
  if (x === null) return;
  ctx.fillStyle = input.colours.now;
  ctx.fillRect(x, 0, 2, input.view.height);
}

/** A bar on a strip of a **Miniature**: the main time in the task's colour,
    the lead-in and the lead-out faint, and nothing else.

    Nothing else on purpose. A folded group is a change of SCALE and not a
    second kind of picture, and at three or four pixels an appearance, a label
    or a progress rail would be a mark nobody can read - or worse, one somebody
    misreads. What a strip promises is where the work is and whose it is; the
    rest is what unfolding is for (ADR-0025). */
function drawStrip(ctx: CanvasRenderingContext2D, input: DrawInput, box: SubtaskBox, alpha: number): void {
  const colour = workColour(input.colours, input, box.subtask.task, box.subtask.id);
  ctx.fillStyle = colour;
  for (const [from, to] of [
    [box.outerFrom, box.mainFrom],
    [box.mainTo, box.outerTo],
  ] as const) {
    if (to <= from) continue;
    ctx.globalAlpha = 0.28 * alpha;
    ctx.fillRect(from, box.y, to - from, box.height);
  }
  ctx.globalAlpha = alpha;
  ctx.fillRect(box.mainFrom, box.y, Math.max(1, box.mainTo - box.mainFrom), box.height);
  ctx.globalAlpha = 1;
}

type Face = { readonly fill: string | null; readonly onDark: boolean };
const HOLLOW: Face = { fill: null, onDark: false };
/* A plan has a handful of fills and asks for every bar in view, twice a frame;
   the answers go with the resolved colours they follow from. */
const faces = new WeakMap<object, Map<string, Face>>();

/** What a bar's face actually is, once its appearance has had its say - and
    what colour text and marks lying ON it have to take.

    `fill` is null for a hollow bar: provisional work paints nothing at all over
    the surface. That is precisely what tells it from a lead-in, which is a FAINT
    fill of the task colour - faint is not empty, and the two must never be
    read for one another.

    Muted work is the task colour mixed half into the surface, OPAQUE. Opaque,
    because transparency is the lead-in's channel; and it carries no outline,
    because an outline is the lead-in's edge. Another team's work and one
    team's preparation can then not be confused in either direction. */
export function barFace(
  look: ResolvedAppearance,
  colour: string,
  colours: Pick<Colours, "surface" | "text" | "onAccent">,
): Face {
  /* A hollow bar IS the surface, so what lies on it takes the page's own text
     colour - which is what `onDark: false` asks the label's CSS for. */
  if (look.provisional) return HOLLOW;
  let known = faces.get(colours);
  if (known === undefined) faces.set(colours, (known = new Map()));
  const key = look.muted ? `muted ${colour}` : colour;
  let face = known.get(key);
  if (face !== undefined) return face;
  const fill = look.muted ? mix(colour, colours.surface, 0.5) : colour;
  /* Which of the two colours a label may take reads better on this fill -
     measured, not decided by a threshold: a muted bar is the task colour mixed
     half into the surface and lands in the middle, where one theme wants the
     light answer and the other the dark one. Asking which of the two actually
     contrasts is right in both, and needs no tuning. */
  face = { fill, onDark: contrast(fill, colours.onAccent) > contrast(fill, colours.text) };
  known.set(key, face);
  return face;
}

/** Two resolved colours mixed, opaquely - not an alpha over the surface, which
    would be transparency, which is the lead-in's channel. */
function mix(a: string, b: string, t: number): string {
  const x = channels(a);
  const y = channels(b);
  if (x === null || y === null) return a;
  const at = (i: 0 | 1 | 2) => Math.round(x[i] + (y[i] - x[i]) * t);
  return `rgb(${at(0)}, ${at(1)}, ${at(2)})`;
}

/** A resolved colour taken the share `t` of the way to the grey of its own
    lightness. Mixed in linear light, where the luminance is a weighted sum of
    the channels: every step on the way keeps it, so a greyed bar keeps the
    label colour it had - and it never goes towards the surface, which is
    `muted`'s channel (CONTEXT.md, **Appearance**). */
export function towardsGrey(colour: string, t: number): string {
  const rgb = channels(colour);
  if (rgb === null || t === 0) return colour;
  const light = linear(rgb);
  const grey = luminanceOf(light);
  const [r, g, b] = light.map((channel) => {
    const value = channel + (grey - channel) * t;
    const encoded = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, encoded)) * 255);
  }) as [number, number, number];
  return `rgb(${r}, ${g}, ${b})`;
}

/** How much of the danger tone one finding washes over the time it concerns. */
export const WASH = 0.14;

/** The most washes lying on one another between two pixels. */
export function washesAt(washes: readonly { x0: number; x1: number }[], from: number, to: number): number {
  const within = washes.filter((wash) => wash.x0 < to && wash.x1 > from);
  /* The stack is highest where one of them begins. */
  return within.reduce((most, { x0 }) => Math.max(most, within.filter((wash) => wash.x0 <= x0 && wash.x1 > x0).length), 0);
}

/** The colour of a bar's label, over the bare fill and over the fill under
    `washes` findings: the better of the page's two if it reads on both, else
    white or black. */
export function labelInk(fill: string, colours: Pick<Colours, "alarm" | "onAccent" | "text">, washes: number): "dark" | "light" | "white" | "black" {
  const grounds = washes === 0 ? [fill] : [fill, mix(fill, colours.alarm, 1 - (1 - WASH) ** washes)];
  const reads = (ink: string) => Math.min(...grounds.map((ground) => contrast(ground, ink)));
  const [dark, light] = [reads(colours.onAccent), reads(colours.text)];
  if (Math.max(dark, light) >= 4.5) return dark > light ? "dark" : "light";
  return reads("rgb(255, 255, 255)") > reads("rgb(0, 0, 0)") ? "white" : "black";
}

/** What the planner has selected, as the colours need it. */
export interface SelectionColouring {
  readonly selectedTask: string | null;
  readonly selectedSubtask: string | null;
}

/** The colour a piece of work is drawn in - a subtask, or with `subtask` null a
    dependency or a strip's owner - once the selection has had its say: the
    **Selected subtask** in its task's full colour, its siblings halfway to
    grey, all other work grey. A task selected by its dependency has no
    selected subtask and stays whole. Under forced colours there are only two
    steps: the selected task in the text colour, the rest in GrayText. */
export function workColour(colours: Colours, selection: SelectionColouring, task: string | null, subtask: string | null): string {
  const colour = (task === null ? undefined : colours.tasks.get(task)) ?? colours.muted;
  if (selection.selectedTask === null) return colour;
  if (task !== selection.selectedTask) return colours.forced ? colours.muted : towardsGrey(colour, 1);
  if (colours.forced || selection.selectedSubtask === null || subtask === null || subtask === selection.selectedSubtask) return colour;
  return towardsGrey(colour, 0.5);
}

/* ONE CHANNEL PER STATEMENT.

   Everything a bar has to say besides its colour owns exactly one property of
   the drawing, and no property says two things:

     lead-in, lead-out   a faint fill    28 per cent of the task colour, edged
     provisional       the fill        none - the surface shows through
     fixed             the ends        a cap at each end of the main time
     muted             the saturation  the task colour, half mixed into surface
     progress          a rail          inside the main time, above the bottom
     open              a fade          where the bar passes the view's edge

   The hatch is NOT among them: it belongs to the refused lane
   (`drawRefusedLanes`), where "not available" is what a hatch says on a plan.
   A mark that means two things means neither.

   THE ORDER OF PAINTING IS FIXED, and it is this:

     1 fill   2 rail   3 caps   4 fade   5 outline

   The fade comes after the caps on purpose: a fixed bar that runs past the
   view loses its cap at that edge, and that is exactly the statement - there
   is no end there to mark. The outline comes after the fade, because a dashed
   outline is the whole identity of a provisional bar and must not be eaten by
   it; a provisional bar whose outline faded away would read as released work.

   A sixth statement needs a sixth CHANNEL. */
function drawSubtask(ctx: CanvasRenderingContext2D, input: DrawInput, box: SubtaskBox, alpha: number, meets = false): void {
  const { view, colours } = input;
  if (!inView(box, view.width, view.height)) return;
  if (box.miniature) {
    drawStrip(ctx, input, box, alpha);
    return;
  }
  const look = resolveAppearance(box.subtask.appearance);
  const colour = workColour(colours, input, box.subtask.task, box.subtask.id);
  const face = barFace(look, colour, colours);
  /* The whole box: no appearance changes what a bar measures. */
  const top = box.y;
  const height = box.height;
  const width = Math.max(1, box.mainTo - box.mainFrom);
  /* What reads on this bar - the label's colour, and so the caps' and the
     rail's. On a hollow bar that is the text colour, because a hollow bar is
     the surface. */
  const on = face.onDark ? colours.onAccent : colours.text;

  /* 1. Fill. Lead-in and lead-out first: the task's colour, faint, with its
        edge - preparation reads as belonging to the work, and as not being
        it. Then the face of the main time, or nothing where it is hollow. */
  ctx.lineWidth = 1;
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  for (const [from, to] of [
    [box.outerFrom, box.mainFrom],
    [box.mainTo, box.outerTo],
  ] as const) {
    if (to <= from) continue;
    ctx.globalAlpha = 0.28 * alpha;
    ctx.fillRect(from, top, to - from, height);
    ctx.globalAlpha = alpha;
    ctx.strokeRect(from + 0.5, top + 0.5, to - from - 1, height - 1);
  }
  if (face.fill !== null) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = face.fill;
    ctx.fillRect(box.mainFrom, top, width, height);
  }

  /* 2. Rail. Progress measures the WORK, so it lies within the main time and
        stops at its end - a rail running on under the lead-out would measure
        the clearing away as well. It sits in from the bottom edge, so that it
        is a mark ON the bar and not the bar's own lower edge. */
  const share = box.subtask.progress;
  if (share !== undefined && Number.isFinite(share)) {
    const rail = railHeight(height);
    const y = top + height - rail - RAIL_INSET;
    const done = Math.round(width * Math.max(0, Math.min(1, share)));
    /* On a hollow bar the rail takes the TASK colour, not the colour text
       takes: a full-strength text colour on an empty bar is the loudest thing
       in the picture, for the quietest statement in it. The task colour is
       what a hollow bar is already drawn in, and the rail belongs to the bar. */
    ctx.fillStyle = face.fill === null ? colour : on;
    ctx.globalAlpha = 0.3 * alpha;
    ctx.fillRect(box.mainFrom, y, width, rail);
    ctx.globalAlpha = alpha;
    if (done > 0) ctx.fillRect(box.mainFrom, y, done, rail);
  }

  /* 3. Caps. Fixed work is marked at its ENDS and not across its face: the
        face belongs to the label, and the statement is about where the work
        begins and ends - that is where it is nailed down.

        The caps sit INSIDE the bar, framed by its own colour on three sides.
        Flush with the ends they would be invisible: a light cap at the start of a
        bar on a light page reads as the bar beginning a few pixels later, not
        as a mark, and the dark scheme has the same problem with the other
        colour. A mark on a bar has to be surrounded by the bar. */
  if (look.fixed) {
    const cap = Math.max(1, Math.min(CAP, Math.floor((width - 2 * CAP_INSET) / 3)));
    const inset = width >= 4 * cap ? CAP_INSET : 0;
    const shrink = height >= 4 * CAP_INSET ? CAP_INSET : 0;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = on;
    ctx.fillRect(box.mainFrom + inset, top + shrink, cap, height - 2 * shrink);
    ctx.fillRect(box.mainTo - inset - cap, top + shrink, cap, height - 2 * shrink);
  }

  /* 4. Fade. */
  if (look.open) fadeOpen(ctx, box, top, height, colours.surface, view.width);

  /* 5. Outline. */
  if (look.provisional) {
    /* Planned, not released: with no fill of its own, the outline is the bar,
       and it survives a colour a caller chose badly. Full weight in the task
       colour, so a hollow bar is still that order's. */
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = colour;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(box.mainFrom + 0.5, top + 0.5, width - 1, height - 1);
    ctx.setLineDash([]);
  }
  ctx.globalAlpha = 1;
  /* An offset bar lies over the one it covers; an edge in the surface colour
     keeps the two apart. */
  if (box.depth > 0 && alpha === 1) {
    ctx.strokeStyle = colours.surface;
    ctx.strokeRect(box.outerFrom - 0.5, top - 0.5, box.outerTo - box.outerFrom + 1, height + 1);
  }
  /* So does one where a bar begins on the pixel another of its lane ends on,
     or the two would read as one. A sliver is left whole. */
  if (meets && box.outerTo - box.outerFrom > 2) {
    ctx.fillStyle = colours.surface;
    ctx.fillRect(box.outerFrom, top, 1, height);
  }
}

/** How far a bar that runs on fades into the surface, in pixels. */
const FADE_SPAN = 16;

/** A bar that goes on past what is drawn fades into the surface instead of
    ending in an edge a reader would take for its end - at EITHER edge of the
    view.

    Where the bar passes NEITHER edge there is no fade at all: the painting
    order puts the fade after the caps so that a FIXED bar running past the
    view loses its cap there ("there is no end to mark"). A bar wholly in view
    has an end, and eating its cap would draw a false picture. */
function fadeOpen(
  ctx: CanvasRenderingContext2D,
  box: SubtaskBox,
  top: number,
  height: number,
  surface: string,
  plotWidth: number,
): void {
  const before = box.mainFrom < 0;
  const beyond = box.mainTo > plotWidth;
  const visible = Math.max(1, Math.min(box.mainTo, plotWidth) - Math.max(box.mainFrom, 0));
  const span = Math.min(FADE_SPAN, visible);
  /* Opaque where the bar leaves the picture, clear a span further in. */
  if (before) fadeFrom(ctx, 0, span, top, height, surface);
  if (beyond) fadeFrom(ctx, plotWidth, -span, top, height, surface);
}

/** A band of the surface colour, opaque at `edge` and gone `span` pixels away
    from it; a negative span runs to the left. */
function fadeFrom(
  ctx: CanvasRenderingContext2D,
  edge: number,
  span: number,
  top: number,
  height: number,
  surface: string,
): void {
  const gradient = ctx.createLinearGradient(edge, 0, edge + span, 0);
  gradient.addColorStop(0, withAlpha(surface, 1));
  gradient.addColorStop(1, withAlpha(surface, 0));
  ctx.globalAlpha = 1;
  ctx.fillStyle = gradient;
  ctx.fillRect(Math.min(edge, edge + span), top, Math.abs(span), height);
}

/** A resolved colour with an alpha of its own. The theme hands back
    "rgb(…)" or "rgba(…)"; a gradient needs both ends as real colours. */
function withAlpha(colour: string, alpha: number): string {
  const rgb = channels(colour);
  if (rgb === null) return colour;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function drawDependency(ctx: CanvasRenderingContext2D, input: DrawInput, path: DependencyPath, emphasised: boolean, violated?: boolean): void {
  const { data, colours } = input;
  const task = data.taskOfDependency(path.dependency);
  const isViolated = violated ?? data.violatedById.has(path.dependency.id);
  const selected = data.joins(path.dependency, input.selectedTask);
  /* Selected, it keeps its predecessor's colour in full, whichever of its two
     tasks the planner took. */
  const colour = isViolated ? colours.alarm : workColour(colours, selected ? { selectedTask: null, selectedSubtask: null } : input, task, null);
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = emphasised || selected ? 2 : 1.25;
  ctx.setLineDash(isViolated ? [4, 3] : []);
  ctx.beginPath();
  ctx.moveTo(path.x1, path.y1);
  if (path.kind === "curve") {
    ctx.bezierCurveTo(path.c1x, path.y1, path.c2x, path.y2, path.x2, path.y2);
  } else {
    /* Straight and orthogonal are drawn as the polyline they are hit along:
       one line, one truth. */
    for (let i = 2; i + 1 < path.points.length; i += 2) ctx.lineTo(path.points[i]!, path.points[i + 1]!);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  if (path.ends === "dot") {
    ctx.beginPath();
    ctx.arc(path.x1, path.y1, (isViolated ? 3 : 2.5) * (input.view.fontScale ?? 1), 0, Math.PI * 2);
    ctx.fill();
    if (emphasised) drawArrow(ctx, input, path, violated);
  }
}

/** The arrowhead at the successor's end, pointing the way the line arrives,
    ringed in the surface colour so that it reads on a bar too. */
function drawArrow(ctx: CanvasRenderingContext2D, input: DrawInput, path: DependencyPath, violated?: boolean): void {
  if (path.ends !== "dot") return;
  const { data, colours } = input;
  const isViolated = violated ?? data.violatedById.has(path.dependency.id);
  const selected = data.joins(path.dependency, input.selectedTask);
  /* A curve arrives level from its control point; a polyline from its last
     corner that is not the end itself. */
  let from: readonly [number, number] = [path.c2x, path.y2];
  if (path.kind !== "curve") {
    const points = path.points;
    for (let i = points.length - 4; i >= 0; i -= 2) {
      from = [points[i]!, points[i + 1]!];
      if (from[0] !== path.x2 || from[1] !== path.y2) break;
    }
  }
  const angle = Math.atan2(path.y2 - from[1], path.x2 - from[0]);
  const size = 7 * (input.view.fontScale ?? 1);
  ctx.save();
  ctx.translate(path.x2, path.y2);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.6);
  ctx.lineTo(-size, size * 0.6);
  ctx.closePath();
  ctx.strokeStyle = colours.surface;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = isViolated ? colours.alarm : workColour(colours, selected ? { selectedTask: null, selectedSubtask: null } : input, data.taskOfDependency(path.dependency), null);
  ctx.fill();
  ctx.restore();
}

/** A milestone: a diamond in the text ink on its lane's middle, ringed in the
    surface colour so that it reads on a bar and on the bare lane alike. Hover
    and the keys' stop add the accent ring. A mark off the plot is not drawn. */
function drawMilestone(ctx: CanvasRenderingContext2D, input: DrawInput, viewport: Viewport, milestone: Milestone, active: boolean): void {
  const mark = milestoneMark(viewport, milestone);
  if (mark === null || mark.x < -mark.half || mark.x > input.view.width + mark.half) return;
  const path = (half: number) => {
    ctx.beginPath();
    ctx.moveTo(mark.x, mark.y - half);
    ctx.lineTo(mark.x + half, mark.y);
    ctx.lineTo(mark.x, mark.y + half);
    ctx.lineTo(mark.x - half, mark.y);
    ctx.closePath();
  };
  if (active) {
    path(mark.half + 3);
    ctx.fillStyle = input.colours.active;
    ctx.fill();
  }
  path(mark.half + 1);
  ctx.fillStyle = input.colours.surface;
  ctx.fill();
  path(mark.half);
  ctx.fillStyle = input.colours.text;
  ctx.fill();
}

/** Hover is a WASH over the bar; selection is an outline. Two different kinds
    of mark, so that they can be seen at once.

    The wash takes the colour the bar's LABEL takes (`barFace`), which is the
    colour that reads on this bar: a dark bar is lightened, a light one is
    darkened, and a hollow one - which has nothing to lighten - is greyed by
    the page's own ink. */
function drawHover(ctx: CanvasRenderingContext2D, input: DrawInput, box: SubtaskBox): void {
  const { colours } = input;
  const look = resolveAppearance(box.subtask.appearance);
  const face = barFace(look, workColour(colours, input, box.subtask.task, box.subtask.id), colours);
  /* Under forced colours every bar is the text colour, and a wash of the
     ground over it reads as a slightly lighter black: the active subtask takes
     an outline in the selection colour instead, around the bar. */
  if (colours.forced) {
    ctx.strokeStyle = colours.active;
    ctx.lineWidth = 2;
    ctx.strokeRect(box.outerFrom - 2, box.y - 2, Math.max(1, box.outerTo - box.outerFrom) + 4, box.height + 4);
    return;
  }
  ctx.globalAlpha = HOVER_WASH;
  ctx.fillStyle = face.onDark ? colours.onAccent : colours.text;
  ctx.fillRect(box.outerFrom, box.y, Math.max(1, box.outerTo - box.outerFrom), box.height);
  ctx.globalAlpha = 1;
}

/** How much of the wash lies on a hovered bar. Low enough that the bar keeps
    its colour and its label keeps its contrast; high enough to be seen under
    an outline. */
const HOVER_WASH = 0.2;

/** Selection takes a whole task, and one of its bars was the one clicked. That
    bar's outline is the heavier of the two, so that a planner knows which bar
    the grips belong to - the grips are the selected SUBTASK'S, and a task with
    six stops would otherwise offer no way to tell which. */
function drawSelection(ctx: CanvasRenderingContext2D, input: DrawInput): void {
  const task = input.selectedTask;
  if (task === null) return;
  const { boxes, width, height } = input.view;
  ctx.strokeStyle = input.colours.text;
  boxes.forEach((box, index) => {
    if (box.subtask.task !== task || !inView(box, width, height)) return;
    const clicked = box.subtask.id === input.selectedSubtask;
    ctx.lineWidth = clicked ? 2 : 1;
    const out = clicked ? 1 : 0.5;
    ctx.save();
    /* A later bar that covers this one lies over its outline too. One that only
       meets it does not. */
    for (let i = index + 1; i < boxes.length; i++) {
      const over = boxes[i]!;
      if (over.subtask.lane !== box.subtask.lane || over.outerFrom >= box.outerTo || over.outerTo <= box.outerFrom) continue;
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.rect(over.outerFrom, over.y, over.outerTo - over.outerFrom, over.height);
      ctx.clip("evenodd");
    }
    ctx.strokeRect(box.outerFrom - out, box.y - out, box.outerTo - box.outerFrom + 2 * out, box.height + 2 * out);
    ctx.restore();
  });
}
