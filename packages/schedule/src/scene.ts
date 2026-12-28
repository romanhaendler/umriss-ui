/* The scene of one schedule: the four parts put together.

   Built in the image of the charts' scene (ADR-0022): the children register and
   render nothing, the canvas is drawn in a frame of its own, and the DOM parts -
   lane headers, both bands, the ghost's label and the grips - read one snapshot
   through `useSyncExternalStore`. Canvas access happens only once the scene is
   bound, never while rendering, so the component renders on a server and in a
   DOM without a canvas.

   The parts, each with one reason to change:
     sceneData.ts      what is registered, and what follows from it
     sceneView.ts      what is in view, the layout and the hit
     sceneDraw.ts      the two canvases
     sceneGestures.ts  pointer, wheel and pinch; the ghost and the intents
     sceneKeys.ts      the keyboard's walk, selection and edits; the readout
   What stays here is what joins them: the selection, the snapshot, the binding
   to the DOM and the frame the drawing runs in.

   The data is the caller's and stays as it came (ADR-0023). */

import type { ReactNode } from "react";
import { HOUR, subscribeTheme, toWorkingTimeClamped } from "@umriss-ui/charts";
import { zoneDayStart, zoneFields, zoneInstant } from "@umriss-ui/core";
import { resolveAppearance } from "./appearance";
import { barLabelBox, LABEL_LINE, inView, milestoneMark, slotAt, xOf, axisTime } from "./geometry";
import { SceneData, type GroupConfig, type LaneConfig, type LayerConfig, type ScheduleTooltipTarget } from "./sceneData";
import type { Subtask } from "./model";
import { barFace, labelInk, washesAt, drawData, drawOverlay, prepareCanvas, resolveSceneColours, sameColours, workColour, type Colours } from "./sceneDraw";
import { SceneGestures, type GhostSummary, type PlacingItem, type SceneHandlers } from "./sceneGestures";
import { SceneKeys, type Spoken } from "./sceneKeys";
import { SceneView, type SceneOptions, type Bands } from "./sceneView";
import { wallClockWithin } from "./timeAxis";
import { defaultSpan, onlyKnown, validSpan, viewKey, type ScheduleView } from "./view";

export type { GroupConfig, LaneConfig, LayerConfig, ScheduleTooltipTarget } from "./sceneData";
export type { SceneOptions, ScheduleHit } from "./sceneView";
export type { SceneHandlers, ScheduleInteraction, PlacingItem } from "./sceneGestures";
export type { Spoken } from "./sceneKeys";

/** One row's header, as the DOM renders it. */
export interface ScheduleHeader {
  /** The row's own key - a lane id or a group id; they cannot collide, because
      a group is never a lane (ADR-0025). */
  readonly key: string;
  readonly kind: "lane" | "groupHead" | "miniature";
  /** The lane this row is, where it is one. */
  readonly lane: string | undefined;
  /** The group this row is, where it is one. */
  readonly group: string | undefined;
  readonly label: ReactNode;
  /** How deep it lies, for the indent of its header. */
  readonly depth: number;
  /** The groups this row lies inside, outermost first. */
  readonly within: readonly string[];
  /** How many real lanes it holds - a lane holds itself. */
  readonly lanes: number;
  /** Whether this group is folded; undefined for a lane. */
  readonly collapsed: boolean | undefined;
  readonly top: number;
  readonly height: number;
}

export interface ScheduleSnapshot extends Bands {
  readonly width: number;
  readonly height: number;
  readonly scrollY: number;
  /** One entry per ROW of the plot, in the order they stand: a lane's header,
      an open group's head, or a folded group's one row. What a header shows
      and where it sits follows from this and from nothing else. */
  readonly headers: readonly ScheduleHeader[];
  /** The root font size over 16 px, 1 at the default size and below. */
  readonly fontScale: number;
  /** The ghost's label while a drag is in flight. */
  readonly ghost: GhostSummary | null;
  /** The lead-in and lead-out grips of the selected subtask. */
  readonly grips: readonly { readonly kind: "leadIn" | "leadOut"; readonly x: number; readonly y: number; readonly height: number }[];
  readonly cursor: string;
  /** The tooltip's target, the point it stands at and, in the plot, what it is
      not to cover: the bar or mark, or the point alone. There while the pointer
      rests on it and nothing is dragged. */
  readonly tooltip: {
    readonly target: ScheduleTooltipTarget;
    readonly x: number;
    readonly y: number;
    readonly around: { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number };
  } | null;
  /** The plan is on its way: no new drag, hover or key intent. */
  readonly loading: boolean;
  /** The now line's x on the plot, or null. */
  readonly now: number | null;
  /** The visible main time of every subtask in view, for the labels a caller
      writes into the bars. */
  readonly bars: readonly {
    readonly subtask: Subtask;
    readonly x: number;
    readonly width: number;
    readonly y: number;
    readonly height: number;
    /** Which colour reads on the bar under it (`labelInk`). */
    readonly on: "dark" | "light" | "white" | "black";
  }[];
  /** Whether the plan holds nothing to draw: no subtask, milestone or blocked time. */
  readonly empty: boolean;
  /** The plan's table, once a `DataTable` is declared: the id its panel
      carries and whether it is open. */
  readonly dataTable: { readonly id: string; readonly open: boolean } | null;
  /** What the live region reads, set once the keys rest. */
  readonly spoken: Spoken | null;
  /** What the plot is described by the plan's lanes and findings, the
      subtasks in view and the visible span in wall-clock time. */
  readonly summary: {
    readonly lanes: number;
    readonly subtasks: number;
    readonly from: number;
    readonly to: number;
    readonly overlaps: number;
    readonly violated: number;
    /** Subtasks in blocked time, counted once per blocked interval covered. */
    readonly blocked: number;
    /** Milestones of the plan, whichever layer declared them. */
    readonly milestones: number;
    /** Blocked times of the plan that have a place on the axis. */
    readonly blockedTimes: number;
  };
}

const EMPTY_SNAPSHOT: ScheduleSnapshot = {
  width: 0,
  height: 0,
  scrollY: 0,
  headers: [],
  days: [],
  daysPerDate: 1,
  dayWidth: 0,
  months: [],
  monthRun: 0,
  ticks: [],
  step: HOUR,
  seams: [],
  fontScale: 1,
  ghost: null,
  grips: [],
  cursor: "default",
  tooltip: null,
  loading: false,
  now: null,
  bars: [],
  empty: false,
  dataTable: null,
  spoken: null,
  summary: { lanes: 0, subtasks: 0, from: 0, to: 0, overlaps: 0, violated: 0, blocked: 0, milestones: 0, blockedTimes: 0 },
};

export class ScheduleScene {
  readonly data = new SceneData(() => this.dataChanged());
  readonly view = new SceneView(this.data);
  readonly gestures: SceneGestures;
  readonly keys: SceneKeys;

  private handlersNow: SceneHandlers = {};
  private placing: PlacingItem | null = null;
  private controlledTask: string | null | undefined = undefined;
  private ownTask: string | null = null;
  private selected: string | null = null;
  /** Which **Lane group**s are folded. Folding changes the view and not the
      plan, so it is no **Intent** (ADR-0025). */
  private folded: readonly string[];
  /** The span the view names, in wall-clock time - null while it names none
      and the schedule shows the subtasks' extent. */
  private domainInView: readonly [number, number] | null;
  /** Whether the extent has been put in view since the view stopped naming a
      span. Once, and not after every change of the data: a bar the planner
      dragged past the end must not make the whole plan jump. */
  private fitted = false;
  /** The view as `useSchedule` reads it - a new object only when its content
      changed. */
  private viewNow: ScheduleView;
  private readonly viewListeners = new Set<() => void>();
  /** Whether the planner, a setter or `setView` has changed the view
      yet. Until then a change is the start losing the groups no LaneGroup
      declares - where the schedule starts, not a change to report. */
  private actedOn = false;
  get acted(): boolean {
    return this.actedOn;
  }

  private root: HTMLElement | null = null;
  private plot: HTMLElement | null = null;
  private dataCanvas: HTMLCanvasElement | null = null;
  private overlayCanvas: HTMLCanvasElement | null = null;
  private colours: Colours | null = null;
  /** The data changed since the colours were resolved. */
  private coloursStale = false;
  /** Literal colours as the probe resolved them, by their text, until the theme changes. */
  private readonly painted = new Map<string, string>();
  /** Set once a component holds the scene: a change of its parts then waits for `settle`. */
  private attached = false;
  private settling = false;
  private frame = 0;
  /** Whether the data canvas is out of date; a hover alone leaves it be. */
  private dataStale = true;
  /** A pan or zoom whose consequences wait for the frame. */
  private movePending = false;
  private domainFrame = 0;
  /** While the page is printed: the screen's view, to go back to. */
  private paper: { width: number; height: number; scrollY: number } | null = null;
  private unsubscribeTheme: (() => void) | null = null;
  private density: MediaQueryList | null = null;
  private snapshot: ScheduleSnapshot = EMPTY_SNAPSHOT;
  private dataTable: { id: string; open: boolean } | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(initial: ScheduleView = {}) {
    this.folded = initial.folded ?? [];
    this.domainInView = validSpan(initial.domain);
    /* No calendar is known yet: working time is the wall clock, and the first
       options carry the span over into theirs. */
    if (this.domainInView !== null) this.view.showWall(this.domainInView);
    this.viewNow = this.currentView();
    this.gestures = new SceneGestures({
      data: this.data,
      view: this.view,
      plotElement: () => this.plot,
      handlers: () => this.handlersNow,
      selectedSubtask: () => this.selected,
      select: (task, subtask) => this.select(task, subtask),
      viewChanged: () => this.viewChanged(),
      viewMoved: (time) => this.viewMoved(time),
      subtaskGone: () => this.keys.sayGone(),
      interactionChanged: () => this.interactionChanged(),
      hoverChanged: () => this.hoverChanged(),
    });
    this.keys = new SceneKeys({
      data: this.data,
      view: this.view,
      gestures: this.gestures,
      handlers: () => this.handlersNow,
      visibleDomain: () => this.visibleDomain(),
      select: (task, subtask) => this.select(task, subtask),
      selection: () => ({
        task: this.selectedTask,
        subtask: this.selectedSubtask,
        /* A selection the caller holds and hears nothing about cannot be cleared from here. */
        clearable: this.selectedTask !== null && (this.controlledTask === undefined || this.handlersNow.onSelectedTaskChange !== undefined),
      }),
      viewMoved: (time) => this.viewMoved(time),
      zoomBy: (x, factor) => {
        if (this.view.zoomAt(x, factor)) this.viewMoved(true);
      },
      fitWork: () => this.setDomain(null),
      spokenChanged: () => this.publish(),
    });
  }

  /* ---------------------------------------------------------------- */
  /* Registration and options                                          */
  /* ---------------------------------------------------------------- */

  /** From here on the parts of one commit are taken together: the component
      calls `settle` after their effects, and a microtask does where only a
      part rendered. A bare scene takes each change at once. */
  attach(): void {
    this.attached = true;
  }

  settle = (): void => {
    this.settling = false;
    this.data.takeOrder();
    if (this.data.changedSinceRebuild) this.viewChanged();
  };

  private dataChanged(): void {
    if (!this.attached) return this.viewChanged();
    /* One microtask, however many parts changed. */
    if (this.settling) return;
    this.settling = true;
    queueMicrotask(this.settle);
  }

  registerLane = (config: LaneConfig, id?: number): number => this.data.registerLane(config, id);
  updateLane = (id: number, config: LaneConfig): void => this.data.updateLane(id, config);
  unregisterLane = (id: number): void => this.data.unregisterLane(id);
  registerGroup = (config: GroupConfig, id?: number): number => this.data.registerGroup(config, id);
  updateGroup = (id: number, config: GroupConfig): void => this.data.updateGroup(id, config);
  unregisterGroup = (id: number): void => this.data.unregisterGroup(id);
  registerLayer = (config: LayerConfig, id?: number): number => this.data.registerLayer(config, id);
  updateLayer = (id: number, config: LayerConfig): void => this.data.updateLayer(id, config);
  unregisterLayer = (id: number): void => this.data.unregisterLayer(id);

  /** The plan's table (one per schedule) registers under its panel's id and
      starts closed; opening it changes no pixel of the plot. */
  registerDataTable(id: string): void {
    this.dataTable = { id, open: false };
    this.publish();
  }

  unregisterDataTable(): void {
    this.dataTable = null;
    this.publish();
  }

  toggleDataTable(): void {
    if (this.dataTable === null) return;
    this.dataTable = { ...this.dataTable, open: !this.dataTable.open };
    this.publish();
  }

  setOptions(options: SceneOptions): void {
    this.view.setOptions(options);
    this.viewChanged();
  }

  setFontScale(scale: number): void {
    if (scale === this.view.fontScale) return;
    this.view.setFontScale(scale);
    this.viewChanged();
  }

  setHandlers(handlers: SceneHandlers): void {
    this.handlersNow = handlers;
  }

  /** The plan is on its way: the hover ends and no new drag starts; one under
      way finishes. */
  setLoading(loading: boolean): void {
    if (loading === this.gestures.loading) return;
    this.gestures.loading = loading;
    if (loading) this.gestures.pointerLeave();
    this.interactionChanged();
  }

  /** What the application says it is dragging in, while it drags it. */
  setPlacing(placing: PlacingItem | null): void {
    this.placing = placing;
    if (placing === null) this.gestures.clearPlacing();
  }

  /* ---------------------------------------------------------------- */
  /* The view (ADR-0047)                                               */
  /* ---------------------------------------------------------------- */

  subscribeView = (listener: () => void): (() => void) => {
    this.viewListeners.add(listener);
    return () => {
      this.viewListeners.delete(listener);
    };
  };

  getView = (): ScheduleView => this.viewNow;

  /** Goes to a whole view (`setView`); what it leaves out goes back to its default. */
  applyView(view: ScheduleView): void {
    if (viewKey(view) === viewKey(this.viewNow)) return;
    this.actedOn = true;
    this.folded = view.folded ?? [];
    this.setDomain(view.domain === undefined ? null : validSpan(view.domain));
  }

  /** Puts a span of two wall-clock instants in view; null shows the
      subtasks' extent. */
  setDomain = (given: readonly [number, number] | null): void => {
    const span = validSpan(given);
    /* A frame still to report a pan would overwrite the span just set. */
    if (this.domainFrame !== 0) cancelAnimationFrame(this.domainFrame);
    this.domainFrame = 0;
    this.actedOn = true;
    this.domainInView = span === null ? null : [span[0], span[1]];
    if (span === null) this.fitted = false;
    else this.view.showWall(span);
    this.viewChanged();
  };

  /** Folds or unfolds one group. */
  toggleGroup = (group: string): void => {
    const now = this.viewNow.folded ?? [];
    this.actedOn = true;
    this.folded = now.includes(group) ? now.filter((g) => g !== group) : [...now, group];
    this.viewChanged();
  };

  foldAll = (): void => {
    this.actedOn = true;
    this.folded = this.data.groups.map((group) => group.id);
    this.viewChanged();
  };

  unfoldAll = (): void => {
    this.actedOn = true;
    this.folded = [];
    this.viewChanged();
  };

  private currentView(): ScheduleView {
    return onlyKnown(
      { ...(this.domainInView === null ? {} : { domain: this.domainInView }), ...(this.folded.length > 0 ? { folded: this.folded } : {}) },
      new Set(this.data.groups.map((group) => group.id)),
    );
  }

  private publishView(): void {
    const next = this.currentView();
    if (viewKey(next) === viewKey(this.viewNow)) return;
    this.viewNow = next;
    for (const listener of this.viewListeners) listener();
  }

  /** The subtasks' extent within the zoom limits, while the view names no
      span - and the local day of today while there is no work to show. */
  private fit(): void {
    const calendar = this.view.options.calendar;
    const span = defaultSpan(this.data.subtasks, this.view.options.zoomLimits, (v) => toWorkingTimeClamped(v, calendar), "start");
    if (span !== null) {
      this.view.domain = span;
      this.fitted = true;
      return;
    }
    const zone = this.view.options.timeZone;
    const today = zoneDayStart(Date.now(), zone);
    const { year, month, day } = zoneFields(today, zone);
    this.view.showWall([today.getTime(), zoneInstant({ year, month, day: day + 1 }, zone).getTime()]);
  }

  /** `undefined`: the scene keeps the selection itself. */
  setControlledTask(task: string | null | undefined): void {
    if (task === this.controlledTask) return;
    this.controlledTask = task;
    this.keys.askedToClear = false;
    this.interactionChanged();
  }

  /** The task whose stops are marked, on the plot and in the table. */
  get selectedTask(): string | null {
    return this.controlledTask !== undefined ? this.controlledTask : this.ownTask;
  }

  /** The **Selected subtask**, where it belongs to the selected task: a
      controlled selection can move to another task while the last click
      stays behind on the old one. */
  private get selectedSubtask(): string | null {
    const subtask = this.selected === null ? undefined : this.data.subtaskById.get(this.selected);
    return subtask !== undefined && subtask.task === this.selectedTask ? subtask.id : null;
  }

  private select(task: string | null, subtask: string | null): void {
    const changed = task !== this.selectedTask || subtask !== this.selected;
    this.selected = subtask;
    if (task !== null) this.keys.askedToClear = false;
    if (task !== this.selectedTask && this.controlledTask === undefined) this.ownTask = task;
    /* Reported when either changes: a click on another stop of the same order
       is news to a caller showing the stop, and the task alone would not say
       so. */
    if (changed) this.handlersNow.onSelectedTaskChange?.(task, subtask);
    this.interactionChanged();
  }

  /* ---------------------------------------------------------------- */
  /* DOM binding                                                       */
  /* ---------------------------------------------------------------- */

  bind(root: HTMLElement, plot: HTMLElement, data: HTMLCanvasElement, overlay: HTMLCanvasElement): void {
    this.root = root;
    this.plot = plot;
    this.dataCanvas = data;
    this.overlayCanvas = overlay;
    this.painted.clear();
    this.unsubscribeTheme = subscribeTheme(this.repaint);
    this.watchDensity();
    this.viewChanged();
  }

  /** A move to a screen of another pixel density leaves the size as it is, so
      no observer asks for the sharper drawing. */
  private watchDensity(): void {
    this.density?.removeEventListener?.("change", this.onDensity);
    this.density = typeof window.matchMedia === "function" ? window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`) : null;
    this.density?.addEventListener?.("change", this.onDensity);
  }

  /** The colours are read anew and the plot is drawn again. */
  private repaint = (): void => {
    this.painted.clear();
    this.colours = null;
    this.dataStale = true;
    this.requestDraw();
  };

  /** Size and colours anew, drawn now and not in a frame: the print layout,
      and the way back from it. */
  redraw(width: number, height: number): void {
    this.repaint();
    this.resize(width, height);
    if (this.frame !== 0) cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (this.movePending) this.moveSettled();
    this.draw();
  }

  /** The page is being printed: every row is laid out at the given width and
      published, for the sheets the component builds from it. False where there
      are no rows to print: none at all, or the data table lies over them. */
  beginPrint(width: number): boolean {
    if (this.root === null || this.dataTable?.open === true || this.view.rows.rows.length === 0) return false;
    this.paper ??= { width: this.view.width, height: this.view.height, scrollY: this.view.scrollY };
    this.view.width = Math.round(width);
    this.view.height = this.view.rows.height;
    this.view.scrollY = 0;
    /* The page prints light. */
    this.painted.clear();
    this.colours = resolveSceneColours(this.root, this.data, this.painted);
    this.viewChanged();
    return true;
  }

  /** One row of the plot on a canvas of its own, which no sheet's end can
      part and no plan makes too large. The canvas is a new one and is never
      cleared: in a print, a clear erases what lies below it on the page. */
  drawRow(canvas: HTMLCanvasElement, row: { top: number; height: number }): void {
    this.view.height = row.height;
    this.view.scrollY = row.top;
    this.view.invalidate();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(this.view.width * ratio);
    canvas.height = Math.round(row.height * ratio);
    const ctx = canvas.getContext("2d");
    if (ctx !== null && this.colours !== null) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawData(ctx, this.drawInput(this.colours));
    }
    /* Back to the whole plan: an effect still to run may publish it. */
    this.view.height = this.view.rows.height;
    this.view.scrollY = 0;
    this.view.invalidate();
  }

  /** Back to the screen's view; `redraw` then measures the plot anew. */
  endPrint(): void {
    if (this.paper === null) return;
    Object.assign(this.view, this.paper);
    this.paper = null;
    this.viewChanged();
  }

  private onDensity = (): void => {
    this.watchDensity();
    this.dataStale = true;
    this.requestDraw();
  };

  unbind(): void {
    /* Unmounted while printing: no `afterprint` will reach this scene. */
    this.endPrint();
    /* A drag cut short by an unmount: its auto-pan frames and the timer of a
       fold it rests over would otherwise run on without a plot. */
    this.gestures.reset();
    this.keys.stop();
    this.density?.removeEventListener?.("change", this.onDensity);
    this.density = null;
    this.unsubscribeTheme?.();
    this.unsubscribeTheme = null;
    if (this.frame !== 0) cancelAnimationFrame(this.frame);
    if (this.domainFrame !== 0) cancelAnimationFrame(this.domainFrame);
    this.frame = this.domainFrame = 0;
    this.movePending = false;
    this.root = this.plot = this.dataCanvas = this.overlayCanvas = null;
  }

  resize(width: number, height: number): void {
    /* The screen's plot is off the paper and measures nothing there. */
    if (this.paper !== null) return;
    const w = Math.max(0, Math.round(width));
    const h = Math.max(0, Math.round(height));
    if (w === this.view.width && h === this.view.height) return;
    this.view.width = w;
    this.view.height = h;
    this.viewChanged();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): ScheduleSnapshot => this.snapshot;

  getServerSnapshot = (): ScheduleSnapshot => EMPTY_SNAPSHOT;

  /* ---------------------------------------------------------------- */
  /* Changes                                                           */
  /* ---------------------------------------------------------------- */

  /** The span or the scroll moved. The layout is made when something reads
      it (`SceneView.boxes`), so a hit, a key or a report sees the current
      view; the rest of `viewChanged` - the hover and key targets, the
      snapshot, the drawing - runs once in the frame, however many events came. */
  private viewMoved(time: boolean): void {
    if (this.dataCanvas === null || typeof requestAnimationFrame !== "function") this.viewChanged();
    else {
      this.view.invalidate();
      this.movePending = true;
      this.requestDraw();
    }
    if (time) this.reportDomain();
  }

  private viewChanged(): void {
    this.view.collapsed = new Set(this.folded);
    const rebuilt = this.data.rebuild();
    if (rebuilt) {
      this.coloursStale = true;
      if (this.selected !== null && !this.data.subtaskById.has(this.selected)) this.selected = null;
    }
    if (this.domainInView === null && !this.fitted) this.fit();
    this.view.layout();
    if (rebuilt) this.gestures.dataChanged();
    /* The browser decides `touch-action` when a touch begins, so a gesture
       cannot be handed to the page halfway: the plot leaves the vertical swipe
       to the page only while it has no lanes to scroll. */
    if (this.plot !== null) this.plot.style.touchAction = this.view.maxScroll() === 0 ? "pan-y" : "none";
    this.moveSettled();
  }

  /** What a pan or zoom changes beyond the layout: the view's listeners, the
      hover and key targets read anew, the snapshot and the drawing. */
  private moveSettled(): void {
    this.movePending = false;
    this.publishView();
    this.gestures.refreshHover();
    this.keys.refresh();
    this.interactionChanged();
  }

  private interactionChanged(): void {
    this.dataStale = true;
    this.publish();
    this.requestDraw();
  }

  /** A pointer moved what the overlay alone draws - a hover, or the ghost of a
      drag under way: tooltip, cursor and ghost are republished into the
      snapshot as it stands, whose headers, bars and summary do not depend on
      the pointer. */
  private hoverChanged(): void {
    this.snapshot = { ...this.snapshot, cursor: this.gestures.cursor, tooltip: this.tooltip(), ghost: this.gestures.ghostSummary() };
    for (const listener of this.listeners) listener();
    this.requestDraw();
  }

  private publish(): void {
    const view = this.view;
    const selected = this.selected !== null ? view.boxById.get(this.selected) : undefined;
    const grips: { kind: "leadIn" | "leadOut"; x: number; y: number; height: number }[] = [];
    /* No grips on a strip: a bar three pixels high is not something to stretch
       by three pixels, and the grips belong to a subtask a planner can see
       (ADR-0025). */
    if (selected !== undefined && !selected.miniature && !this.gestures.editing && selected.subtask.task === this.selectedTask) {
      if (view.options.intents.includes("leadIn")) grips.push({ kind: "leadIn", x: selected.outerFrom, y: selected.y, height: selected.height });
      if (view.options.intents.includes("leadOut")) grips.push({ kind: "leadOut", x: selected.outerTo, y: selected.y, height: selected.height });
    }
    this.snapshot = {
      width: view.width,
      height: view.height,
      scrollY: view.scrollY,
      headers: this.headers(),
      ...view.bands(),
      fontScale: view.fontScale,
      ghost: this.gestures.ghostSummary(),
      grips,
      cursor: this.gestures.cursor,
      tooltip: this.tooltip(),
      loading: this.gestures.loading,
      now: view.nowX(),
      bars: this.bars(),
      empty: view.boxes.length === 0 && this.data.milestones.length === 0 && view.shownBlocked().length === 0,
      dataTable: this.dataTable,
      spoken: this.keys.spoken,
      summary: this.summary(),
    };
    for (const listener of this.listeners) listener();
  }

  /** One header per row, with what it says and where it sits. The scroll is
      not taken off here: the header column is moved as a whole, as it always
      was, so that a header and its row cannot drift apart by a rounding. */
  private headers(): readonly ScheduleHeader[] {
    const labelOfLane = new Map(this.data.lanes.map((lane) => [lane.id, lane.label] as const));
    const labelOfGroup = new Map(this.data.groups.map((group) => [group.id, group.label] as const));
    const collapsed = new Set(this.folded);
    return this.view.rows.rows.map((row) => ({
      key: row.lane ?? row.group ?? "",
      kind: row.kind,
      lane: row.lane,
      group: row.group,
      label: (row.lane !== undefined ? labelOfLane.get(row.lane) : labelOfGroup.get(row.group ?? "")) ?? row.lane ?? row.group ?? "",
      depth: row.depth,
      within: row.within,
      lanes: row.lanes,
      /* As the rows are drawn: a drag may hold a folded group open. */
      collapsed: row.group === undefined ? undefined : collapsed.has(row.group) && !this.view.openForGesture.has(row.group),
      top: row.top,
      height: row.height,
    }));
  }

  /** The bars a label could stand in: the visible part of every main time,
      with the contrast its colour calls for. Computed on every publish, which
      is what lets a label follow a bar while the plot pans. */
  private bars(): ScheduleSnapshot["bars"] {
    const view = this.view;
    if (view.width <= 0) return [];
    const colours = this.colours;
    const viewport = view.viewport();
    /* Each lane's marks are placed once, however many bars it holds. */
    const marksByLane = new Map<string, { x: number; half: number }[]>();
    const marksOf = (lane: string) => {
      let marks = marksByLane.get(lane);
      if (marks === undefined) {
        marks = (this.data.milestonesByLane.get(lane) ?? []).flatMap((m) => milestoneMark(viewport, m) ?? []);
        marksByLane.set(lane, marks);
      }
      return marks;
    };
    const washesByLane = new Map<string, { x0: number; x1: number }[]>();
    for (const found of [...this.data.overlaps, ...this.data.inBlocked]) {
      const lane = washesByLane.get(found.lane) ?? [];
      lane.push({ x0: xOf(viewport, found.from), x1: xOf(viewport, found.to) });
      washesByLane.set(found.lane, lane);
    }
    const washesOf = (lane: string) => washesByLane.get(lane) ?? [];
    const visible = view.boxes.filter((box) => inView(box, view.width, view.height));
    /* Only a bar moved down by an overlap is drawn over another: few of thousands. */
    const lowered = new Map<string, typeof visible>();
    for (const box of visible) {
      if (box.depth === 0) continue;
      const lane = lowered.get(box.subtask.lane);
      if (lane === undefined) lowered.set(box.subtask.lane, [box]);
      else lane.push(box);
    }
    /* A bar lies over every earlier one it covers, whatever their offsets. */
    const order = new Map(visible.map((box, index) => [box, index]));
    return visible.flatMap((box, index) => {
      const above = lowered.get(box.subtask.lane)?.filter((other) => order.get(other)! > index);
      const place = barLabelBox(box, view.width, marksOf(box.subtask.lane), above, LABEL_LINE * view.fontScale);
      if (place === null) return [];
      /* What the label lies on, asked of the drawing itself: a hollow bar is
         the surface, a muted one is the mix and not the task colour, and the
         washes of findings lie over either (`labelInk`). */
      /* Faded under a drag, a bar is nearly the surface and takes the text colour. */
      const on =
        box.subtask.id === this.gestures.heldId
          ? "light"
          : colours === null
          ? "dark"
          : labelInk(
              barFace(
                resolveAppearance(box.subtask.appearance),
                workColour(colours, { selectedTask: this.selectedTask, selectedSubtask: this.selectedSubtask }, box.subtask.task, box.subtask.id),
                colours,
              ).fill ?? colours.surface,
              colours,
              washesAt(washesOf(box.subtask.lane), place.x, place.x + place.width),
            );
      return [{ subtask: box.subtask, ...place, on }];
    });
  }

  /** The findings count the whole plan - an overlap out of view is still one
      to know of -, the subtasks only what is in view. */
  private summary(): ScheduleSnapshot["summary"] {
    const view = this.view;
    const [from, to] = this.visibleDomain();
    return {
      lanes: this.data.lanes.length,
      subtasks: view.boxes.filter((box) => inView(box, view.width, view.height)).length,
      from,
      to,
      overlaps: this.data.overlaps.length,
      violated: this.data.violatedById.size,
      blocked: new Set(this.data.inBlocked.map((found) => found.subtask)).size,
      milestones: this.data.milestones.length,
      blockedTimes: view.shownBlocked().length,
    };
  }

  private tooltip(): ScheduleSnapshot["tooltip"] {
    if (!this.gestures.idle || this.gestures.tooltipDropped) return null;
    let target = this.data.tooltipTargetFor(this.gestures.hover);
    if (target === null) return null;
    const { x, y } = this.gestures.hoverPoint;
    /* Marks cover each other: the pointer gets every one it is on, the keys walk each by itself. */
    if (target.kind === "milestone" && !this.gestures.byKeyboard) {
      const { milestone } = target;
      const also = this.view.milestonesAt(x, y).filter((m) => m !== milestone);
      if (also.length > 0) target = { ...target, also };
    }
    /* A dependency joins two bars that may lie far apart: its tooltip stays at the point. */
    const at = this.keys.active();
    const bar = at === null || at.kind === "dependency" ? null : this.keys.bounds(at);
    return { target, x, y, around: bar ?? { x0: x, x1: x, y0: y, y1: y } };
  }

  /** Whether what spans these two wall-clock instants is drawn inside the span
      in view. Judged on the axis where the calendar removes all of it: it then
      stands at its seam, outside the view's wall-clock instants. */
  drawnInView(from: number, to: number): boolean {
    const { calendar } = this.view.options;
    const at = axisTime(from, calendar);
    if (at === axisTime(to, calendar)) return at >= this.view.domain[0] && at <= this.view.domain[1];
    const [first, last] = this.visibleDomain();
    return to >= first && from <= last;
  }

  /** The visible span, as two wall-clock instants. */
  visibleDomain(): [number, number] {
    const wall = (v: number) => wallClockWithin(v, this.view.options.calendar);
    return [wall(this.view.domain[0]), wall(this.view.domain[1])];
  }

  /** A pan or zoom of the planner's goes into the view once per frame,
      however many wheel steps they turn. */
  private reportDomain(): void {
    const take = () => {
      this.domainFrame = 0;
      this.actedOn = true;
      /* A view panned off the calendar has no span to name: the last one stays. */
      const span = this.visibleDomain();
      if (span[1] > span[0]) this.domainInView = span;
      this.publishView();
    };
    if (typeof requestAnimationFrame !== "function") return take();
    if (this.domainFrame === 0) this.domainFrame = requestAnimationFrame(take);
  }

  /** The time and the lane at a client point, or null outside the plot. */
  positionAt(clientX: number, clientY: number): { time: number; lane: string | null } | null {
    if (this.plot === null) return null;
    const { x, y } = this.gestures.local(clientX, clientY);
    if (x < 0 || y < 0 || x > this.view.width || y > this.view.height) return null;
    return { time: this.view.timeAt(x), lane: this.view.laneIdAt(y) };
  }

  /** The client point of a time, on a lane's middle where one is named, or
      null while the schedule is not on screen. */
  clientPointOf(time: number, lane?: string): { x: number; y: number } | null {
    if (this.plot === null) return null;
    const viewport = this.view.viewport();
    /* The SLOT: a lane inside a folded group answers with the middle of its
       strip, so a caller's pin keeps pointing at the work (ADR-0025). */
    const slot = lane === undefined ? null : slotAt(viewport, lane);
    const y = slot === null ? 0 : slot.top + slot.height / 2;
    return this.gestures.client(xOf(viewport, time), y);
  }

  /** Whether a lane has a row of its own on a mounted plot: not unknown, not
      in a folded group, whose lanes are strips and no rows. */
  private hasRow(lane: string): boolean {
    const slot = this.plot === null ? undefined : this.view.rows.slots.get(lane);
    return slot !== undefined && !slot.miniature;
  }

  /** Scrolls the lanes by pixels. */
  scrollLanes(by: number): void {
    if (this.view.pan(0, by).moved) this.viewMoved(false);
  }

  /** Scrolls the lanes until the lane's row is in view; false, and nothing
      moved, for a lane without a row. */
  scrollToLane(lane: string): boolean {
    if (!this.hasRow(lane)) return false;
    const slot = this.view.rows.slots.get(lane)!;
    const top = slot.top - this.view.scrollY;
    const dy = top < 0 ? top : top + slot.height > this.view.height ? Math.min(top + slot.height - this.view.height, top) : 0;
    const panned = this.view.pan(0, dy);
    if (panned.moved) this.viewMoved(false);
    return true;
  }

  /** Brings a subtask's lane and time into view, the span keeping its width;
      false, and nothing moved, for one without a row. */
  scrollToSubtask(id: string): boolean {
    const subtask = this.data.subtaskById.get(id);
    if (subtask === undefined || !this.hasRow(subtask.lane)) return false;
    this.keys.reveal({ kind: "subtask", id });
    return true;
  }

  /** `scrollToSubtask`, then the subtask is the active one and the plot has the focus. */
  focusSubtask(id: string): boolean {
    if (!this.scrollToSubtask(id)) return false;
    this.plot!.focus();
    this.keys.show({ kind: "subtask", id });
    return true;
  }

  private requestDraw(): void {
    if (this.frame !== 0 || this.dataCanvas === null || typeof requestAnimationFrame !== "function") return;
    this.frame = requestAnimationFrame(() => {
      if (this.movePending) this.moveSettled();
      this.frame = 0;
      this.draw();
    });
  }

  private draw(): void {
    /* The sheets are drawn once (`drawRow`); the screen's canvases wait. */
    if (this.root === null || this.paper !== null) return;
    if (this.colours === null || this.coloursStale) {
      const before = this.colours;
      this.coloursStale = false;
      this.colours = resolveSceneColours(this.root, this.data, this.painted);
      /* Publish again where a colour is new. A bar label's contrast follows
         what its bar is actually painted in (`bars`), and the theme can only be
         read once the scene is bound - which is after the first snapshot went
         out. */
      if (before === null || !sameColours(before, this.colours)) {
        this.dataStale = true;
        this.publish();
      }
    }
    const { width, height } = this.view;
    const data = this.dataStale ? prepareCanvas(this.dataCanvas, width, height) : null;
    const overlay = prepareCanvas(this.overlayCanvas, width, height);
    if (overlay === null || width === 0 || (this.dataStale && data === null)) return;
    this.dataStale = false;
    const input = this.drawInput(this.colours);
    if (data !== null) drawData(data, input);
    drawOverlay(overlay, input);
  }

  private drawInput(colours: Colours) {
    return {
      data: this.data,
      view: this.view,
      colours,
      bands: this.snapshot,
      selectedTask: this.selectedTask,
      selectedSubtask: this.selectedSubtask,
      hover: this.gestures.hover,
      ghost: this.gestures.ghostDrawing(),
    };
  }

  /* ---------------------------------------------------------------- */
  /* Gestures, as the component hands them in                          */
  /* ---------------------------------------------------------------- */

  pointerDown = (event: PointerEvent): void => this.gestures.pointerDown(event);
  pointerMove = (event: PointerEvent): void => this.gestures.pointerMove(event);
  pointerUp = (event: PointerEvent): void => this.gestures.pointerUp(event);
  pointerCancel = (event: PointerEvent): void => this.gestures.pointerCancel(event);
  pointerLeave = (pointerType?: string): void => this.gestures.pointerLeave(pointerType);
  untap = (): void => this.gestures.untap();
  contextMenu = (event: MouseEvent): void => this.gestures.contextMenu(event);
  /** Over the open data table the wheel is the table's: the plot and the lanes
      it would move lie hidden behind it. */
  wheel = (event: WheelEvent): void => {
    if (this.dataTable?.open !== true) this.gestures.wheel(event);
  };
  touchMove = (event: Event): void => this.gestures.touchMove(event);
  dragOver = (event: DragEvent): void => this.gestures.dragOver(event, this.placing);
  drop = (event: DragEvent): void => this.gestures.drop(event);
  dragLeave = (): void => this.gestures.clearPlacing();
  cancelEdit = (): boolean => this.gestures.cancelEdit();
  key = (event: KeyboardEvent): boolean => this.keys.key(event);
  focus = (byKeyboard: boolean): void => this.keys.focus(byKeyboard);
  blur = (): void => this.keys.blur();
}
