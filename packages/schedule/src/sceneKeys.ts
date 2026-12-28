/* The keyboard (ADR-0030): the plot is one tab stop, and the
   keys move the **Active subtask** over the rows (`walk.ts`), follow a
   dependency, select and propose edits.

   The active subtask IS the hover: the keys set the hover the pointer would
   have set, so it is drawn, tooltipped and selected by the same code - one
   picture, whichever input came last. What is spoken is decided here too: a
   readout once the keys rest, never after the pointer. */

import { MINUTE } from "@umriss-ui/charts";
import { milestoneMark, slotAt } from "./geometry";
import { predecessorOf, successorOf, type Dependency, type Intent, type Subtask } from "./model";
import { entersBlockedTime } from "./refusal";
import type { SceneData, ScheduleTooltipTarget } from "./sceneData";
import type { SceneGestures, SceneHandlers } from "./sceneGestures";
import { laneOfHit, type ScheduleHit, type SceneView } from "./sceneView";
import { alongDependency, stepSubtask, walkRows, type Active, type WalkMove, type Walked } from "./walk";

/** A milestone in the walk's shape. The key keeps its id apart from every
    subtask's, whatever the caller named them. */
const MILESTONE = "\u0000milestone:";
const BLOCKED = "\u0000blocked:";

/** The subtask a dependency leaves, or null where there is none. */
const predecessorId = (dependency: Dependency | undefined): string | null => (dependency === undefined ? null : predecessorOf(dependency));

/** The readout waits for the keys to rest this long - the charts' pause: a
    held key speaks where it stops, not at every step on the way. */
const READOUT_REST = 150;

/** For how long after an edit by key a change of its subtask is read out: a
    caller that saves first applies it late. */
const EDIT_ECHO = 5000;

/** What a readout says of a subtask's place in time. */
const placeOf = (s: Subtask) => [s.lane, s.from, s.to, s.leadIn, s.leadOut].join(" ");

/** The charts' key factor: a zoom key narrows or widens the span by it. */
const KEY_ZOOM = 1.25;

const MOVES: Readonly<Record<string, WalkMove>> = {
  ArrowRight: "next",
  ArrowLeft: "previous",
  ArrowUp: "up",
  ArrowDown: "down",
  Home: "first",
  End: "last",
  PageDown: "pageNext",
  PageUp: "pagePrevious",
};

/** What the keys need from the scene they belong to. */
export interface KeyHost {
  readonly data: SceneData;
  readonly view: SceneView;
  readonly gestures: SceneGestures;
  handlers(): SceneHandlers;
  visibleDomain(): readonly [number, number];
  select(task: string | null, subtask: string | null): void;
  /** What is selected, and whether a key may clear it. */
  selection(): { readonly task: string | null; readonly subtask: string | null; readonly clearable: boolean };
  /** The keys panned the view to bring the active subtask into it. */
  viewMoved(time: boolean): void;
  /** Zooms about a plot x by a factor, through the view's zoom. */
  zoomBy(x: number, factor: number): void;
  /** The view names no span: the subtasks' extent shows. */
  fitWork(): void;
  /** What is spoken changed: publish. */
  spokenChanged(): void;
}

type Refused = "blocked" | "lane";

/** What the live region reads: the target and the lane it stands on. */
export interface Spoken {
  readonly target: ScheduleTooltipTarget | null;
  /** Set where a key was refused, and by what. */
  readonly refused?: Refused;
  /** Set where a lead chord proposed a length: the readout names it, since the data may not have changed yet. */
  readonly lead?: { readonly side: "leadIn" | "leadOut"; readonly length: number };
  /** Set where a zoom key spoke: the span in view, two wall-clock instants,
      and no target. */
  readonly span?: readonly [number, number];
  /** Set after a key selected or cleared: whether the target is selected now. */
  readonly selected?: boolean;
  /** Set where a drag ended because its subtask left the data. */
  readonly gone?: boolean;
  /** The lane's id, for its header's label; null for a dependency. */
  readonly lane: string | null;
  /** Counts the readouts: the same words twice - a key at the end of a lane -
      are written anew, so that the live region speaks them again. */
  readonly count: number;
}

export class SceneKeys {
  spoken: Spoken | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** The subtask a key last edited, what was last read of it, and until when a change is read. */
  private edited: { readonly id: string; said: string; readonly until: number } | null = null;
  /** Escape has asked to clear the selection; a walk or a new selection lets it ask again. */
  askedToClear = false;

  constructor(private readonly host: KeyHost) {}

  /** Where the keys stand: the hover, whoever set it. */
  active(): Active | null {
    const hover = this.host.gestures.hover;
    if (hover.kind === "subtask") return { kind: "subtask", id: hover.subtask.id };
    if (hover.kind === "dependency") return { kind: "dependency", id: hover.dependency.id };
    if (hover.kind === "milestone") return { kind: "milestone", id: hover.milestone.id };
    if (hover.kind === "blocked") return { kind: "blocked", id: hover.blocked.id };
    return null;
  }

  /** The focus came in by keyboard: the walk starts where the pointer
      stands, or at the first subtask in view. A click focuses the plot too,
      and must not start it. */
  focus(byKeyboard: boolean): void {
    if (!byKeyboard || this.active() !== null) return;
    this.walk("first");
  }

  /** The focus left: the keys' subtask goes with it. */
  blur(): void {
    if (this.host.gestures.byKeyboard) this.host.gestures.setKeyboardHover({ kind: "nothing" }, { x: 0, y: 0 });
  }

  /** A key on the plot; true where the schedule took it. */
  key(event: KeyboardEvent): boolean {
    const gestures = this.host.gestures;
    if (event.metaKey || !gestures.idle) return false;
    /* The brackets are matched by the character, whatever the modifiers: on a
       German keyboard they are AltGr+8 and AltGr+9, which arrive with Ctrl and
       Alt. `t` and Shift+T are their equals without AltGr,
       and only bare: Ctrl+T and Alt+T belong to the browser and the system. */
    const letter = event.key.toLowerCase() === "t" && !event.ctrlKey && !event.altKey;
    if (event.key === "]" || event.key === "[" || letter) {
      const at = this.active();
      if (at === null) return false;
      const data = this.host.data;
      const out = letter ? !event.shiftKey : event.key === "]";
      this.show(alongDependency(data.dependencies, data.subtaskById, at, out ? "out" : "back"));
      return true;
    }
    if (event.ctrlKey) return false;
    if (!event.altKey && this.zoom(event)) return true;
    if (event.altKey) return this.edit(event);
    if (event.key === "Escape") {
      /* The selection goes first, the keys' place at the next press. A caller may keep it: asked once,
         the key goes on, so that a dialog around the plan still closes. */
      if (this.host.selection().clearable && !this.askedToClear) {
        this.askedToClear = true;
        this.host.select(null, null);
        this.sayState();
        return true;
      }
      if (!gestures.byKeyboard) return false;
      this.blur();
      return true;
    }
    /* A held key selects once: each repeat would switch the selection off and on again. */
    if (event.key === "Enter" || event.key === " ") return event.repeat ? this.active() !== null : this.select();
    const move = event.shiftKey ? undefined : MOVES[event.key];
    if (move === undefined) return false;
    this.walk(move);
    return true;
  }

  /** + and = zoom in, - and _ zoom out, 0 fits the work: by the character, so
      that every layout reaches them (Shift is how a US keyboard types +). The
      anchor is the middle of the active subtask's main time, else of the plot. */
  private zoom(event: KeyboardEvent): boolean {
    const factor = event.key === "+" || event.key === "=" ? 1 / KEY_ZOOM : event.key === "-" || event.key === "_" ? KEY_ZOOM : 1;
    if (factor === 1 && event.key !== "0") return false;
    if (factor !== 1) {
      const at = this.active();
      const box = at?.kind === "subtask" ? this.host.view.boxById.get(at.id) : undefined;
      const width = this.host.view.width;
      this.host.zoomBy(box === undefined ? width / 2 : Math.max(0, Math.min(width, (box.mainFrom + box.mainTo) / 2)), factor);
    } else this.host.fitWork();
    this.scheduleSpan();
    return true;
  }

  private walk(move: WalkMove): void {
    this.askedToClear = false;
    const { data, view } = this.host;
    const at = this.active();
    /* From a dependency the walk goes on from the stop it left. */
    const from =
      at === null
        ? null
        : at.kind === "subtask"
          ? at.id
          : at.kind === "milestone"
            ? MILESTONE + at.id
            : at.kind === "blocked"
              ? BLOCKED + at.id
              : (predecessorId(data.dependencies.find((t) => t.id === at.id)));
    /* Milestones and blocked times stand in the walk beside the work, by their time. */
    const stops: Walked[] = [
      ...data.subtasks,
      ...data.milestones.map((m) => ({ id: MILESTONE + m.id, lane: m.lane, from: m.at, to: m.at, rank: 0 })),
      ...view.shownBlocked().map((b) => ({ id: BLOCKED + b.id, lane: b.lane, from: b.from, to: b.to, rank: 1 })),
    ];
    let rows = walkRows(view.rows, stops);
    /* Coming in, the lanes scrolled into view are where to start: entering
       on a row scrolled away would scroll the plan back under the reader. */
    if (from === null) {
      const shown = rows.filter((row) => {
        const slot = slotAt(view.viewport(), row[0]!.lane);
        return slot !== null && slot.top + slot.height > 0 && slot.top < view.height;
      });
      if (shown.length > 0) rows = shown;
    }
    const to = stepSubtask(rows, from, move, this.host.visibleDomain());
    /* A page key with nothing further to walk to scrolls the lanes by a page. */
    if ((move === "pageNext" || move === "pagePrevious") && (to === null || to.id === from)) {
      const scrolled = view.pan(0, move === "pageNext" ? view.height : -view.height);
      if (scrolled.moved) this.host.viewMoved(scrolled.time);
      return;
    }
    if (to === null) return;
    if (to.id.startsWith(MILESTONE)) this.show({ kind: "milestone", id: to.id.slice(MILESTONE.length) });
    else if (to.id.startsWith(BLOCKED)) this.show({ kind: "blocked", id: to.id.slice(BLOCKED.length) });
    else this.show({ kind: "subtask", id: to.id });
  }

  /** Space and Enter select as a click does: the whole task, and the subtask.
      On the selected subtask they clear the selection. */
  private select(): boolean {
    const hover = this.host.gestures.hover;
    if (hover.kind === "subtask") {
      const now = this.host.selection();
      const on = now.task === hover.subtask.task && now.subtask === hover.subtask.id;
      this.host.select(on ? null : hover.subtask.task, on ? null : hover.subtask.id);
    } else if (hover.kind === "dependency") this.host.select(this.host.data.taskOfDependency(hover.dependency), null);
    else return false;
    this.host.gestures.byKeyboard = true;
    this.sayState();
    return true;
  }

  /** Reads out what the keys stand on and whether it is selected, once the
      state stands - a caller holding the selection applies it first. */
  private sayState(): void {
    this.later(() => {
      const hover = this.host.gestures.byKeyboard ? this.host.gestures.hover : null;
      const target = hover === null ? null : this.host.data.tooltipTargetFor(hover);
      const now = this.host.selection();
      const selected =
        hover?.kind === "subtask"
          ? now.task === hover.subtask.task && now.subtask === hover.subtask.id
          : hover?.kind === "dependency"
            ? now.task !== null && now.task === this.host.data.taskOfDependency(hover.dependency)
            : now.task !== null;
      return { target, lane: hover === null ? null : laneOfHit(hover), selected };
    });
  }

  /** A drag ended because its subtask left the data. */
  sayGone(): void {
    this.later(() => ({ target: null, lane: null, gone: true }));
  }

  /** Writes what `make` gives once the keys rest; null writes nothing. */
  private later(make: () => Omit<Spoken, "count"> | null): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      const spoken = make();
      if (spoken === null) return;
      this.spoken = { ...spoken, count: (this.spoken?.count ?? 0) + 1 };
      this.host.spokenChanged();
    }, READOUT_REST);
  }

  private expect(s: Subtask): void {
    this.edited = { id: s.id, said: placeOf(s), until: Date.now() + EDIT_ECHO };
  }

  /** Alt+←/→ proposes a move by one step of the raster, Alt+Shift+←/→ a new
      end, Alt+↑/↓ a change to the next lane above or below that takes it, Alt+I and Alt+O a longer
      lead-in and lead-out (Shift: shorter) - the intents a drag
      reports (ADR-0023), and only where the caller handles them. Nothing is
      applied here. */
  private edit(event: KeyboardEvent): boolean {
    if (event.code === "KeyI" || event.code === "KeyO") return this.lead(event.code === "KeyI" ? "leadIn" : "leadOut", event);
    const hover = this.host.gestures.hover;
    const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const vertical = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (direction === 0 && vertical === 0) return false;
    /* A plan on its way is moved by nobody; the key stays the plot's. */
    if (this.host.gestures.loading) return true;
    /* From here on the key is the plot's even where it proposes nothing:
       Alt+Left/Right is the browser's Back and Forward, and a planner at the
       end of a lane must not be taken off the page. */
    if (hover.kind !== "subtask") return true;
    const s = hover.subtask;
    const gestures = this.host.gestures;
    gestures.tooltipDropped = false;
    const intents = this.host.view.options.intents;
    if (vertical !== 0) {
      const beyond = intents.includes("lane") ? this.lanesBeyond(s.lane, vertical) : [];
      if (beyond.length === 0) return true;
      /* A lane that refuses is passed over, as a drag passes over it. Where none
         behind it takes the work, the nearest one's reason is said. */
      let refused: Refused | undefined;
      let taken: string | undefined;
      for (const lane of beyond) {
        if (!(this.host.handlers().canMoveTo?.(s, lane) ?? true)) refused ??= "lane";
        else if (entersBlockedTime({ ...s, lane }, s, this.host.data.blocked)) refused ??= "blocked";
        else {
          taken = lane;
          break;
        }
      }
      gestures.byKeyboard = true;
      if (taken !== undefined) this.expect(s);
      if (taken !== undefined) this.host.handlers().onIntent?.({ kind: "lane", subtask: s.id, lane: taken });
      this.scheduleReadout(taken === undefined ? refused : undefined);
      return true;
    }
    /* Without a raster a key still needs a step: the fine band's. */
    const raster = gestures.snapStep();
    const step = raster.step > 0 ? raster : { step: this.host.view.bands().step, offset: 0 };
    const blocked = this.host.data.blocked;
    let intent: Intent | null = null;
    let refused = false;
    if (!event.shiftKey && intents.includes("move")) {
      /* Blocked time is stepped OVER, not into: a key that stopped in front
         of it would lock a keyboard user behind a colleague's leave, where a
         drag simply jumps past. */
      // ponytail: at most 1000 steps over one blocked stretch; raise it if a raster that fine ever meets a block that long.
      const moved = (from: number) => ({ ...s, from, to: from + (s.to - s.from) });
      let from = s.from;
      for (let i = 0; i < 1000; i++) {
        const next = gestures.stepped(from, direction * step.step, step, "start");
        if (next === from) break;
        from = next;
        if (!entersBlockedTime(moved(from), s, blocked)) break;
      }
      refused = from !== s.from && entersBlockedTime(moved(from), s, blocked);
      if (from !== s.from && !refused) intent = { kind: "move", subtask: s.id, from, to: moved(from).to };
    } else if (event.shiftKey && intents.includes("stretch")) {
      /* The drag's floor: a main time never shorter than a step or a minute,
         and a bar already shorter is not lengthened by the key that shortens. */
      const floor = s.from + Math.max(step.step, MINUTE);
      const to = Math.max(gestures.stepped(s.to, direction * step.step, step, "end"), direction < 0 ? Math.min(s.to, floor) : floor);
      refused = to !== s.to && entersBlockedTime({ ...s, to }, s, blocked);
      if (to !== s.to && !refused) intent = { kind: "stretch", subtask: s.id, from: s.from, to };
    }
    /* An edit is the keys' act, on a subtask the pointer showed them too. */
    gestures.byKeyboard = true;
    if (intent !== null) this.expect(s);
    if (intent !== null) this.host.handlers().onIntent?.(intent);
    /* The caller applies it, or not; either way the readout says what stands. */
    this.scheduleReadout(refused ? "blocked" : undefined);
    return true;
  }

  /** Alt+I lengthens the lead-in by one step of the raster, Alt+O the lead-out;
      with Shift they shorten it, never below nothing. The physical key is read
      (`code`), because Option+I on a Mac types another character. The intent is
      the drag's, and where the longer part would run into blocked time it is
      refused and the live region says so. */
  private lead(side: "leadIn" | "leadOut", event: KeyboardEvent): boolean {
    const gestures = this.host.gestures;
    const hover = gestures.hover;
    /* The key is the plot's even where it proposes nothing. */
    if (gestures.loading || hover.kind !== "subtask" || !this.host.view.options.intents.includes(side)) return true;
    const s = hover.subtask;
    const raster = gestures.snapStep();
    const step = raster.step > 0 ? raster : { step: this.host.view.bands().step, offset: 0 };
    const longer = event.shiftKey ? -1 : 1;
    const before = side === "leadIn" ? s.leadIn ?? 0 : s.leadOut ?? 0;
    const at =
      side === "leadIn"
        ? gestures.stepped(s.from - before, -longer * step.step, step, "start")
        : gestures.stepped(s.to + before, longer * step.step, step, "end");
    const length = Math.max(0, side === "leadIn" ? s.from - at : at - s.to);
    const refused = length !== before && entersBlockedTime({ ...s, [side]: length }, s, this.host.data.blocked);
    gestures.byKeyboard = true;
    if (length !== before && !refused) {
      this.expect(s);
      this.host.handlers().onIntent?.(side === "leadIn" ? { kind: "leadIn", subtask: s.id, leadIn: length } : { kind: "leadOut", subtask: s.id, leadOut: length });
    }
    this.scheduleReadout(refused ? "blocked" : undefined, length !== before && !refused ? { side, length } : undefined);
    return true;
  }

  /** The lanes drawn above (-1) or below (1) a lane, the nearest first - group
      heads and folded groups are passed over. */
  private lanesBeyond(lane: string, step: -1 | 1): string[] {
    const lanes = this.host.view.rows.rows.flatMap((row) => (row.kind === "lane" && row.lane !== undefined ? [row.lane] : []));
    const at = lanes.indexOf(lane);
    if (at < 0) return [];
    return step < 0 ? lanes.slice(0, at).reverse() : lanes.slice(at + 1);
  }

  /** The keys stand on this target: brought into view, drawn as the hover. */
  show(at: Active, reveal = true): void {
    const hit = this.hitOf(at);
    if (hit === null) return;
    if (reveal) this.reveal(at);
    const bounds = this.bounds(at);
    if (bounds === null) return;
    const { view } = this.host;
    /* Read anew (`refresh`) is no step of the keys. */
    if (reveal) this.host.gestures.tooltipDropped = false;
    const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
    this.host.gestures.setKeyboardHover(hit, {
      x: (clamp(bounds.x0, view.width) + clamp(bounds.x1, view.width)) / 2,
      y: (clamp(bounds.y0, view.height) + clamp(bounds.y1, view.height)) / 2,
    });
    if (reveal) this.scheduleReadout();
  }

  private hitOf(at: Active): ScheduleHit | null {
    const data = this.host.data;
    if (at.kind === "subtask") {
      const subtask = data.subtaskById.get(at.id);
      return subtask === undefined ? null : { kind: "subtask", subtask, part: "main" };
    }
    if (at.kind === "milestone") {
      const milestone = data.milestones.find((m) => m.id === at.id);
      return milestone === undefined ? null : { kind: "milestone", milestone };
    }
    if (at.kind === "blocked") {
      const blocked = this.host.view.shownBlocked().find((b) => b.id === at.id);
      return blocked === undefined ? null : { kind: "blocked", blocked };
    }
    const dependency = data.dependencies.find((t) => t.id === at.id);
    return dependency === undefined ? null : { kind: "dependency", dependency };
  }

  /** Where a target lies on the plot: a subtask's bar, or the span between
      the two bars a dependency joins. */
  bounds(at: Active): { x0: number; x1: number; y0: number; y1: number } | null {
    const view = this.host.view;
    const box = (id: string) => view.boxById.get(id);
    if (at.kind === "subtask") {
      const b = box(at.id);
      return b === undefined ? null : { x0: b.outerFrom, x1: b.outerTo, y0: b.y, y1: b.y + b.height };
    }
    if (at.kind === "milestone") {
      const milestone = this.host.data.milestones.find((m) => m.id === at.id);
      const mark = milestone === undefined ? null : milestoneMark(view.viewport(), milestone);
      return mark === null ? null : { x0: mark.x - mark.half, x1: mark.x + mark.half, y0: mark.y - mark.half, y1: mark.y + mark.half };
    }
    if (at.kind === "blocked") {
      const blocked = view.shownBlocked().find((b) => b.id === at.id);
      return blocked === undefined ? null : view.blockedRect(blocked);
    }
    const dependency = this.host.data.dependencies.find((t) => t.id === at.id);
    const from = dependency === undefined ? undefined : box(predecessorOf(dependency));
    const to = dependency === undefined ? undefined : box(successorOf(dependency));
    if (from === undefined || to === undefined) return null;
    return {
      x0: Math.min(from.mainTo, to.mainFrom),
      x1: Math.max(from.mainTo, to.mainFrom),
      y0: Math.min(from.y, to.y),
      y1: Math.max(from.y + from.height, to.y + to.height),
    };
  }

  /** Pans and scrolls just enough to bring a target into view, with a margin
      at the side it came in from; a target wider than the view shows its
      start. As a drag at the edge pans along, the keys do. */
  reveal(at: Active): void {
    const b = this.bounds(at);
    const view = this.host.view;
    if (b === null || view.width <= 0) return;
    const margin = Math.min(24, view.width / 10);
    /* A blocked time without a start has none to show: its end is brought in. */
    const dx = b.x0 === -Infinity ? Math.min(0, b.x1 - margin) : b.x0 < 0 ? b.x0 - margin : b.x1 > view.width ? Math.max(0, Math.min(b.x1 - view.width + margin, b.x0 - margin)) : 0;
    const dy = b.y0 < 0 ? b.y0 : b.y1 > view.height ? Math.min(b.y1 - view.height, b.y0) : 0;
    if (dx === 0 && dy === 0) return;
    const panned = view.pan(dx, dy);
    if (panned.moved) this.host.viewMoved(panned.time);
  }

  /** After the data or the view changed: the keys' target is read anew by its
      id - its new times, its new place -, and dropped where it is gone. */
  refresh(): void {
    const at = this.active();
    if (!this.host.gestures.byKeyboard || at === null) return;
    if (this.hitOf(at) === null || this.bounds(at) === null) return this.blur();
    this.show(at, false);
    /* An edit by key applied after its readout: the new place is read too. */
    const edited = this.edited;
    if (edited === null || this.timer !== null || at.kind !== "subtask" || at.id !== edited.id || Date.now() > edited.until) return;
    const subtask = this.host.data.subtaskById.get(at.id);
    if (subtask !== undefined && placeOf(subtask) !== edited.said) this.scheduleReadout();
  }

  /** The readout, written once the keys rest - and only while they still hold
      the hover: a pointer that took it over in the pause is not spoken for. */
  private scheduleReadout(refused?: Refused, lead?: Spoken["lead"]): void {
    this.later(() => {
      const hover = this.host.gestures.hover;
      if (!this.host.gestures.byKeyboard) return null;
      const target = this.host.data.tooltipTargetFor(hover);
      if (target === null) return null;
      if (this.edited !== null && target.kind === "subtask" && target.subtask.id === this.edited.id) this.edited.said = placeOf(target.subtask);
      return { target, lane: laneOfHit(hover), refused, ...(lead === undefined ? {} : { lead }) };
    });
  }

  /** The span in view, said once the keys rest - also after a key that changed nothing. */
  private scheduleSpan(): void {
    this.later(() => ({ target: null, lane: null, span: this.host.visibleDomain() }));
  }

  /** Unmount: no readout after it. */
  stop(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
