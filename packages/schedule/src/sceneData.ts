/* What is registered with a schedule, and what follows from it.

   The children register lanes and layers; this module keeps them in
   registration order and derives, once per change, what drawing, hit and
   gestures read: the lanes top to bottom, every subtask and dependency, the
   tasks, and the findings of the data as it stands. It knows nothing of the
   view and nothing of the pointer. */

import type { ReactNode } from "react";
import { inBlockedTime, violatedDependencies, overlapDepth, overlaps, type InBlockedTime, type ViolatedDependency, type Overlap } from "./findings";
import { predecessorOf, successorOf, type BlockedTime, type Milestone, type Subtask, type Task, type Dependency } from "./model";
import { DEV, warnOnce } from "./dev";
import type { ScheduleHit } from "./sceneView";

export interface LaneConfig {
  readonly id: string;
  readonly label: ReactNode;
  /** The **Lane group** it sits in, where it was declared inside one. The
      group gives it through context; a lane never names its group itself
      (ADR-0025). */
  readonly parent?: string;
}

/** A **Lane group**: structure over the lanes and never a lane itself. It
    holds `Lane`s and other groups, to any depth. */
export interface GroupConfig {
  readonly id: string;
  readonly label: ReactNode;
  /** The group it sits in, where it was declared inside one. */
  readonly parent?: string;
}

export type LayerConfig =
  | { readonly kind: "subtasks"; readonly data: readonly Subtask[]; readonly tasks: readonly Task[] }
  | { readonly kind: "dependencies"; readonly data: readonly Dependency[] }
  | { readonly kind: "blocked"; readonly data: readonly BlockedTime[] }
  | { readonly kind: "milestones"; readonly data: readonly Milestone[] };

interface BySubtask {
  readonly overlapping: Map<string, Subtask[]>;
  readonly violated: Map<string, ViolatedDependency[]>;
  readonly blocked: Map<string, BlockedTime[]>;
}

/** Whether every one of these times is a number. */
const readable = (...instants: number[]): boolean => instants.every((instant) => Number.isFinite(instant));

/** `order` with the parts that just rendered standing as they rendered. Those
    placed before trade places only among themselves - one that a memo kept from
    rendering keeps its place; a new one goes behind the part rendered before
    it, or before the first placed one where it rendered first. */
function inTreeOrder(order: readonly number[], seen: readonly number[], placed: ReadonlySet<number>): number[] {
  const moved = seen.filter((id) => placed.has(id));
  const moving = new Set(moved);
  const fresh = new Set(seen.filter((id) => !placed.has(id)));
  let next = 0;
  const out = order.filter((id) => !fresh.has(id)).map((id) => (moving.has(id) ? moved[next++]! : id));
  seen.forEach((id, i) => {
    if (!fresh.has(id)) return;
    const at = i > 0 ? out.indexOf(seen[i - 1]!) + 1 : out.findIndex((other) => moving.has(other));
    out.splice(at < 0 ? out.length : at, 0, id);
  });
  return out;
}

export class SceneData {
  private nextId = 1;
  private readonly laneEntries = new Map<number, LaneConfig>();
  private readonly groupEntries = new Map<number, GroupConfig>();
  private readonly layerEntries = new Map<number, LayerConfig>();
  /** What changed since the last rebuild: only the rows, or a layer too. */
  private dirty: "rows" | "layers" | null = "layers";
  private bySubtask: BySubtask | null = null;
  /** Every registration id, in the order the parts stand in. */
  private order: number[] = [];
  /** The ids that rendered since the order was last taken. */
  private readonly seen = new Set<number>();
  private readonly placed = new Set<number>();

  lanes: LaneConfig[] = [];
  /** The groups in registration order. */
  groups: GroupConfig[] = [];
  /** The layers in registration order - the drawing order. */
  layers: LayerConfig[] = [];
  subtasks: Subtask[] = [];
  subtaskById = new Map<string, Subtask>();
  dependencies: Dependency[] = [];
  /** The first of each id. */
  dependencyById = new Map<string, Dependency>();
  /** Every blocked time, whichever layer declared it. */
  blocked: BlockedTime[] = [];
  /** Every milestone, whichever layer declared it. */
  milestones: Milestone[] = [];
  /** The same by lane, in time order. */
  milestonesByLane = new Map<string, Milestone[]>();
  tasks = new Map<string, Task>();
  overlaps: Overlap[] = [];
  violatedById = new Map<string, ViolatedDependency>();
  depth = new Map<string, number>();
  inBlocked: InBlockedTime[] = [];
  /** The first and the last instant of any subtask, milestone or blocked time,
      which decides whether texts name the year; reversed and
      infinite where there is none. */
  extent: [number, number] = [Infinity, -Infinity];

  private unchecked = false;

  /** `changed` is called after every registration change. */
  constructor(private readonly changed: () => void) {}

  /** A part that mounts again hands in the `id` it had, and with it takes its
      place again: nothing that rendered says where a new one would stand. */
  registerLane(config: LaneConfig, id = this.nextId++): number {
    this.laneEntries.set(id, config);
    this.stand(id);
    this.touch("rows");
    return id;
  }

  updateLane(id: number, config: LaneConfig): void {
    if (this.laneEntries.get(id) === config) return;
    this.laneEntries.set(id, config);
    this.touch("rows");
  }

  unregisterLane(id: number): void {
    this.laneEntries.delete(id);
    this.touch("rows");
  }

  registerGroup(config: GroupConfig, id = this.nextId++): number {
    this.groupEntries.set(id, config);
    this.stand(id);
    this.touch("rows");
    return id;
  }

  updateGroup(id: number, config: GroupConfig): void {
    if (this.groupEntries.get(id) === config) return;
    this.groupEntries.set(id, config);
    this.touch("rows");
  }

  unregisterGroup(id: number): void {
    this.groupEntries.delete(id);
    this.touch("rows");
  }

  registerLayer(config: LayerConfig, id = this.nextId++): number {
    this.layerEntries.set(id, config);
    this.stand(id);
    this.touch("layers");
    return id;
  }

  updateLayer(id: number, config: LayerConfig): void {
    if (this.layerEntries.get(id) === config) return;
    this.layerEntries.set(id, config);
    this.touch("layers");
  }

  unregisterLayer(id: number): void {
    this.layerEntries.delete(id);
    this.touch("layers");
  }

  private touch(what: "rows" | "layers"): void {
    if (this.dirty !== "layers") this.dirty = what;
    this.changed();
  }

  private stand(id: number): void {
    if (!this.order.includes(id)) this.order.push(id);
  }

  /** A part rendered. React runs the effects of one commit in tree order and
      tells nobody where each part stands, so the order of these calls is it -
      taken over once all of them have run, or at the next commit's first. */
  declare(id: number): void {
    if (this.seen.has(id)) this.takeOrder();
    if (this.seen.size === 0) queueMicrotask(this.takeOrder);
    this.seen.add(id);
  }

  takeOrder = (): void => {
    /* A part that left keeps its place until here, for a mount that follows at once. */
    const registered = (id: number) => this.laneEntries.has(id) || this.groupEntries.has(id) || this.layerEntries.has(id);
    this.order = this.order.filter(registered);
    for (const id of this.placed) if (!registered(id)) this.placed.delete(id);
    const seen = [...this.seen].filter(registered);
    this.seen.clear();
    const next = inTreeOrder(this.order, seen, this.placed);
    for (const id of seen) this.placed.add(id);
    if (next.every((id, i) => id === this.order[i])) return;
    const layers = (order: readonly number[]) => order.filter((id) => this.layerEntries.has(id)).join();
    const what = layers(next) === layers(this.order) ? "rows" : "layers";
    this.order = next;
    this.touch(what);
  };

  get changedSinceRebuild(): boolean {
    return this.dirty !== null;
  }

  /** Derives anew if a registration changed since the last call; says whether
      what a layer holds did. A lane or group changes no finding and no lookup. */
  rebuild(): boolean {
    const what = this.dirty;
    if (what === null) return false;
    this.dirty = null;
    this.unchecked = true;
    const inOrder = <C>(entries: Map<number, C>) => this.order.filter((id) => entries.has(id)).map((id) => entries.get(id)!);
    this.lanes = inOrder(this.laneEntries);
    this.groups = inOrder(this.groupEntries);
    if (what === "rows") return false;
    /* A layer whose data is not an array is drawn as none, with a warning in
       development: one wrong prop must not unmount the whole tree. */
    const arrayed = (layer: LayerConfig): LayerConfig => {
      const wrong = !Array.isArray(layer.data) || (layer.kind === "subtasks" && !Array.isArray(layer.tasks));
      if (!wrong) return layer;
      if (DEV) warnOnce(`array:${layer.kind}`, `the ${layer.kind} layer's data${layer.kind === "subtasks" ? " and tasks" : ""} must be arrays, not ${typeof layer.data}; what is not an array is not drawn.`);
      const data = Array.isArray(layer.data) ? layer.data : [];
      return layer.kind === "subtasks" ? { ...layer, data, tasks: Array.isArray(layer.tasks) ? layer.tasks : [] } : ({ ...layer, data } as LayerConfig);
    };
    this.layers = inOrder(this.layerEntries).map(arrayed);
    this.subtasks = [];
    this.dependencies = [];
    this.blocked = [];
    this.milestones = [];
    this.tasks = new Map();
    for (const layer of this.layers) {
      if (layer.kind === "subtasks") {
        /* What has a time that is no number has no place: it is warned of and
           left out here, so that nothing further on meets it. */
        this.subtasks.push(...layer.data.filter((s) => readable(s.from, s.to, s.leadIn ?? 0, s.leadOut ?? 0)));
        for (const task of layer.tasks) this.tasks.set(task.id, task);
      } else if (layer.kind === "dependencies") {
        this.dependencies.push(...layer.data);
      } else if (layer.kind === "milestones") {
        this.milestones.push(...layer.data.filter((m) => readable(m.at)));
      } else {
        /* An infinite end is one - "until further notice"; only no number at all is not. */
        this.blocked.push(...layer.data.filter((b) => !isNaN(b.from) && !isNaN(b.to)));
      }
    }
    this.milestonesByLane = new Map();
    for (const milestone of [...this.milestones].sort((a, b) => a.at - b.at)) {
      const lane = this.milestonesByLane.get(milestone.lane);
      if (lane === undefined) this.milestonesByLane.set(milestone.lane, [milestone]);
      else lane.push(milestone);
    }
    this.subtaskById = new Map(this.subtasks.map((s) => [s.id, s] as const));
    this.dependencyById = new Map();
    for (const d of this.dependencies) if (!this.dependencyById.has(d.id)) this.dependencyById.set(d.id, d);
    this.bySubtask = null;
    this.overlaps = overlaps(this.subtasks);
    this.violatedById = new Map(violatedDependencies(this.subtasks, this.dependencies).map((l) => [l.dependency, l] as const));
    this.depth = overlapDepth(this.subtasks);
    this.inBlocked = inBlockedTime(this.subtasks, this.blocked);
    let [first, last] = [Infinity, -Infinity];
    for (const instant of [...this.subtasks.flatMap((s) => [s.from, s.to]), ...this.milestones.map((m) => m.at), ...this.blocked.flatMap((b) => [b.from, b.to])]) {
      /* An end that never comes names no year. */
      if (!readable(instant)) continue;
      first = Math.min(first, instant);
      last = Math.max(last, instant);
    }
    this.extent = [first, last];
    return true;
  }

  /** Says in development what the data gets wrong and is drawn, dropped or
      counted regardless. The Schedule calls it from an effect of its own,
      which runs after the effects of every part in the same commit: a lane
      or a subtask layer registered after the layer that names it is not
      missing. With no lane declared the lanes are still on their way, and an
      empty `tasks` is a plan drawn muted on purpose. */
  warnOfMalformedData(): void {
    if (!this.unchecked) return;
    this.unchecked = false;
    if (!DEV) return;
    const twice = (kind: string, ids: readonly string[]) => {
      const seen = new Set<string>();
      for (const id of ids) {
        if (seen.has(id)) warnOnce(`twice:${kind}:${id}`, `the ${kind} id "${id}" stands twice; give each ${kind} an id of its own, or only the first is found.`);
        seen.add(id);
      }
    };
    const given = this.layers.flatMap((layer) => (layer.kind === "subtasks" ? layer.data : []));
    twice("subtask", given.map((s) => s.id));
    twice("dependency", this.dependencies.map((d) => d.id));
    twice("lane", this.lanes.map((l) => l.id));
    for (const s of given) {
      /* Seconds since 1970 stay under 1e11 until the year 5138; milliseconds pass it in 1973. */
      const notMs = (v: number) => !Number.isFinite(v) || (v !== 0 && Math.abs(v) < 1e11);
      if (notMs(s.from) || notMs(s.to))
        warnOnce(`ms:${s.id}`, `subtask "${s.id}" has from: ${String(s.from)}, to: ${String(s.to)}, which are not times in milliseconds since 1970 (as Date.getTime() gives); a string, a Date or seconds are not drawn. Pass date.getTime().`);
      else if (!(s.to > s.from))
        warnOnce(`span:${s.id}`, `subtask "${s.id}" does not end after it starts (from ${s.from}, to ${s.to}); a point in time is a Milestone, and a span with no length is drawn as a hairline.`);
      if (!readable(s.leadIn ?? 0, s.leadOut ?? 0))
        warnOnce(`lead:${s.id}`, `subtask "${s.id}" has leadIn: ${String(s.leadIn)}, leadOut: ${String(s.leadOut)}, which are not lengths in milliseconds; it is not drawn.`);
    }
    for (const layer of this.layers) {
      if (layer.kind !== "milestones") continue;
      for (const m of layer.data)
        if (!readable(m.at)) warnOnce(`at:${m.id}`, `milestone "${m.id}" has at: ${String(m.at)}, which is not a time in milliseconds since 1970 (as Date.getTime() gives); it is not drawn.`);
    }
    for (const layer of this.layers) {
      if (layer.kind !== "blocked") continue;
      for (const b of layer.data)
        if (isNaN(b.from) || isNaN(b.to)) warnOnce(`blocked:${b.id}`, `blocked time "${b.id}" has from: ${String(b.from)}, to: ${String(b.to)}, which are not times in milliseconds since 1970 (as Date.getTime() gives; Infinity for one without an end); it is not drawn.`);
    }
    for (const layer of this.layers) {
      if (layer.kind !== "subtasks" || layer.tasks.length === 0) continue;
      const known = new Set(layer.tasks.map((t) => t.id));
      for (const s of layer.data)
        if (!known.has(s.task))
          warnOnce(`task:${s.id}`, `subtask "${s.id}" names the task "${s.task}", which is not among the tasks of its Subtasks layer; it is drawn muted. Add the task, or correct the subtask's task.`);
    }
    const known = new Set(given.map((s) => s.id));
    for (const d of this.dependencies)
      for (const end of [predecessorOf(d), successorOf(d)])
        if (!known.has(end)) warnOnce(`end:${d.id}:${end}`, `dependency "${d.id}" names the subtask "${end}", and no subtask has that id; the dependency is left out.`);
    if (this.lanes.length === 0) return;
    const declared = new Set(this.lanes.map((l) => l.id));
    const onLane = (kind: string, items: readonly { id: string; lane: string }[]) => {
      for (const { id, lane } of items)
        if (!declared.has(lane)) warnOnce(`lane:${kind}:${id}`, `${kind} "${id}" is on the lane "${lane}", which no Lane declares; it is left out. Declare <Lane id="${lane}" />.`);
    };
    onLane("subtask", this.subtasks);
    onLane("milestone", this.milestones);
    onLane("blocked time", this.blocked);
  }

  /** The task a dependency belongs to: its departing subtask's. */
  taskOfDependency(dependency: Dependency): string | null {
    return this.subtaskById.get(predecessorOf(dependency))?.task ?? null;
  }

  /** Whether either of a dependency's two subtasks belongs to a task. */
  joins(dependency: Dependency, task: string | null): boolean {
    return task !== null && (this.taskOfDependency(dependency) === task || this.subtaskById.get(successorOf(dependency))?.task === task);
  }

  /** The findings listed by the subtask they concern, made at the first
      question after a rebuild: the data table asks once per row. */
  private findingsBySubtask(): BySubtask {
    if (this.bySubtask !== null) return this.bySubtask;
    const list = <V>(map: Map<string, V[]>, key: string, value: V) => {
      const own = map.get(key);
      if (own === undefined) map.set(key, [value]);
      else own.push(value);
    };
    const found: BySubtask = { overlapping: new Map(), violated: new Map(), blocked: new Map() };
    for (const o of this.overlaps) {
      const [first, second] = [this.subtaskById.get(o.first), this.subtaskById.get(o.second)];
      if (second !== undefined) list(found.overlapping, o.first, second);
      if (first !== undefined && o.second !== o.first) list(found.overlapping, o.second, first);
    }
    for (const d of this.dependencies) {
      const violated = this.violatedById.get(d.id);
      if (violated === undefined) continue;
      list(found.violated, predecessorOf(d), violated);
      if (successorOf(d) !== predecessorOf(d)) list(found.violated, successorOf(d), violated);
    }
    const blocked = new Map<string, BlockedTime>();
    for (const b of this.blocked) if (!blocked.has(b.id)) blocked.set(b.id, b);
    for (const b of this.inBlocked) {
      const own = blocked.get(b.blocked);
      if (own !== undefined) list(found.blocked, b.subtask, own);
    }
    return (this.bySubtask = found);
  }

  /** What a tooltip is about: the hovered subtask, mark or dependency with what this
      data knows about it - its task, and the findings it stands in. */
  tooltipTargetFor(hit: ScheduleHit): ScheduleTooltipTarget | null {
    if (hit.kind === "subtask") {
      const { id } = hit.subtask;
      const found = this.findingsBySubtask();
      return {
        kind: "subtask",
        subtask: hit.subtask,
        task: this.tasks.get(hit.subtask.task),
        overlapping: found.overlapping.get(id) ?? [],
        violatedDependencies: found.violated.get(id) ?? [],
        blocked: found.blocked.get(id) ?? [],
      };
    }
    if (hit.kind === "milestone") return { kind: "milestone", milestone: hit.milestone };
    if (hit.kind === "blocked") return { kind: "blocked", blocked: hit.blocked };
    if (hit.kind !== "dependency") return null;
    const dependency = hit.dependency;
    const task = this.taskOfDependency(dependency);
    const to = this.subtaskById.get(successorOf(dependency));
    return {
      kind: "dependency",
      dependency,
      task: task !== null ? this.tasks.get(task) : undefined,
      successorTask: to !== undefined ? this.tasks.get(to.task) : undefined,
      from: this.subtaskById.get(predecessorOf(dependency)),
      to,
      violated: this.violatedById.get(dependency.id),
    };
  }
}

/** What a tooltip is about: the hovered subtask, milestone, blocked time or dependency, with what the
    schedule knows about it. */
export type ScheduleTooltipTarget =
  | {
      /** A subtask is hovered. */
      readonly kind: "subtask";
      /** The hovered subtask. */
      readonly subtask: Subtask;
      /** Its task, where the tasks name it. */
      readonly task: Task | undefined;
      /** The subtasks it overlaps with on its lane. */
      readonly overlapping: readonly Subtask[];
      /** The violated dependencies leaving or reaching it. */
      readonly violatedDependencies: readonly ViolatedDependency[];
      /** The blocked time it covers on its lane. */
      readonly blocked: readonly BlockedTime[];
    }
  | {
      /** A milestone is hovered. */
      readonly kind: "milestone";
      /** The hovered milestone. */
      readonly milestone: Milestone;
      /** The other milestones under the pointer, hidden by it or hiding it. */
      readonly also?: readonly Milestone[];
    }
  | {
      /** A blocked time is hovered. */
      readonly kind: "blocked";
      /** The hovered blocked time. */
      readonly blocked: BlockedTime;
    }
  | {
      /** A dependency is hovered. */
      readonly kind: "dependency";
      /** The hovered dependency. */
      readonly dependency: Dependency;
      /** Its task, which is its predecessor's, where the tasks name it. */
      readonly task: Task | undefined;
      /** The task of the subtask it reaches, where the tasks name it: the same
          as `task`, or another one. */
      readonly successorTask: Task | undefined;
      /** The subtask it leaves. */
      readonly from: Subtask | undefined;
      /** The subtask it reaches. */
      readonly to: Subtask | undefined;
      /** Its finding, where it is violated. */
      readonly violated: ViolatedDependency | undefined;
    };
