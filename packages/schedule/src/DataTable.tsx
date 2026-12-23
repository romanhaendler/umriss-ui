/* <DataTable> - the plan as a table, on demand.

   A reader who wants a week of work at once should not have to walk it one
   subtask at a time. The part gives the schedule a disclosure key in the
   corner beside the bottom band, and the key opens a plain table of what the
   plot shows: one row per subtask whose occupied interval touches the span in
   view and one per milestone or blocked time inside it, in lane order and by
   time, durations written as the tooltip writes them and every instant with
   its date - and the year where the plan needs one.

   It lies over the lane headers and the plot (the bands stay, since they show
   the span it lists); while it is open they are hidden from the eye, from a
   screen reader and from the tab order (Schedule.tsx), so there is one
   picture of the plan at a time. */

import { Fragment, useId, useSyncExternalStore, type ReactNode } from "react";
import { MINUTE } from "@umriss-ui/charts";
import { useFormats, useWording } from "@umriss-ui/core";
import { useDataTable } from "./context";
import { occupied, predecessorOf, successorOf, type Dependency, type Subtask } from "./model";
import type { LaneConfig } from "./sceneData";
import { useDuration, useStateText } from "./ScheduleTooltip";
import { dateIn, presentText, timeText } from "./timeAxis";
import styles from "./Schedule.module.css";

/** The plan as a table, on demand: a key beside the bottom time band opens a
    table of what is in view - lane, task, subtask, from and to with their
    dates, duration and findings in words; a milestone has its name and its
    instant under "From" alone, a blocked time no task, and a lane without
    anything in view a row that says so. The lane groups, the predecessors and
    the appearances with the progress have a column where a row has one. The
    rows of the selected task are marked. For a reader who wants every value at
    once. Place it inside a `Schedule`; it takes no props and renders nothing
    outside one. */
export function DataTable(): ReactNode {
  const id = useId();
  const scene = useDataTable(id);
  const formats = useFormats();
  const wording = useWording();
  const duration = useDuration();
  const stateText = useStateText();
  const snapshot = useSyncExternalStore(
    scene?.subscribe ?? NO_SUBSCRIBE,
    scene?.getSnapshot ?? (() => null),
    scene?.getServerSnapshot ?? (() => null),
  );
  if (scene === null) return null;
  const open = snapshot?.dataTable?.open === true;

  // Written anew on each render - the data, the view - and only while open.
  let table: ReactNode = null;
  if (open && snapshot !== null) {
    const { from: spanFrom, to: spanTo } = snapshot.summary;
    const { data } = scene;
    const date = dateIn(formats, data.extent, [spanFrom, spanTo]);
    const instant = (at: number) => `${date(new Date(at))} ${timeText(formats, at)}`;
    const laneOrder = new Map(data.lanes.map((lane, index) => [lane.id, index] as const));
    const taskName = (id: string) => data.tasks.get(id)?.name ?? id;
    const groups = new Map(data.groups.map((group) => [group.id, group] as const));
    const groupPath = (lane: LaneConfig): ReactNode[] => {
      const path: ReactNode[] = [];
      const seen = new Set<string>();
      let group = groups.get(lane.parent ?? "");
      while (group !== undefined && !seen.has(group.id)) {
        seen.add(group.id);
        path.unshift(<Fragment key={group.id}>{group.label}</Fragment>);
        group = groups.get(group.parent ?? "");
      }
      return path.flatMap((label, i) => (i === 0 ? [label] : [" / ", label]));
    };
    const reaching = new Map<string, Dependency[]>();
    for (const dependency of data.dependencies) {
      const to = successorOf(dependency);
      const known = reaching.get(to);
      if (known === undefined) reaching.set(to, [dependency]);
      else known.push(dependency);
    }
    const follows = (subtask: Subtask) =>
      (reaching.get(subtask.id) ?? [])
        .flatMap((dependency) => {
          const before = data.subtaskById.get(predecessorOf(dependency));
          if (before === undefined) return [];
          const name = before.name ?? before.id;
          const full = before.task === subtask.task ? name : `${taskName(before.task)}, ${name}`;
          return [Math.round(dependency.lag / MINUTE) === 0 ? full : `${full} (${duration(dependency.lag)})`];
        })
        .join("; ");
    const findings = (subtask: Subtask) => {
      const target = data.tooltipTargetFor({ kind: "subtask", subtask, part: "main" });
      if (target?.kind !== "subtask") return "";
      return [
        ...target.overlapping.map((other) => wording.scheduleOverlapWith(other.name ?? other.id)),
        ...target.violatedDependencies.map((violated) => wording.scheduleViolatedBy(duration(violated.shortBy))),
        ...target.blocked.map((blocked) => wording.scheduleInBlockedTime(blocked.label)),
      ].join("; ");
    };

    const rows: Entry[] = data.subtasks
      .filter((subtask) => {
        const own = occupied(subtask);
        return laneOrder.has(subtask.lane) && scene.drawnInView(own.from, own.to);
      })
      .map((subtask) => ({
        key: `subtask ${subtask.id}`,
        lane: subtask.lane,
        at: subtask.from,
        current: subtask.task === scene.selectedTask,
        task: taskName(subtask.task),
        name: subtask.name ?? subtask.id,
        from: instant(subtask.from),
        to: instant(subtask.to),
        duration: [
          duration(subtask.to - subtask.from),
          ...((subtask.leadIn ?? 0) > 0 ? [`${wording.scheduleLeadIn} ${duration(subtask.leadIn!)}`] : []),
          ...((subtask.leadOut ?? 0) > 0 ? [`${wording.scheduleLeadOut} ${duration(subtask.leadOut!)}`] : []),
        ].join(", "),
        follows: follows(subtask),
        state: stateText(subtask).join(", "),
        findings: findings(subtask),
      }));
    const marks: Entry[] = data.milestones
      .filter((milestone) => laneOrder.has(milestone.lane) && scene.drawnInView(milestone.at, milestone.at))
      .map((milestone) => ({
        key: `milestone ${milestone.id}`,
        lane: milestone.lane,
        at: milestone.at,
        name: wording.scheduleMilestone(milestone.label ?? milestone.id),
        from: instant(milestone.at),
      }));
    const stops: Entry[] = scene.view
      .shownBlocked()
      .filter((blocked) => laneOrder.has(blocked.lane) && scene.drawnInView(blocked.from, blocked.to))
      .map((blocked) => ({
        key: `blocked ${blocked.id}`,
        lane: blocked.lane,
        at: blocked.from,
        name: [wording.scheduleBlockedTime, blocked.label].filter(Boolean).join(", "),
        from: instant(blocked.from),
        to: instant(blocked.to),
        duration: duration(blocked.to - blocked.from),
      }));
    /* The sort is stable: at one instant a milestone, then a blocked time, then a subtask. */
    const listed = [...marks, ...stops, ...rows];
    const taken = new Set(listed.map((entry) => entry.lane));
    /* While data is on its way, an empty lane is not yet a free one. */
    const free: Entry[] = snapshot.loading ? [] : data.lanes.filter((lane) => !taken.has(lane.id)).map((lane) => ({ key: `lane ${lane.id}`, lane: lane.id, at: 0 }));
    const entries = [...listed, ...free].sort((a, b) => (laneOrder.get(a.lane) as number) - (laneOrder.get(b.lane) as number) || a.at - b.at);

    const lanes = new Map(data.lanes.map((lane) => [lane.id, lane] as const));
    const paths = new Map(data.lanes.map((lane) => [lane.id, groupPath(lane)] as const));
    const grouped = entries.some((entry) => paths.get(entry.lane)!.length > 0);
    const followed = rows.some((row) => row.follows !== "");
    const stated = rows.some((row) => row.state !== "");
    const heads = [
      ...(grouped ? [wording.scheduleColumnGroup] : []),
      wording.scheduleColumnLane,
      wording.scheduleColumnTask,
      wording.scheduleColumnSubtask,
      wording.scheduleColumnFrom,
      wording.scheduleColumnTo,
      wording.scheduleColumnDuration,
      ...(followed ? [wording.scheduleColumnFollows] : []),
      ...(stated ? [wording.scheduleColumnState] : []),
      wording.scheduleColumnFindings,
    ];
    const now = scene.view.options.now;
    table = (
      <table className={styles.dataTable}>
        <caption>
          {wording.scheduleTableCaption(instant(spanFrom), instant(spanTo), marks.length > 0, stops.length > 0)}
          {now !== null && ` ${presentText(formats, wording, now, data.extent, [spanFrom, spanTo])}`}
        </caption>
        <thead>
          <tr>
            {heads.map((head) => (
              <th key={head} scope="col">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.key} aria-current={entry.current ? "true" : undefined}>
              {grouped && <td>{paths.get(entry.lane)}</td>}
              <td>{lanes.get(entry.lane)!.label}</td>
              {entry.name === undefined ? (
                <td colSpan={heads.length - (grouped ? 2 : 1)}>{wording.scheduleNothingInView}</td>
              ) : (
                <>
                  <td>{entry.task}</td>
                  <th scope="row">{entry.name}</th>
                  <td>{entry.from}</td>
                  <td>{entry.to}</td>
                  <td>{entry.duration}</td>
                  {followed && <td>{entry.follows}</td>}
                  {stated && <td>{entry.state}</td>}
                  <td>{entry.findings}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <>
      <button
        type="button"
        className={styles.dataKey}
        data-schedule-overlay="data key"
        aria-expanded={open}
        // Only while the panel is there to be pointed at.
        aria-controls={open ? id : undefined}
        onClick={() => scene.toggleDataTable()}
      >
        {open ? wording.scheduleHideData : wording.scheduleShowData}
      </button>
      {open && (
        // A tab stop of its own: the panel scrolls, and a keyboard has to be
        // able to scroll it.
        <div id={id} className={styles.dataPanel} tabIndex={0} aria-busy={snapshot?.loading || undefined}>
          {table}
        </div>
      )}
    </>
  );
}

/** A row of the table; one without a name is a lane's that has nothing in view. */
interface Entry {
  readonly key: string;
  readonly lane: string;
  readonly at: number;
  readonly current?: boolean;
  readonly task?: string;
  readonly name?: string;
  readonly from?: string;
  readonly to?: string;
  readonly duration?: string;
  readonly follows?: string;
  readonly state?: string;
  readonly findings?: string;
}

const NO_SUBSCRIBE = () => () => {};
