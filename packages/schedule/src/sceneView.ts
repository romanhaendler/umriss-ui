/* What is in view, and where things lie in it.

   The domain in working time, the vertical scroll, the plot's size, and the
   layout that follows from them over the data: a box per subtask, a path per
   dependency. Pan and zoom exchange the domain and the scroll and nothing else
   (ADR-0001). The hit and the mapping from a plot point to a time and a lane
   stand here too, because they read exactly this layout. */

import {
  DAY,
  HOUR,
  LinearScale,
  calendarFrom,
  removedIntervals,
  inDoubledHour,
  toWorkingTimeClamped,
  toWallClock,
  type CalendarInput,
} from "@umriss-ui/charts";
import {
  axisTime,
  distanceTo,
  laneAt,
  milestoneMark,
  partAt,
  slotAt,
  xOf,
  subtaskBox,
  dependencyPath,
  type SubtaskBox,
  type DependencyPath,
  type Viewport,
} from "./geometry";
import { effectiveCollapsed, GROUP_HEAD_HEIGHT, layOutRows, rowAt, slotOf, type Rows } from "./rows";
import { predecessorOf, successorOf, type BlockedTime, type IntentKind, type Milestone, type Subtask, type Dependency, type DependencyAttachment, type DependencyEnds, type DependencyRoute } from "./model";
import type { SceneData } from "./sceneData";
import type { SnapRaster } from "./snap";
import { coarseUnit, DATE_ROOM, fineStep, gridLines, LINE_SPACING, namedDays, timedTicks, DOUBLED_ROOM, TICK_SPACING, wallClockWithin, fineTicks, panDomain, zoomDomain, type ZoomLimits, type Day } from "./timeAxis";

/** The three parts of a subtask's bar: the lead-in before the main time, the
    main time, and the lead-out after it. */
export type SubtaskPart = "leadIn" | "main" | "leadOut";

/** What a pointer is on. */
export type ScheduleHit =
  | { readonly kind: "subtask"; readonly subtask: Subtask; readonly part: SubtaskPart }
  | { readonly kind: "dependency"; readonly dependency: Dependency }
  | { readonly kind: "milestone"; readonly milestone: Milestone }
  | { readonly kind: "blocked"; readonly blocked: BlockedTime }
  | { readonly kind: "lane"; readonly lane: string }
  | { readonly kind: "nothing" };

/** The lane a hit stands on; null for a dependency and for nothing. */
export function laneOfHit(hit: ScheduleHit): string | null {
  if (hit.kind === "subtask") return hit.subtask.lane;
  if (hit.kind === "milestone") return hit.milestone.lane;
  if (hit.kind === "blocked") return hit.blocked.lane;
  return hit.kind === "lane" ? hit.lane : null;
}

/** A day, or a run of months, as it lies in the plot. */
export interface BandSpan {
  readonly start: number;
  readonly x: number;
  readonly width: number;
}

export interface Bands {
  /** `named`: whether its date is written; `line`: whether a grid line stands
      at its start. */
  readonly days: readonly (BandSpan & { readonly named: boolean; readonly line: boolean })[];
  /** Every how many days a date is written. */
  readonly daysPerDate: number;
  /** How wide a usual day is, in pixels; 0 where the bands name months. */
  readonly dayWidth: number;
  /** The runs of months in view; empty while the bands show days. */
  readonly months: readonly BandSpan[];
  /** How many months a run holds, 0 while the bands show days. */
  readonly monthRun: number;
  /** The ticks of the fine band, and the step they stand on. */
  readonly ticks: readonly { readonly wallClock: number; readonly x: number; readonly named: boolean; readonly line: boolean }[];
  readonly step: number;
  /** The x of the calendar's seams that have a grid line. */
  readonly seams: readonly number[];
}

interface ShownBlocked {
  readonly of: readonly BlockedTime[];
  readonly calendar: CalendarInput;
  readonly all: readonly BlockedTime[];
  readonly byLane: ReadonlyMap<string, readonly BlockedTime[]>;
}

export interface SceneOptions {
  readonly laneHeight: number;
  readonly calendar: CalendarInput;
  readonly zoomLimits: ZoomLimits;
  readonly snap: "ticks" | number | SnapRaster | false;
  readonly intents: readonly IntentKind[];
  /** The present, as a wall-clock instant, or null for no now line. */
  readonly now: number | null;
  /** The IANA zone the bands, the raster and today follow; the reader's where absent. */
  readonly timeZone?: string;
  /** The day a week's date stands on, 1 = Monday ... 7 = Sunday. */
  readonly weekStart?: number;
  /** How the dependencies are drawn, where one does not say otherwise. */
  readonly route: DependencyRoute;
  readonly attach: DependencyAttachment;
  readonly ends: DependencyEnds;
}

/** The height of a lane where a caller names none. It stands here because the
    view is what reads it; the component and the empty snapshot take it from
    here rather than writing 44 a second and third time. */
export const DEFAULT_LANE_HEIGHT = 44;

export class SceneView {
  options: SceneOptions = {
    laneHeight: DEFAULT_LANE_HEIGHT,
    calendar: [],
    zoomLimits: { min: HOUR, max: 28 * DAY },
    snap: "ticks",
    intents: [],
    now: null,
    route: "curve",
    attach: "centre",
    ends: "dot",
  };
  /** The root font size over 16 px, 1 at the default size and below (`fontScaleOf`). */
  fontScale = 1;
  domain: [number, number] = [0, DAY];
  scrollY = 0;
  width = 0;
  height = 0;
  /* What is laid out from top to bottom (`rows.ts`). It is derived here and
     not in the data, because a row's height comes from a view option; every y
     in the package reads it. */
  rows: Rows = layOutRows({ lanes: [], groups: [], collapsed: new Set(), laneHeight: DEFAULT_LANE_HEIGHT });
  /** The folded groups, as the scene holds them. */
  collapsed: ReadonlySet<string> = new Set();
  /** The groups a gesture in flight holds open. Dropped when it ends; the
      caller's list never learns of it. */
  openForGesture: ReadonlySet<string> = new Set();
  private laidBoxes: SubtaskBox[] = [];
  private laidBoxById = new Map<string, SubtaskBox>();
  private laidPaths: DependencyPath[] = [];
  /** Whether the domain or the scroll moved since the layout; the layout is
      then made when it is read and not once per event. */
  private moved = false;

  get boxes(): SubtaskBox[] {
    this.current();
    return this.laidBoxes;
  }

  get boxById(): Map<string, SubtaskBox> {
    this.current();
    return this.laidBoxById;
  }

  get paths(): DependencyPath[] {
    this.current();
    return this.laidPaths;
  }

  /** Says the domain or the scroll moved: the next read of the layout makes it. */
  invalidate(): void {
    this.moved = true;
  }

  private current(): void {
    if (this.moved) this.layout();
  }

  private shown: ShownBlocked | null = null;

  constructor(private readonly data: SceneData) {}

  /** Takes the reader's font scale; the next `layout` uses it. */
  setFontScale(scale: number): void {
    this.fontScale = scale;
  }

  /** Takes new options; a new calendar keeps the wall-clock span in view. */
  setOptions(options: SceneOptions): void {
    const calendarChanged = options.calendar !== this.options.calendar;
    const previous = this.options.calendar;
    this.options = options;
    if (calendarChanged) {
      /* A view panned past the old calendar's ends has no wall clock there; the
         distance beyond the end is carried over as it is, or the domain would
         become NaN. */
      const old = calendarFrom(previous);
      const carry = (v: number) => {
        const inside = old.intervals.length === 0 ? v : Math.max(0, Math.min(old.total, v));
        return toWorkingTimeClamped(toWallClock(inside, old), options.calendar) + (v - inside);
      };
      this.domain = this.widened([carry(this.domain[0]), carry(this.domain[1])], this.domain[1] - this.domain[0]);
    }
  }

  /** Puts a span of two wall-clock instants in view. */
  showWall(span: readonly [number, number]): void {
    this.domain = this.widened([toWorkingTimeClamped(span[0], this.options.calendar), toWorkingTimeClamped(span[1], this.options.calendar)], span[1] - span[0]);
  }

  /** A span the calendar cut below the narrowest one - a day nobody works has
      none at all, and nothing could zoom or pan out of it - widened from its
      start, or back from the calendar's end. */
  private widened(domain: [number, number], meant: number): [number, number] {
    const length = domain[1] - domain[0];
    const { min } = this.options.zoomLimits;
    if (length >= min || length >= meant) return domain;
    const from = Math.max(0, Math.min(domain[0], calendarFrom(this.options.calendar).total - min));
    return [from, from + min];
  }

  viewport(): Viewport {
    return {
      scale: new LinearScale(this.domain, [0, this.width]),
      calendar: this.options.calendar,
      scrollY: this.scrollY,
      rows: this.rows,
      fontScale: this.fontScale,
    };
  }

  maxScroll(): number {
    return Math.max(0, this.rows.height - this.height);
  }

  /** The lowest y that still lies on a lane. */
  lanesBottom(): number {
    return this.rows.height - this.scrollY - 1;
  }

  /** The fine band's step at the current zoom. */
  step(): number {
    const span = this.domain[1] - this.domain[0];
    return fineStep(this.width > 0 ? span / this.width : span, TICK_SPACING * this.fontScale);
  }

  /** Lays the rows out, clamps the scroll, and lays the data out anew. */
  layout(): void {
    this.moved = false;
    this.rows = layOutRows({
      lanes: this.data.lanes,
      groups: this.data.groups,
      collapsed: effectiveCollapsed(this.collapsed, this.openForGesture),
      laneHeight: Math.round(this.options.laneHeight * this.fontScale),
      headHeight: Math.round(GROUP_HEAD_HEIGHT * this.fontScale),
    });
    this.scrollY = Math.max(0, Math.min(this.maxScroll(), this.scrollY));
    const view = this.viewport();
    this.laidBoxes = [];
    this.laidBoxById = new Map();
    for (const subtask of this.data.subtasks) {
      const slot = slotOf(this.rows, subtask.lane);
      if (slot === null) continue;
      const box = subtaskBox(view, subtask, slot, this.data.depth.get(subtask.id) ?? 0);
      this.laidBoxes.push(box);
      this.laidBoxById.set(subtask.id, box);
    }
    this.laidPaths = [];
    for (const dependency of this.data.dependencies) {
      const from = this.boxById.get(predecessorOf(dependency));
      const to = this.boxById.get(successorOf(dependency));
      if (from === undefined || to === undefined) continue;
      this.laidPaths.push(dependencyPath(view, dependency, from, to, this.options));
    }
  }

  /** What the two bands mark, in pixels: the days of the coarse band and the
      ticks of the fine band, or the months of both. */
  bands(): Bands {
    let step = this.step();
    const none = { days: [], daysPerDate: 1, dayWidth: 0, months: [], monthRun: 0, ticks: [], step, seams: [] };
    if (this.width <= 0) return none;
    const scale = this.viewport().scale;
    const calendar = this.options.calendar;
    const unit = coarseUnit(this.domain, this.width, this.fontScale, calendar, this.options.timeZone);
    const place = (spans: readonly Day[]) =>
      spans.map((span) => {
        const x = Math.round(scale.toPx(span.from));
        return { start: span.start, x, width: Math.round(scale.toPx(span.to)) - x };
      });
    if ("months" in unit) return { ...none, months: place(unit.months), monthRun: unit.monthRun };
    const { timeZone, weekStart } = this.options;
    const room = DATE_ROOM * this.fontScale;
    /* Which days carry a date, for both bands. */
    const roomInTime = (room * (this.domain[1] - this.domain[0])) / this.width;
    const named = namedDays(unit.days, unit.daysPerDate, roomInTime, calendar, timeZone, weekStart);
    const days = place(unit.days).map((day) => ({ ...day, named: named.has(day.start) }));
    let ticks;
    if (step < DAY) {
      /* Below a day a tick is named where it has room for its time. */
      const timedAt = (every: number) => {
        const found = fineTicks(this.domain, every, calendar, timeZone).map((tick) => ({
          wallClock: tick.wallClock,
          x: Math.round(scale.toPx(tick.workingTime)),
          room: inDoubledHour(tick.wallClock, timeZone) ? DOUBLED_ROOM * this.fontScale : undefined,
        }));
        const timed = timedTicks(found, room);
        return found.map((tick) => ({ ...tick, named: timed.has(tick.x) }));
      };
      /* A narrow plot can lack room for two ticks of the step: a finer one
         then, so that a length can be read. Judged on width and step alone, so
         that the grid keeps its step under a pan; no closer than a time needs,
         or the named ticks would change places. */
      const span = this.domain[1] - this.domain[0];
      if (2 * step > span) step = fineStep(span / this.width, room);
      ticks = timedAt(step);
    } else {
      /* From a day on the ticks are the days: a calendar leaves no midnight in
         removed time to tick, or puts it on the day that follows. */
      ticks = days
        .filter((_, i) => unit.days[i]!.to > unit.days[i]!.from && unit.days[i]!.from >= this.domain[0] && unit.days[i]!.from <= this.domain[1])
        .map((day) => ({ wallClock: day.start, x: day.x, named: day.named }));
    }
    const seams = removedIntervals(calendar)
      .map((seam) => Math.round(scale.toPx(seam.workingTime)))
      .filter((x) => x >= 0 && x <= this.width);
    const lines = gridLines(days, ticks, {
      seams,
      dayWidth: unit.dayWidth,
      spacing: LINE_SPACING * this.fontScale,
    });
    return {
      ...none,
      days: days.map((day) => ({ ...day, line: lines.has(day.x) })),
      daysPerDate: unit.daysPerDate,
      dayWidth: unit.dayWidth,
      ticks: ticks.map((tick) => ({ ...tick, line: lines.has(tick.x) })),
      seams: seams.filter((x) => lines.has(x)),
    };
  }

  /** The now line's x, or null where there is none or it lies outside the plot. */
  nowX(): number | null {
    const now = this.options.now;
    if (now === null || this.width <= 0) return null;
    /* Removed time within the calendar lies on a seam; before and after the
       calendar there is no place for the present. */
    const { intervals } = calendarFrom(this.options.calendar);
    if (intervals.length > 0 && (now < intervals[0]!.from || now > intervals.at(-1)!.to)) return null;
    const x = Math.round(this.viewport().scale.toPx(toWorkingTimeClamped(now, this.options.calendar)));
    return x >= 0 && x <= this.width ? x : null;
  }

  /** The blocked times that have a place on the axis: one the calendar removes
      as a whole is not drawn, and so neither hit, walked, listed nor counted. */
  shownBlocked(): readonly BlockedTime[] {
    return this.blockedByCalendar().all;
  }

  /* Made once per data and calendar: the pointer and every panned frame ask. */
  private blockedByCalendar(): ShownBlocked {
    const { blocked: of } = this.data;
    const { calendar } = this.options;
    if (this.shown?.of === of && this.shown.calendar === calendar) return this.shown;
    const all = of.filter((b) => axisTime(b.from, calendar) < axisTime(b.to, calendar));
    const byLane = new Map<string, BlockedTime[]>();
    for (const b of all) {
      const lane = byLane.get(b.lane);
      if (lane === undefined) byLane.set(b.lane, [b]);
      else lane.push(b);
    }
    this.shown = { of, calendar, all, byLane };
    return this.shown;
  }

  /** The milestones whose mark a point is on, in the order they are drawn. */
  milestonesAt(x: number, y: number): Milestone[] {
    const viewport = this.viewport();
    return this.data.milestones.filter((milestone) => {
      const mark = milestoneMark(viewport, milestone);
      return mark !== null && Math.abs(x - mark.x) + Math.abs(y - mark.y) <= mark.half + 2;
    });
  }

  /** Where a blocked time lies on the plot, across its lane; null without one. */
  blockedRect(blocked: BlockedTime): { x0: number; x1: number; y0: number; y1: number } | null {
    const viewport = this.viewport();
    const slot = slotAt(viewport, blocked.lane);
    if (slot === null) return null;
    const x0 = xOf(viewport, blocked.from);
    /* A block of a minute is still to be seen and pointed at. */
    return { x0, x1: Math.max(x0 + 3, xOf(viewport, blocked.to)), y0: slot.top, y1: slot.top + slot.height };
  }

  hitAt(x: number, y: number): ScheduleHit {
    /* A milestone is drawn above the work, so it is hit before it. */
    const mark = this.milestonesAt(x, y).at(-1);
    if (mark !== undefined) return { kind: "milestone", milestone: mark };
    for (let i = this.boxes.length - 1; i >= 0; i--) {
      const box = this.boxes[i]!;
      const part = partAt(box, x, y);
      if (part !== null) return { kind: "subtask", subtask: box.subtask, part };
    }
    let nearest: DependencyPath | null = null;
    let distance = 4;
    for (const path of this.paths) {
      const d = distanceTo(path, x, y);
      if (d <= distance) {
        distance = d;
        nearest = path;
      }
    }
    if (nearest !== null) return { kind: "dependency", dependency: nearest.dependency };
    const lane = laneAt(this.viewport(), y);
    /* Blocked time lies behind everything: it is what is left of the lane. Of
       two that cross, the one drawn later. */
    const own = lane === null ? [] : (this.blockedByCalendar().byLane.get(lane) ?? []);
    for (let i = own.length - 1; i >= 0; i--) {
      const rect = this.blockedRect(own[i]!)!;
      if (x >= rect.x0 && x <= rect.x1) return { kind: "blocked", blocked: own[i]! };
    }
    return lane !== null ? { kind: "lane", lane } : { kind: "nothing" };
  }

  /** The wall-clock time at a plot x; within the calendar's extent. */
  timeAt(x: number): number {
    const working = this.viewport().scale.fromPx(x);
    return wallClockWithin(working, this.options.calendar);
  }

  /** The lane at a y, strips included: what the pointer is ON.

      One line, and it stays a line of its own: it is one of the three
      questions this object answers about a y - this one, `dropLaneIdAt` and
      `foldedGroupAt` - and a caller that reached through `viewport()` for it
      would be depending on the layout rather than asking the view. */
  laneIdAt(y: number): string | null {
    return laneAt(this.viewport(), y);
  }

  /** The lane a DROP at this y would land on.

      A **Miniature** is no drop target. A strip is three pixels of a lane's
      whole day, and a drop aimed at one would be a guess; resting over the
      group opens it for the gesture instead, and then there is a real lane to
      aim at. Hover, the tooltip and selection do read a strip - they cost
      nothing if they are a pixel out. */
  dropLaneIdAt(y: number): string | null {
    const row = rowAt(this.rows, y + this.scrollY);
    if (row === null || row.kind !== "lane") return null;
    return row.lane ?? null;
  }

  /** The folded group a y lies over, or null. */
  foldedGroupAt(y: number): string | null {
    const row = rowAt(this.rows, y + this.scrollY);
    return row !== null && row.kind === "miniature" ? (row.group ?? null) : null;
  }

  /** Pans by pixels. Says what moved: the span through time, the lanes, or
      neither - a scroll through the lanes is no news about the time. */
  pan(dx: number, dy: number): { moved: boolean; time: boolean } {
    const from = this.domain[0];
    const scrolled = this.scrollY;
    const span = this.domain[1] - from;
    if (this.width > 0 && dx !== 0) this.domain = panDomain(this.domain, (dx / this.width) * span);
    this.scrollY = Math.max(0, Math.min(this.maxScroll(), this.scrollY + dy));
    const time = this.domain[0] !== from;
    return { moved: time || this.scrollY !== scrolled, time };
  }

  /** Zooms around a plot x; says whether the span changed. */
  zoomAt(x: number, factor: number): boolean {
    if (this.width <= 0 || !Number.isFinite(factor)) return false;
    const before = this.domain;
    const attach = this.viewport().scale.fromPx(x);
    this.domain = zoomDomain(this.domain, attach, factor, this.options.zoomLimits);
    return before[0] !== this.domain[0] || before[1] !== this.domain[1];
  }
}
