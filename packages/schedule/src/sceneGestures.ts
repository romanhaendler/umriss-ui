/* Gestures: what the pointer, the wheel and a pinch do to a schedule.

   Pan and zoom change the view; a press that does not move is a click; a drag
   on something the caller lets it edit draws a ghost, assesses it like data
   and ends in intents (ADR-0023). Hover is followed so that it can be drawn
   and reported when its target changes. Nothing here writes data or draws:
   the host lays out, publishes and draws when told that something changed. */

import { createLongPress } from "@umriss-ui/core";
import { MINUTE, calendarFrom, toWorkingTimeClamped, toWallClock } from "@umriss-ui/charts";
import { armedSpeed, autoPanStep, unarmed, type Armed } from "./autoPan";
import { wallClockWithin } from "./timeAxis";
import { violatedDependencies, overlaps, type ViolatedDependency, type Overlap } from "./findings";
import { edgeAt, partAt, type SubtaskBox } from "./geometry";
import { occupied, predecessorOf, successorOf, type Intent, type PlaceIntent, type Subtask } from "./model";
import { entersBlockedTime, refusedLanes } from "./refusal";
import { ghostBox, type GhostDrawing } from "./sceneDraw";
import type { ScheduleHit } from "./sceneView";
import {
  NONE_REFUSED,
  PLACING,
  type EditMode,
  type Gesture,
  type GestureHost,
  type GhostSummary,
  type PlacingItem,
} from "./sceneGestureTypes";
import { scaleOf } from "./placeTooltip";
import { snapTime, type SnapRaster } from "./snap";

export type { GestureHost, GhostSummary, PlacingItem, ScheduleInteraction, SceneHandlers } from "./sceneGestureTypes";
import type { ScheduleInteraction } from "./sceneGestureTypes";

/* While a press on the plot lasts nothing of the page is selected: Safari would
   select the text around the plot a drag passes over. Held until the pointer is
   let go, not until the gesture ends: after Escape the button is still down. */
const RELEASES = ["pointerup", "pointercancel", "lostpointercapture"] as const;
const noSelection = (event: Event) => event.preventDefault();
function releaseSelection(): void {
  document.removeEventListener("selectstart", noSelection);
  for (const type of RELEASES) window.removeEventListener(type, releaseSelection, true);
}
function holdSelection(): void {
  if (typeof document === "undefined") return;
  document.addEventListener("selectstart", noSelection);
  for (const type of RELEASES) window.addEventListener(type, releaseSelection, true);
}

/** What the pointer is on, as one comparable value: hover is drawn and
    reported when this changes, not on every movement. */
function keyOf(hit: ScheduleHit): string {
  switch (hit.kind) {
    case "subtask":
      return `subtask:${hit.subtask.id}:${hit.part}`;
    case "dependency":
      return `dependency:${hit.dependency.id}`;
    case "milestone":
      return `milestone:${hit.milestone.id}`;
    case "blocked":
      return `blocked:${hit.blocked.id}`;
    case "lane":
      return `lane:${hit.lane}`;
    default:
      return "nothing";
  }
}

/** Movement below which a press is a click. A finger is less exact than a
    mouse: a tap wanders a few pixels, and with the mouse's slop it would pan
    instead of selecting. */
const CLICK_SLOP = 3;
const TOUCH_SLOP = 10;

/** How long a drag has to rest over a folded group before it opens for the
    gesture. Long enough that crossing one on the way somewhere else does not
    open it, short enough that a planner who meant it does not wonder. */
const SPRING_OPEN_AFTER = 600;

export class SceneGestures {
  private gesture: Gesture = { kind: "none" };
  private readonly touches = new Map<number, { x: number; y: number }>();
  private hoverKey = "nothing";
  /** The last assessed ghost, and what it was assessed against. */
  private assessed: {
    readonly inputs: readonly unknown[];
    readonly found: { overlaps: Overlap[]; violated: ViolatedDependency[] };
  } | null = null;
  /** The last pointer of a drag, in client coordinates, and the frame that
      pans along while it is near an edge. */
  private lastClient = { x: 0, y: 0 };
  private panFrame = 0;
  private panTime: number | null = null;
  /** Which edges the drag under way may pan at, per axis. */
  private armedEdges: { x: Armed; y: Armed } | null = null;
  /** Whether the pointer last stood over a lane the dragged work may not go
      to. It is a fact about the pointer and not about the ghost, which stayed
      where it was allowed. */
  private refused = false;
  /** Whether the pointer last stood where the dragged work would cover blocked
      time - as `refused`, a fact about the pointer and not about the ghost. */
  private blocked = false;
  /** Where the pointer stands on the plot while a drag is in flight - what the
      tether is drawn to, since the ghost is not following it. */
  private dragPoint = { x: 0, y: 0 };
  /** The folded group the pointer is resting over, and the timer that will
      open it for this gesture. */
  private resting: { group: string; timer: ReturnType<typeof setTimeout> } | null = null;
  /** The finger's long press, armed by a touch on a bar that may be moved.
      `armed` is whether the press may still turn into a grab - and, once it
      has, whether the `contextmenu` Android fires for it is the grab's. */
  private readonly press = createLongPress((at) => this.grab(at));
  private armed = false;
  hover: ScheduleHit = { kind: "nothing" };
  /** Where the pointer rests on the plot while nothing is being dragged - or,
      where the keyboard set the hover, the point its tooltip stands at. */
  hoverPoint = { x: 0, y: 0 };
  /** Whether the keyboard set the hover (ADR-0030): pointer and keys share one
      **Active subtask**, and the last input wins. The keys' hover stays when
      the pointer leaves, and the pointer takes it over by moving. */
  byKeyboard = false;
  /** A press or a context menu dropped the tooltip, which would lie over what
      the application opens for it - until the pointer or the keys next move to
      a target. */
  tooltipDropped = false;
  /** What the pointer was on then: the plan may have moved another bar under it since. */
  private droppedOn = "nothing";
  /** The hover is a finger's tap's: it stays after the finger has left, until
      a press, a scroll or the pointer or keys taking over (`untap`). */
  tapped = false;
  cursor = "default";

  constructor(private readonly host: GestureHost) {}

  /* ---------------------------------------------------------------- */
  /* What the scene reads                                              */
  /* ---------------------------------------------------------------- */

  get editing(): boolean {
    return this.gesture.kind === "edit" || this.gesture.kind === "place";
  }

  /** No press, pan, pinch or drag in flight. */
  get idle(): boolean {
    return this.gesture.kind === "none";
  }

  ghostDrawing(): GhostDrawing | null {
    const gesture = this.gesture;
    if (gesture.kind !== "edit" && gesture.kind !== "place") return null;
    const found = this.ghostFindings(gesture.ghost, this.ghostHome(gesture));
    return {
      ghost: gesture.ghost,
      held: this.heldId,
      overlaps: found.overlaps,
      violated: found.violated,
      refusedLanes: gesture.refused,
      /* The tether is drawn only while the pointer really stands on a refused
         lane: the marked lanes say where the work may not go, the tether says
         that the ghost is held on purpose right now. */
      tether: this.refused || this.blocked ? this.dragPoint : null,
    };
  }

  /** The subtask a drag holds: its bar stands faded while the ghost is out. */
  get heldId(): string | null {
    return this.gesture.kind === "edit" ? this.gesture.subtask.id : null;
  }

  ghostSummary(): GhostSummary | null {
    const gesture = this.gesture;
    if (gesture.kind !== "edit" && gesture.kind !== "place") return null;
    const box = ghostBox(this.host.view.viewport(), gesture.ghost);
    if (box === null) return null;
    const found = this.ghostFindings(gesture.ghost, this.ghostHome(gesture));
    const outer = gesture.kind === "edit" && (gesture.mode === "leadIn" || gesture.mode === "leadOut");
    const shown = outer ? occupied(gesture.ghost) : gesture.ghost;
    return {
      refused: this.refused,
      refusedLanes: [...gesture.refused],
      blocked: this.blocked,
      x: outer ? box.outerFrom : box.mainFrom,
      y: box.y,
      height: box.height,
      from: shown.from,
      to: shown.to,
      overlap: found.overlaps.length > 0,
      violated: found.violated.length > 0,
    };
  }

  /* ---------------------------------------------------------------- */
  /* Pointer                                                           */
  /* ---------------------------------------------------------------- */

  /** A client point on the plot, and a point of the plot in client coordinates:
      two scales, where the page zooms or scales the plot. */
  local(clientX: number, clientY: number): { x: number; y: number } {
    const { left, top, scale } = this.plotBox();
    return { x: (clientX - left) / scale, y: (clientY - top) / scale };
  }

  client(x: number, y: number): { x: number; y: number } {
    const { left, top, scale } = this.plotBox();
    return { x: left + x * scale, y: top + y * scale };
  }

  private plotBox(): { left: number; top: number; scale: number } {
    const plot = this.host.plotElement();
    if (plot === null) return { left: 0, top: 0, scale: 1 };
    const { left, top, width } = plot.getBoundingClientRect();
    return { left, top, scale: scaleOf(plot, width) };
  }

  private report(type: ScheduleInteraction["type"], hit: ScheduleHit, clientX: number, clientY: number, x: number, y: number): void {
    const view = this.host.view;
    this.host.handlers().onInteraction?.({ type, hit, clientX, clientY, time: view.timeAt(x), lane: view.laneIdAt(y) });
  }

  /** The plan is on its way: no drag, no hover, no placing begins. One under
      way finishes and reports as usual. */
  loading = false;

  pointerDown(event: PointerEvent): void {
    if (event.button === 0) holdSelection();
    if (this.loading) return;
    /* A finger that touches while a mouse or a pen holds the plot is not heard. */
    const held = this.gesture;
    if ("pointerId" in held && held.pointerId !== event.pointerId && event.pointerType === "touch" && !this.touches.has(held.pointerId)) return;
    this.untap();
    this.dropTooltip();
    const { x, y } = this.local(event.clientX, event.clientY);
    if (event.pointerType === "touch") {
      this.touches.set(event.pointerId, { x, y });
      /* A third finger joins nothing: the pinch goes on with the first two. */
      if (this.touches.size >= 2) {
        this.press.dispose();
        this.armed = false;
        if (this.gesture.kind !== "pinch") {
          this.cancelEdit();
          this.gesture = this.pinch();
        }
        return;
      }
    }
    if (event.button !== 0) return;
    const grip = (event.target as Element | null)?.closest?.("[data-grip]")?.getAttribute("data-grip");
    const selectedId = this.host.selectedSubtask();
    const selected = selectedId !== null ? (this.host.data.subtaskById.get(selectedId) ?? null) : null;
    if (event.pointerType === "touch") {
      /* A finger pans, and pinches with a second one, until it has been held
         500 ms on a bar that may be moved: then the bar is grabbed (`grab`)
         and the finger drags it as a mouse does. Only a move or a lane change
         is grabbed - a bar's edge is too narrow a target under a finger. The
         page's own scroll must be cancelled for as long as the grab lasts
         (`touchMove`), because under `pan-y` the browser has already chosen
         at touch start. */
      this.gesture = { kind: "pending", pointerId: event.pointerId, x0: x, y0: y, mode: "pan", subtask: null };
      this.armed = this.modeAt(x, y, true).mode === "move";
      this.press.pointerDown(event);
    } else if ((grip === "leadIn" || grip === "leadOut") && selected !== null) {
      this.gesture = { kind: "pending", pointerId: event.pointerId, x0: x, y0: y, mode: grip, subtask: selected };
    } else {
      this.gesture = { kind: "pending", pointerId: event.pointerId, x0: x, y0: y, ...this.modeAt(x, y) };
    }
    this.host.plotElement()?.setPointerCapture?.(event.pointerId);
  }

  /** A drag over a folded group: resting on one opens it for the GESTURE.

      Crossing one on the way somewhere else must not open it, so the timer
      starts when the pointer arrives and is thrown away when it leaves. What
      opens is a set the scene holds for the gesture; the caller's list is
      never written to and no change is reported, because the application did
      not fold anything (ADR-0025). */
  private restOver(y: number): void {
    const view = this.host.view;
    const group = view.foldedGroupAt(y);
    if (group === this.resting?.group) return;
    this.stopResting();
    if (group === null) return;
    this.resting = {
      group,
      timer: setTimeout(() => {
        this.resting = null;
        view.openForGesture = new Set([...view.openForGesture, group]);
        /* The rows change under the drag: the layout runs again, and the
           refused lanes of the gesture are drawn where the lanes now are. The
           held SET needs nothing - it is lane ids, and the lanes did not
           change. */
        this.host.viewChanged();
      }, SPRING_OPEN_AFTER),
    };
  }

  private stopResting(): void {
    if (this.resting !== null) clearTimeout(this.resting.timer);
    this.resting = null;
  }

  /** The end of a gesture: whatever it held open, it lets go of. */
  private closeGestureFolds(): void {
    this.stopResting();
    const view = this.host.view;
    if (view.openForGesture.size === 0) return;
    view.openForGesture = new Set();
    this.host.viewChanged();
  }

  /** The lane a drop at this y would land on, with the y held inside the rows -
      a drag carried past the last lane still aims at the last lane. */
  private onLane(y: number): string | null {
    const view = this.host.view;
    return view.dropLaneIdAt(Math.max(0, Math.min(view.lanesBottom(), y)));
  }

  /** May this subtask go to this lane? Without a rule from the caller, every
      lane is open. Asked at a drop, where the answer has to be current; while
      a drag runs, the held set answers instead. */
  private allowed(subtask: Subtask, lane: string): boolean {
    return this.host.handlers().canMoveTo?.(subtask, lane) ?? true;
  }

  /** The lanes this work may not go to, for the gesture that is beginning. A
      gesture that cannot change a lane at all asks nothing: the intents the
      caller handles decide whether the question exists. */
  private askRefused(subtask: Subtask, home: string | null): ReadonlySet<string> {
    if (!this.host.view.options.intents.includes(home === null ? "place" : "lane")) return NONE_REFUSED;
    const lanes = this.host.data.lanes.map((lane) => lane.id);
    return refusedLanes(lanes, subtask, home, this.host.handlers().canMoveTo);
  }

  /** What a press at a point would start, given the intents the caller handles. */
  private modeAt(x: number, y: number, finger = false): { mode: EditMode | "pan"; subtask: Subtask | null } {
    const view = this.host.view;
    const intents = view.options.intents;
    /* A milestone is above the work and is not moved: a press on it pans, as
       one on the empty lane does, and never takes the bar beneath it - but for
       the edges of the selected subtask, which a planner must be able to
       stretch wherever a milestone stands. */
    if (view.hitAt(x, y).kind === "milestone") {
      const id = this.host.selectedSubtask();
      const box = id === null || !intents.includes("stretch") ? undefined : view.boxById.get(id);
      const edge = box === undefined || box.miniature ? null : edgeAt(box, x, y);
      return edge === null ? { mode: "pan", subtask: null } : { mode: edge === "from" ? "stretch-from" : "stretch-to", subtask: box!.subtask };
    }
    /* A finger grabs no edge - too narrow a target - and so has the whole bar
       for the move. */
    const stretch = intents.includes("stretch") && !finger;
    const movable = intents.includes("move") || intents.includes("lane");
    const stretchAt = (box: SubtaskBox): { mode: EditMode; subtask: Subtask } | null => {
      const edge = stretch ? edgeAt(box, x, y, movable) : null;
      return edge === null ? null : { mode: edge === "from" ? "stretch-from" : "stretch-to", subtask: box.subtask };
    };
    /* The bar under the pointer goes before one that is only within reach:
       where two bars touch, each keeps its own end. */
    for (let i = view.boxes.length - 1; i >= 0; i--) {
      const box = view.boxes[i]!;
      if (partAt(box, x, y) !== null) return stretchAt(box) ?? { mode: movable ? "move" : "pan", subtask: box.subtask };
    }
    for (let i = view.boxes.length - 1; i >= 0; i--) {
      const found = stretchAt(view.boxes[i]!);
      if (found !== null) return found;
    }
    return { mode: "pan", subtask: null };
  }

  pointerMove(event: PointerEvent): void {
    const { x, y } = this.local(event.clientX, event.clientY);
    if (event.pointerType === "touch" && this.touches.has(event.pointerId)) {
      this.touches.set(event.pointerId, { x, y });
      this.press.pointerMove(event);
      if (this.gesture.kind === "pinch") {
        /* The instant between the fingers stays between them: zoomed about where
           they were, then panned to where they are. */
        const { distance, centre } = this.gesture;
        const next = this.pinch();
        const view = this.host.view;
        const zoomed = distance > 0 && next.distance > 0 && next.distance !== distance && view.zoomAt(centre, distance / next.distance);
        const panned = next.centre === centre ? null : view.pan(centre - next.centre, 0);
        if (zoomed || panned?.moved) this.host.viewMoved(zoomed || panned!.time);
        this.gesture = next;
        return;
      }
    }
    const gesture = this.gesture;
    if (gesture.kind === "pending" && gesture.pointerId === event.pointerId) {
      if (Math.hypot(x - gesture.x0, y - gesture.y0) < (event.pointerType === "touch" ? TOUCH_SLOP : CLICK_SLOP)) return;
      this.tooltipDropped = false;
      if (gesture.mode === "pan" || gesture.subtask === null) {
        this.gesture = { kind: "pan", pointerId: gesture.pointerId, lastX: gesture.x0, lastY: gesture.y0 };
        this.setCursor("grabbing");
      } else {
        this.startEdit(gesture, gesture.mode, gesture.subtask);
      }
    }
    const current = this.gesture;
    if (current.kind === "pan" && current.pointerId === event.pointerId) {
      const panned = this.host.view.pan(current.lastX - x, current.lastY - y);
      if (panned.moved) this.host.viewMoved(panned.time);
      this.gesture = { ...current, lastX: x, lastY: y };
      return;
    }
    if (current.kind === "edit" && current.pointerId === event.pointerId) {
      this.lastClient = { x: event.clientX, y: event.clientY };
      this.dragPoint = { x, y };
      this.arm(x, y);
      this.restOver(y);
      const edit = this.refreshHeld();
      if (edit === null) return;
      this.gesture = { ...edit, ghost: this.heldGhost(edit, x, y) };
      /* The hand learns what the eye may have missed: over a refused lane or
         blocked time the cursor says no, and says it again as soon as the
         pointer leaves. */
      this.cursor = this.refused || this.blocked ? "not-allowed" : current.mode === "move" ? "grabbing" : "ew-resize";
      /* The first move takes the grips away; from then on only the ghost moves. */
      if (gesture.kind === "pending") this.host.interactionChanged();
      else this.host.hoverChanged();
      this.autoPan();
      return;
    }
    if (current.kind === "none" && !this.loading) {
      this.byKeyboard = false;
      this.tapped = false;
      this.hoverAt(event.clientX, event.clientY, x, y);
    }
  }

  /** The drag of `subtask` in `mode`, taking hold where the pending press
      stands. */
  private startEdit(from: Extract<Gesture, { kind: "pending" }>, mode: EditMode, subtask: Subtask): void {
    this.gesture = {
      kind: "edit",
      pointerId: from.pointerId,
      mode,
      subtask,
      lane0: subtask.lane,
      /* The working time the drag took hold at - not a pixel, because
         auto-pan moves the scale under a drag in flight. */
      t0: this.host.view.viewport().scale.fromPx(from.x0),
      ghost: subtask,
      /* Asked here, once, and drawn from the first frame of the drag: the
         lanes that are closed are marked before the pointer reaches one. */
      refused: mode === "move" ? this.askRefused(subtask, subtask.lane) : NONE_REFUSED,
    };
    this.armedEdges = null;
    this.arm(this.host.view.viewport().scale.toPx(this.host.view.viewport().scale.fromPx(from.x0)), from.y0);
    this.setCursor(mode === "move" ? "grabbing" : "ew-resize");
  }

  /** The pointer of a drag has been here: which edges that arms. */
  private arm(x: number, y: number): { dx: number; dy: number } {
    const view = this.host.view;
    this.armedEdges ??= { x: unarmed(x), y: unarmed(y) };
    return { dx: armedSpeed(this.armedEdges.x, x, view.width), dy: armedSpeed(this.armedEdges.y, y, view.height) };
  }

  /** The held subtask as the data have it now, the ghost carried over to it:
      a drag writes back nothing the data have changed under it. A host may have
      reminted its ids, so where the id is gone or names another task the
      subtask is found again by what it is. Where it is nowhere, the drag ends
      and says so. Null where no drag holds a subtask. */
  private refreshHeld(): Extract<Gesture, { kind: "edit" }> | null {
    const gesture = this.gesture;
    if (gesture.kind !== "edit") return null;
    const data = this.host.data;
    const was = gesture.subtask;
    const same = data.subtaskById.get(was.id);
    /* The object in hand, while the data still hold it: of two with one id the look-up knows only one. */
    const now = data.subtasks.includes(was)
      ? was
      : same?.task === was.task
        ? same
        : data.subtasks.find((s) => s.task === was.task && s.lane === was.lane && s.from === was.from && s.to === was.to);
    if (now === undefined) {
      this.cancelEdit();
      this.host.subtaskGone();
      return null;
    }
    if (now === was) return gesture;
    /* What the drag had not touched follows the data. */
    const g = gesture.ghost;
    const kept = <K extends "from" | "to" | "lane" | "leadIn" | "leadOut">(key: K) => (g[key] === was[key] ? now[key] : g[key]);
    let ghost: Subtask = { ...now };
    if (gesture.mode === "move") {
      const from = kept("from") as number;
      ghost = { ...now, from, to: from + (now.to - now.from), lane: kept("lane") as string };
    } else if (gesture.mode === "stretch-from") ghost = { ...now, from: kept("from") as number };
    else if (gesture.mode === "stretch-to") ghost = { ...now, to: kept("to") as number };
    else if (kept(gesture.mode) !== undefined) ghost = { ...now, [gesture.mode]: kept(gesture.mode) };
    if (entersBlockedTime(ghost, now, data.blocked)) ghost = now;
    const next = { ...gesture, subtask: now, ghost };
    this.gesture = next;
    return next;
  }

  /** The data changed: a drag under way reads its subtask and its ghost anew. */
  dataChanged(): void {
    const edit = this.refreshHeld();
    if (edit === null) return;
    const { x, y } = this.local(this.lastClient.x, this.lastClient.y);
    this.gesture = { ...edit, ghost: this.heldGhost(edit, x, y) };
  }

  /** The finger has been held on a bar: the bar is grabbed, unless the finger
      has become a pan or a pinch in the meantime. */
  private grab(at: { x: number; y: number }): void {
    const gesture = this.gesture;
    if (!this.armed || this.loading || gesture.kind !== "pending") return;
    const { x, y } = this.local(at.x, at.y);
    const { mode, subtask } = this.modeAt(gesture.x0, gesture.y0, true);
    if (mode !== "move" || subtask === null) return;
    this.lastClient = { x: at.x, y: at.y };
    this.dragPoint = { x, y };
    this.startEdit(gesture, mode, subtask);
    this.host.interactionChanged();
  }

  /** The page's own scroll, while a bar is grabbed. Registered as not passive
      by the component: a passive listener cannot cancel it. Before the grab and
      after the lift the swipe is the page's (`viewChanged`). */
  touchMove(event: Event): void {
    if (this.gesture.kind === "edit" && this.touches.has(this.gesture.pointerId)) event.preventDefault();
  }

  pointerUp(event: PointerEvent): void {
    /* Another button let go while the primary one still drags (WebKit says
       pointerup for it) is no drop. */
    if (event.button > 0 && (event.buttons & 1) !== 0) return;
    if (event.pointerType === "touch") {
      this.press.pointerUp();
      this.armed = false;
      this.touches.delete(event.pointerId);
      if (this.gesture.kind === "pinch") {
        /* The finger that stays pans on from where it is, as it would have
           had it been alone from the start. */
        const [rest] = this.touches;
        if (this.touches.size === 1 && rest !== undefined) {
          this.gesture = { kind: "pan", pointerId: rest[0], lastX: rest[1].x, lastY: rest[1].y };
        } else if (this.touches.size === 0) {
          this.gesture = { kind: "none" };
        } else {
          /* Another pair goes on: from its own distance, not the old pair's. */
          this.gesture = this.pinch();
        }
        return;
      }
    }
    const gesture = this.gesture;
    const { x, y } = this.local(event.clientX, event.clientY);
    if (gesture.kind === "pending" && gesture.pointerId === event.pointerId) {
      this.gesture = { kind: "none" };
      this.click(event.clientX, event.clientY, x, y);
      if (event.pointerType === "touch") this.tap(x, y);
    } else if (gesture.kind === "pan" && gesture.pointerId === event.pointerId) {
      this.gesture = { kind: "none" };
      this.setCursor("default");
      /* A finger that lifts is nowhere: it shows nothing where it was. */
      if (event.pointerType !== "touch") this.hoverAt(event.clientX, event.clientY, x, y);
    } else if (gesture.kind === "edit" && gesture.pointerId === event.pointerId) {
      /* A grab lifted outside the plot is let go: nothing is reported. */
      if (event.pointerType === "touch" && (x < 0 || y < 0 || x > this.host.view.width || y > this.host.view.height)) {
        this.cancelEdit();
        return;
      }
      const edit = this.refreshHeld();
      if (edit === null) return;
      this.stopAutoPan();
      this.closeGestureFolds();
      this.gesture = { kind: "none" };
      /* The ghost never stands on a refused lane - it stayed where it was
         allowed - so what is reported is what the planner saw. The rule is
         asked once more all the same, because it may have changed while the
         drag ran; where it now turns the lane down, the LANE is dropped and
         the move in time survives. One refusal costs the planner one half of
         the gesture, not both. */
      const kept = edit.ghost.lane === edit.subtask.lane || this.allowed(edit.subtask, edit.ghost.lane);
      const intents = this.intentsOf(edit.subtask, edit.ghost, edit.mode).filter(
        (intent) => kept || intent.kind !== "lane",
      );
      this.refused = false;
      this.blocked = false;
      this.cursor = "default";
      this.host.interactionChanged();
      for (const intent of intents) this.host.handlers().onIntent?.(intent);
      /* The pointer is where it let go, not where it picked the bar up. */
      if (event.pointerType !== "touch") this.hoverAt(event.clientX, event.clientY, x, y);
    }
  }

  /** While a drag is in flight near an edge, pans along once per frame and
      moves the ghost with the view. Stops by itself when the drag ends or the
      pointer leaves the zone. */
  private autoPan(): void {
    if (this.panFrame !== 0 || typeof requestAnimationFrame !== "function") return;
    const step = (now = performance.now()) => {
      this.panFrame = 0;
      const gesture = this.gesture.kind === "edit" ? this.refreshHeld() : this.gesture;
      if (gesture === null || (gesture.kind !== "edit" && gesture.kind !== "place")) return;
      const view = this.host.view;
      const { x, y } = this.local(this.lastClient.x, this.lastClient.y);
      const speed = this.arm(x, y);
      if (speed.dx === 0 && speed.dy === 0) {
        this.panTime = null;
        return;
      }
      const elapsed = this.panTime === null ? 1000 / 60 : now - this.panTime;
      this.panTime = now;
      const dx = autoPanStep(speed.dx, elapsed, view.width);
      const dy = autoPanStep(speed.dy, elapsed);
      const panned = view.pan(dx, dy);
      if (!panned.moved) return;
      this.dragPoint = { x, y };
      if (gesture.kind === "edit") {
        this.gesture = { ...gesture, ghost: this.heldGhost(gesture, x, y) };
      } else {
        const wanted = this.placeGhost(gesture.item, x, y, gesture.refused);
        this.refused = wanted.refused;
        this.blocked = wanted.blocked;
        this.gesture = { ...gesture, ghost: wanted.ghost ?? gesture.ghost };
      }
      this.host.viewMoved(panned.time);
      this.panFrame = requestAnimationFrame(step);
    };
    this.panFrame = requestAnimationFrame(step);
  }

  private stopAutoPan(): void {
    if (this.panFrame !== 0) cancelAnimationFrame(this.panFrame);
    this.panFrame = 0;
    this.panTime = null;
  }

  pointerCancel(event: PointerEvent): void {
    const gesture = this.gesture;
    /* The cancel of a finger that was not heard is not the drag's. */
    if ("pointerId" in gesture && gesture.pointerId !== event.pointerId && !this.touches.has(event.pointerId)) return;
    this.press.pointerCancel();
    this.armed = false;
    this.touches.delete(event.pointerId);
    this.closeGestureFolds();
    this.cancelEdit();
    this.gesture = { kind: "none" };
    this.setCursor("default");
  }

  /** Reads the hover anew where the pointer already is - after the data
      changed under it. A drop that moves a subtask changes what lies under the
      pointer without the pointer moving, and a tooltip still naming the old
      times would be a lie. Nothing is reported: no interaction happened. */
  refreshHover(): void {
    /* The keys' hover is read anew by its id, by the keys (`sceneKeys.ts`). */
    if (!this.idle || this.hoverKey === "nothing" || this.byKeyboard) return;
    const { x, y } = this.hoverPoint;
    const hit = this.host.view.hitAt(x, y);
    this.hover = hit;
    this.hoverKey = keyOf(hit);
  }

  pointerLeave(pointerType?: string): void {
    if (this.gesture.kind !== "none" || this.byKeyboard) return;
    /* A finger leaves as it lifts, the tap's tooltip with it. */
    if (pointerType === "touch" && this.tapped) return;
    this.tapped = false;
    this.setHover({ kind: "nothing" }, "nothing");
  }

  /** Escape while a drag is in flight: the ghost goes, and nothing is reported.
      It ends a drag from outside as it ends one inside. */
  cancelEdit(): boolean {
    if (this.gesture.kind !== "edit" && this.gesture.kind !== "place") return false;
    this.stopAutoPan();
    this.closeGestureFolds();
    /* The hover is from where the bar was picked up; the next move reads anew. */
    if (this.gesture.kind === "edit") this.setHover({ kind: "nothing" }, "nothing");
    this.gesture = { kind: "none" };
    this.refused = false;
    this.blocked = false;
    this.cursor = "default";
    this.host.interactionChanged();
    return true;
  }

  /** The plot goes away: no release will come for what is pressed. */
  reset(): void {
    if (typeof document !== "undefined") releaseSelection();
    this.cancelEdit();
    this.press.dispose();
    this.armed = false;
    this.touches.clear();
    this.gesture = { kind: "none" };
    this.cursor = "default";
  }

  contextMenu(event: MouseEvent): void {
    /* A right click during a drag opens nothing: a menu would take the pointer
       from the drag. */
    if (this.editing) event.preventDefault();
    this.dropTooltip();
    if (this.host.handlers().onInteraction === undefined) return;
    event.preventDefault();
    /* Android fires one for the long press that grabs a bar; it is the grab's.
       A loading plan takes no pointer. */
    if (this.armed || this.editing || this.loading) return;
    /* The menu key and Shift+F10 carry coordinates of the browser's choosing:
       where the keys hold the hover, the menu is about their target. */
    if (this.byKeyboard && event.button !== 2 && this.gesture.kind === "none") {
      const at = this.hoverPoint;
      const client = this.client(at.x, at.y);
      this.report("contextmenu", this.hover, client.x, client.y, at.x, at.y);
      return;
    }
    const { x, y } = this.local(event.clientX, event.clientY);
    this.report("contextmenu", this.host.view.hitAt(x, y), event.clientX, event.clientY, x, y);
  }

  /** The wheel, as every scrolling area has it:
      vertical scrolls the lanes, and lets the page scroll on once they are at
      their end; Ctrl or ⌘ zooms - a trackpad pinch arrives as a wheel with
      Ctrl -; horizontal or Shift pans through time. */
  wheel(event: WheelEvent): void {
    const view = this.host.view;
    this.untap();
    /* Over the lane headers too, which lie left of the plot: a zoom there
       holds the plot's first instant still. */
    const x = Math.max(0, Math.min(view.width, this.local(event.clientX, event.clientY).x));
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.height : 1;
    const dx = event.deltaX * unit;
    const dy = event.deltaY * unit;
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      /* A pinch sends small deltas in pixels, a mouse wheel large ones - or
         lines, which are a wheel however few. */
      const rate = event.deltaMode === 0 && Math.abs(dy) < 50 ? 0.01 : 0.0015;
      if (view.zoomAt(x, Math.exp(dy * rate))) this.host.viewMoved(true);
      return;
    }
    if (Math.abs(dx) > Math.abs(dy) || event.shiftKey) {
      event.preventDefault();
      const panned = view.pan(event.shiftKey && dx === 0 ? dy : dx, 0);
      if (panned.moved) this.host.viewMoved(panned.time);
      return;
    }
    const room = dy > 0 ? view.maxScroll() - view.scrollY : view.scrollY;
    if (dy === 0 || room <= 0) return;
    event.preventDefault();
    const scrolled = view.pan(0, dy);
    if (scrolled.moved) this.host.viewMoved(scrolled.time);
  }

  private click(clientX: number, clientY: number, x: number, y: number): void {
    const hit = this.host.view.hitAt(x, y);
    const task =
      hit.kind === "subtask" ? hit.subtask.task : hit.kind === "dependency" ? this.host.data.taskOfDependency(hit.dependency) : null;
    this.host.select(task, hit.kind === "subtask" ? hit.subtask.id : null);
    this.report("click", hit, clientX, clientY, x, y);
  }

  /** A tap on a bar shows its tooltip, as a resting pointer would. Reported as
      the click it is and as no hover. */
  private tap(x: number, y: number): void {
    const hit = this.host.view.hitAt(x, y);
    if (hit.kind !== "subtask") return;
    this.byKeyboard = false;
    this.hoverPoint = { x, y };
    this.setHover(hit, keyOf(hit));
    this.tapped = true;
    this.tooltipDropped = false;
    this.host.hoverChanged();
  }

  /** Takes a tap's tooltip away. */
  untap(): void {
    if (!this.tapped) return;
    this.tapped = false;
    this.setHover({ kind: "nothing" }, "nothing");
  }

  private hoverAt(clientX: number, clientY: number, x: number, y: number): void {
    const hit = this.host.view.hitAt(x, y);
    const key = keyOf(hit);
    const { mode } = this.modeAt(x, y);
    this.setCursor(mode === "move" ? "grab" : mode === "stretch-from" || mode === "stretch-to" ? "ew-resize" : "default");
    this.hoverPoint = { x, y };
    if (key === this.hoverKey) {
      if (key !== this.droppedOn) this.tooltipDropped = false;
      /* The tooltip follows the pointer along its target. */
      if (hit.kind === "subtask" || hit.kind === "dependency" || hit.kind === "milestone" || hit.kind === "blocked") this.host.hoverChanged();
      return;
    }
    this.setHover(hit, key);
    this.report("hover", hit, clientX, clientY, x, y);
  }

  /** The keyboard sets the hover: drawn, and its tooltip shown, as the
      pointer's would be - and reported to nobody, since `onInteraction`
      speaks of pointer positions. `nothing` hands the hover back. */
  setKeyboardHover(hit: ScheduleHit, point: { x: number; y: number }): void {
    this.byKeyboard = hit.kind !== "nothing";
    this.tapped = false;
    this.hoverPoint = point;
    this.hover = hit;
    this.hoverKey = keyOf(hit);
    this.host.interactionChanged();
  }

  private dropTooltip(): void {
    this.tooltipDropped = true;
    this.droppedOn = this.hoverKey;
    this.host.hoverChanged();
  }

  private setHover(hit: ScheduleHit, key: string): void {
    if (key === this.hoverKey) return;
    this.tooltipDropped = false;
    this.hoverKey = key;
    this.hover = hit;
    this.host.hoverChanged();
  }

  private setCursor(cursor: string): void {
    if (cursor === this.cursor) return;
    this.cursor = cursor;
    this.host.hoverChanged();
  }

  private touchDistance(): number {
    const [a, b] = [...this.touches.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private pinch(): Extract<Gesture, { kind: "pinch" }> {
    const [a, b] = [...this.touches.values()];
    return { kind: "pinch", distance: this.touchDistance(), centre: a && b ? (a.x + b.x) / 2 : 0 };
  }

  /* ---------------------------------------------------------------- */
  /* Dragging work in from outside                                     */
  /* ---------------------------------------------------------------- */

  /** An HTML drag over the plot. While the caller has declared what it is
      dragging and handles the place intent, the drop is accepted and a ghost
      shows where the work would land. */
  dragOver(event: DragEvent, placing: PlacingItem | null): void {
    const view = this.host.view;
    if (this.loading || placing === null || !view.options.intents.includes("place")) return;
    const { x, y } = this.local(event.clientX, event.clientY);
    /* Off the rows entirely - not merely over a folded group, which is where
       resting opens one. */
    if (view.laneIdAt(y) === null && view.foldedGroupAt(y) === null) {
      this.clearPlacing();
      return;
    }
    event.preventDefault();
    this.restOver(y);
    /* Asked at the first `dragOver` and held from there: before that moment
       there is no gesture to hold an answer for. */
    const refused =
      this.gesture.kind === "place"
        ? this.gesture.refused
        : /* Work dragged in sits on no lane until it is dropped. Where the
             pointer is not over one either, the rule is asked about an item
             whose own lane is empty - which is the truth of it: `canMoveTo`
             is asked ABOUT a lane, and the one this item is on is none. */
          this.askRefused(this.askedFor(placing, this.onLane(y) ?? "", x), null);
    const wanted = this.placeGhost(placing, x, y, refused);
    this.refused = wanted.refused;
    this.blocked = wanted.blocked;
    this.setCursor(wanted.refused || wanted.blocked ? "not-allowed" : "default");
    /* Refused, and the drag already stands somewhere allowed: the ghost stays
       there and says why, exactly as a drag inside the plot does. */
    const standing = this.gesture.kind === "place" ? this.gesture.ghost : null;
    const ghost = wanted.ghost ?? (wanted.refused || wanted.blocked ? standing : null);
    /* The drop effect follows the GHOST and not the pointer. A ghost is the
       promise of where a drop lands, and the browser would break that promise
       if it were told "none" here: it then delivers
       no drop at all, and a release over a refused lane would place nothing
       while the ghost still stood on a lane that allowed it. So "none" is said
       exactly when nothing WOULD be placed - when no ghost stands anywhere -
       and the refusal itself is said in the three channels that do not cost
       the gesture: the marked lanes, the cursor and the tether. */
    if (event.dataTransfer !== null) event.dataTransfer.dropEffect = ghost === null ? "none" : "copy";
    if (ghost === null) return;
    this.lastClient = { x: event.clientX, y: event.clientY };
    this.dragPoint = { x, y };
    const underWay = this.gesture.kind === "place";
    if (!underWay) this.armedEdges = null;
    this.arm(x, y);
    this.gesture = { kind: "place", ghost, item: placing, refused };
    if (underWay) this.host.hoverChanged();
    else this.host.interactionChanged();
    /* Held at an edge, a drag from outside pans the plot along as one inside
       it does - and a native drag stops sending events when it holds still, so
       the frame loop is what carries it. */
    this.autoPan();
  }

  /** The ghost of a drag from outside at a point on the plot: none off the
      lanes, none where the caller refuses that lane and none where it would
      cover blocked time - which the answer says apart, because they mean
      different things to the drag. */
  private placeGhost(
    placing: PlacingItem,
    x: number,
    y: number,
    refused: ReadonlySet<string>,
  ): { ghost: Subtask | null; refused: boolean; blocked: boolean } {
    const lane = this.onLane(y);
    if (lane === null) return { ghost: null, refused: false, blocked: false };
    /* Work dragged in may not land where placed work may not go either. */
    if (refused.has(lane)) return { ghost: null, refused: true, blocked: false };
    const ghost = { ...this.askedFor(placing, lane, x), id: PLACING };
    if (entersBlockedTime(ghost, null, this.host.data.blocked)) return { ghost: null, refused: false, blocked: true };
    return { ghost, refused: false, blocked: false };
  }

  /** The dragged item as a subtask, under the caller's key for it - not the
      internal sentinel: the rule is asked about the thing the application says
      it is dragging, and the ghost only afterwards takes the sentinel. */
  private askedFor(placing: PlacingItem, lane: string, x: number): Subtask {
    const from = this.snapInside(this.host.view.timeAt(x), this.snapStep());
    return {
      id: placing.item,
      task: placing.task,
      lane,
      from,
      to: from + placing.duration,
      ...(placing.leadIn === undefined ? {} : { leadIn: placing.leadIn }),
      ...(placing.leadOut === undefined ? {} : { leadOut: placing.leadOut }),
    };
  }

  /** The drop: the place intent, and the ghost goes. Off every lane, or with
      nothing declared, nothing is reported. */
  drop(event: DragEvent): void {
    const gesture = this.gesture;
    if (gesture.kind !== "place") return;
    event.preventDefault();
    const { ghost, item } = gesture;
    this.stopAutoPan();
    this.closeGestureFolds();
    this.gesture = { kind: "none" };
    this.refused = false;
    this.blocked = false;
    this.cursor = "default";
    this.host.interactionChanged();
    /* Asked again at the drop, as a drag within the plot asks: the held set
       may be a moment old, and a rule that changed while the drag ran holds
       either way. There is no other half to save here - a place is one intent -
       so a refusal at the drop reports nothing. */
    if (!this.allowed({ ...ghost, id: item.item }, ghost.lane)) return;
    const intent: PlaceIntent = {
      kind: "place",
      item: item.item,
      task: ghost.task,
      lane: ghost.lane,
      from: ghost.from,
      to: ghost.to,
      ...(ghost.leadIn === undefined ? {} : { leadIn: ghost.leadIn }),
      ...(ghost.leadOut === undefined ? {} : { leadOut: ghost.leadOut }),
    };
    this.host.handlers().onIntent?.(intent);
  }

  /** The drag left the plot, or the application stopped dragging - which is
      also how Escape arrives: the browser ends its own drag and sends a leave
      and a `dragend`, since it delivers no key events while a native drag
      runs. */
  clearPlacing(): void {
    this.refused = false;
    this.blocked = false;
    /* Told also where no ghost ever stood: over a refused lane the cursor is all a drag changed. */
    this.setCursor("default");
    this.closeGestureFolds();
    if (this.gesture.kind !== "place") return;
    this.stopAutoPan();
    this.gesture = { kind: "none" };
    this.host.interactionChanged();
  }

  /* ---------------------------------------------------------------- */
  /* Ghost and intents                                                 */
  /* ---------------------------------------------------------------- */

  snapStep(): SnapRaster {
    const snap = this.host.view.options.snap;
    /* The raster of the lines as drawn: the band may draw a finer step than the zoom alone gives. */
    if (snap === "ticks") return { step: this.host.view.bands().step, offset: 0 };
    if (snap === false) return { step: 0, offset: 0 };
    return typeof snap === "number" ? { step: snap, offset: 0 } : snap;
  }

  /** The ghost of a drag inside the plot at a point - or, where that would
      put the work into blocked time it did not already cover, the ghost where
      it last stood. It is held, not clamped: a pointer carried on past the
      blocked time takes the ghost along again. */
  private heldGhost(gesture: Extract<Gesture, { kind: "edit" }>, x: number, y: number): Subtask {
    const wanted = this.ghostFor(gesture, x, y);
    this.blocked = entersBlockedTime(wanted, gesture.subtask, this.host.data.blocked);
    return this.blocked ? gesture.ghost : wanted;
  }

  private ghostFor(gesture: Extract<Gesture, { kind: "edit" }>, x: number, y: number): Subtask {
    const view = this.host.view;
    const s = gesture.subtask;
    const step = this.snapStep();
    const intents = view.options.intents;
    const at = this.snapInside(view.timeAt(x), step, gesture.mode === "stretch-to" || gesture.mode === "leadOut" ? "end" : "start");
    switch (gesture.mode) {
      case "move": {
        let from = s.from;
        /* A drag straight across the lanes asks for no new time: snapping a
           start that lies off the raster would report a move nobody made. */
        const scale = view.viewport().scale;
        const delta = scale.fromPx(x) - gesture.t0;
        if (intents.includes("move") && Math.abs(delta * scale.m) >= CLICK_SLOP) from = this.shifted(s.from, delta, step);
        let lane = gesture.ghost.lane;
        if (intents.includes("lane")) {
          /* Over the lane it was taken from the drag asks for no other one,
             wherever the data have moved the bar since. */
          const over = this.onLane(y);
          const wanted = over === null ? lane : over === gesture.lane0 ? s.lane : over;
          /* A lane the subtask may not go to is refused, and the ghost stays
             where it last stood: a planner always sees where a drop would
             land, and never somewhere it could not. The set was asked when the
             drag took hold and is only read here. */
          this.refused = gesture.refused.has(wanted);
          if (!this.refused) lane = wanted;
        } else {
          this.refused = false;
        }
        return { ...s, from, to: from + (s.to - s.from), lane };
      }
      /* A main time is at least a step or a minute, and the floor never turns a
         shortening into a lengthening: a bar already shorter keeps its end. */
      case "stretch-from": {
        const floor = s.to - Math.max(step.step, MINUTE);
        return { ...s, from: Math.min(at, at >= s.from ? Math.max(s.from, floor) : floor) };
      }
      case "stretch-to": {
        const floor = s.from + Math.max(step.step, MINUTE);
        return { ...s, to: Math.max(at, at <= s.to ? Math.min(s.to, floor) : floor) };
      }
      case "leadIn":
        return { ...s, leadIn: Math.max(0, s.from - at) };
      case "leadOut":
        return { ...s, leadOut: Math.max(0, at - s.to) };
    }
  }

  /** A time moved by an amount of WORKING time and snapped: how a drag moves
      a start. */
  shifted(time: number, delta: number, step: SnapRaster): number {
    const calendar = calendarFrom(this.host.view.options.calendar);
    const moved = toWorkingTimeClamped(time, calendar) + delta;
    const wall = wallClockWithin(moved, calendar);
    return this.snapInside(wall, step);
  }

  /** A time moved by a key: one step of the raster on the clock, snapped, and
      on to the next raster line where that lands on the place on the axis it
      started from - nights and weekends are stepped across. */
  stepped(time: number, delta: number, step: SnapRaster, side: "start" | "end"): number {
    const calendar = calendarFrom(this.host.view.options.calendar);
    const here = toWorkingTimeClamped(time, calendar);
    const forward = delta > 0;
    const first = calendar.intervals[0]?.from ?? -Infinity;
    const last = calendar.intervals[calendar.intervals.length - 1]?.to ?? Infinity;
    // shortcut: at most 100 000 raster lines over one removed stretch; jump the gap if a plan ever has more.
    for (let k = 1; k <= 100_000; k++) {
      const at = time + k * delta;
      const next = this.snapInside(at, step, side);
      if ((forward ? next > time : next < time) && toWorkingTimeClamped(next, calendar) !== here) return next;
      if (forward ? at > last : at < first) break;
    }
    return time;
  }

  /** Snapped - and, where the raster lands in time the calendar removes, moved
      to the seam. There a start takes the opening, from which time counts
      again, and an end the closing time before it. An intent never asks for a
      time nobody works. */
  private snapInside(time: number, step: SnapRaster, side: "start" | "end" = "start"): number {
    const snapped = snapTime(time, step, this.host.view.options.timeZone);
    const calendar = calendarFrom(this.host.view.options.calendar);
    if (calendar.intervals.length === 0) return snapped;
    const working = toWorkingTimeClamped(snapped, calendar);
    const seam = side === "end" ? calendar.offsets.indexOf(working) : -1;
    return seam > 0 ? calendar.intervals[seam - 1]!.to : toWallClock(working, calendar);
  }

  private intentsOf(original: Subtask, ghost: Subtask, mode: EditMode): Intent[] {
    const intents: Intent[] = [];
    const allowed = this.host.view.options.intents;
    const { id } = original;
    if (mode === "move") {
      if (ghost.from !== original.from && allowed.includes("move")) intents.push({ kind: "move", subtask: id, from: ghost.from, to: ghost.to });
      if (ghost.lane !== original.lane && allowed.includes("lane")) intents.push({ kind: "lane", subtask: id, lane: ghost.lane });
    } else if (mode === "stretch-from" || mode === "stretch-to") {
      if (ghost.from !== original.from || ghost.to !== original.to) intents.push({ kind: "stretch", subtask: id, from: ghost.from, to: ghost.to });
    } else if (mode === "leadIn") {
      if ((ghost.leadIn ?? 0) !== (original.leadIn ?? 0)) intents.push({ kind: "leadIn", subtask: id, leadIn: ghost.leadIn ?? 0 });
    } else if ((ghost.leadOut ?? 0) !== (original.leadOut ?? 0)) {
      intents.push({ kind: "leadOut", subtask: id, leadOut: ghost.leadOut ?? 0 });
    }
    return intents;
  }

  /** The lane the ghost came from - the only other lane a drag can touch. */
  private ghostHome(gesture: Extract<Gesture, { kind: "edit" | "place" }>): string {
    return gesture.kind === "edit" ? gesture.subtask.lane : gesture.ghost.lane;
  }

  /** The findings the ghost would create, assessed as if it were data - the
      ghost of a drag from outside is added to the data, the ghost of a drag
      inside it replaces the subtask it came from.

      Only the two lanes a drag can touch are assessed, the one the ghost is
      over and the one it came from: an overlap is a finding of one lane, and
      every other lane's overlaps are the ones already assessed. That is what
      keeps a plan of hundreds of tasks fluid while a drag runs, since this is
      computed on every pointer movement. */
  private ghostFindings(ghost: Subtask, home: string): { overlaps: Overlap[]; violated: ViolatedDependency[] } {
    const data = this.host.data;
    /* Asked for the label and for the canvas, and again at every pointer move:
       within one raster step the ghost is the same. */
    const inputs = [ghost.id, ghost.lane, ghost.from, ghost.to, ghost.leadIn, ghost.leadOut, home, data.subtasks, data.dependencies];
    if (this.assessed?.inputs.every((value, i) => value === inputs[i])) return this.assessed.found;
    const onLane = (s: Subtask) => s.lane === ghost.lane || s.lane === home;
    const others = data.subtasks.filter((s) => s.id !== ghost.id && onLane(s));
    const assessed = [...others, ghost];
    const own = (o: Overlap) => o.first === ghost.id || o.second === ghost.id;
    /* A dependency is judged against both its ends, wherever they lie. */
    const touching = data.dependencies.filter((t) => predecessorOf(t) === ghost.id || successorOf(t) === ghost.id);
    const ends = ghost.id === PLACING ? data.subtasks : data.subtasks.map((s) => (s.id === ghost.id ? ghost : s));
    const found = { overlaps: overlaps(assessed).filter(own), violated: violatedDependencies(ends, touching) };
    this.assessed = { inputs, found };
    return found;
  }
}
