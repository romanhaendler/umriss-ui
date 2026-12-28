/* The tooltip's default content: what a planner reads off a bar or a line
   without clicking - the order, the stop, the times, the parts, the findings.
   Every word from the wording and every number from the formats of
   @umriss-ui/core, so one provider switches it with everything else. */

import { Fragment, type ReactNode } from "react";
import { DAY, HOUR, MINUTE } from "@umriss-ui/charts";
import { formatDuration, useFormats, useWording } from "@umriss-ui/core";
import { timeText } from "./timeAxis";
import { resolveAppearance } from "./appearance";
import { predecessorOf, successorOf, type Subtask } from "./model";
import type { ScheduleTooltipTarget } from "./scene";
import styles from "./Schedule.module.css";

/** A duration in hours and minutes, from the wording; from two weeks on in
    whole days, rounded, so that the hour a clock change takes or gives does
    not show. */
export function useDuration(): (ms: number) => string {
  const wording = useWording();
  const { count } = useFormats();
  /* Two weeks over the spring clock change are an hour short of them. */
  return (ms) => {
    /* "0 min" is for no length at all. */
    if (ms > 0 && ms < MINUTE) return `< ${formatDuration(MINUTE, wording, { count })}`;
    return Math.abs(ms) >= 14 * DAY - HOUR ? formatDuration(Math.round(ms / DAY) * DAY, wording, { days: true, count }) : formatDuration(ms, wording, { count });
  };
}

/** A span as one reading: the times on one day under that day's date,
    otherwise each end with its own date - the times alone ("22:00-03:00")
    would not say which. The date is written with its year unless `date` says
    otherwise. */
export function useSpanText(): (from: number, to: number, date?: (date: Date) => string) => string {
  const formats = useFormats();
  const wording = useWording();
  return (from, to, date = formats.date) => {
    /* A blocked time without an end - or a start - says so. */
    if (!Number.isFinite(from) || !Number.isFinite(to)) {
      const one = (at: number, open: string) => (Number.isFinite(at) ? `${date(new Date(at))} ${timeText(formats, at)}` : open);
      return wording.scheduleGhostTimes(one(from, wording.scheduleOpenStart), one(to, wording.scheduleOpenEnd));
    }
    const [a, b] = [new Date(from), new Date(to)];
    if (formats.date(a) === formats.date(b)) return `${date(a)} ${wording.scheduleGhostTimes(timeText(formats, from), timeText(formats, to))}`;
    return wording.scheduleGhostTimes(`${date(a)} ${timeText(formats, from)}`, `${date(b)} ${timeText(formats, to)}`);
  };
}

/** A subtask's appearances as they are drawn, then its progress, in words: the
    table's State column and the readout. */
export function useStateText(): (subtask: Subtask) => string[] {
  const formats = useFormats();
  const wording = useWording();
  return (subtask) => {
    const drawn = resolveAppearance(subtask.appearance);
    const share = subtask.progress;
    return [
      ...(drawn.provisional ? [wording.scheduleProvisional] : []),
      ...(drawn.fixed ? [wording.scheduleFixed] : []),
      ...(drawn.muted ? [wording.scheduleMuted] : []),
      ...(drawn.open ? [wording.scheduleOpenEnd] : []),
      ...(share === undefined || !Number.isFinite(share) ? [] : [wording.scheduleProgress(formats.number(Math.round(100 * Math.max(0, Math.min(1, share))), 0))]),
    ];
  };
}

/** A subtask's findings in words: the table's Findings column and the readout. */
export function useFindingsText(): (target: Extract<ScheduleTooltipTarget, { kind: "subtask" }>) => string[] {
  const wording = useWording();
  const duration = useDuration();
  return (target) => [
    ...target.overlapping.map((other) => wording.scheduleOverlapWith(other.name ?? other.id)),
    ...target.violatedDependencies.map((violated) => wording.scheduleViolatedBy(duration(violated.shortBy))),
    ...target.blocked.map((blocked) => wording.scheduleInBlockedTime(blocked.label)),
  ];
}

/** The dependency's lag, or nothing where it has none: "0 min" would read as a
    lag of its own. */
export function lagText(wording: { scheduleDependency: string }, duration: (ms: number) => string, lag: number): string {
  return Math.round(lag / MINUTE) === 0 ? wording.scheduleDependency : `${wording.scheduleDependency} ${duration(lag)}`;
}

/** What a dependency is headed with: its task, and both where it joins two. */
function dependencyHead(wording: { scheduleRoute: (from: string, to: string) => string }, target: Extract<ScheduleTooltipTarget, { kind: "dependency" }>): string {
  const { dependency, task, successorTask, from, to } = target;
  if (from !== undefined && to !== undefined && from.task !== to.task) return wording.scheduleRoute(task?.name ?? from.task, successorTask?.name ?? to.task);
  return task?.name ?? task?.id ?? dependency.id;
}

/** What the live region reads after the keys rest: the
    lane, the task and the subtask, the day and the times, and every finding
    by its name - the findings are spoken, never only coloured. The lane's
    label is the header's own node, so an application's label is read as it
    is shown. */
export function ScheduleReadout({ target, lane, lead, selected, date }: { target: ScheduleTooltipTarget; lane: ReactNode; selected?: boolean | undefined; lead?: { side: "leadIn" | "leadOut"; length: number } | undefined; date: (date: Date) => string }): ReactNode {
  const formats = useFormats();
  const wording = useWording();
  const duration = useDuration();
  const spanText = useSpanText();
  const stateText = useStateText();
  const findingsText = useFindingsText();
  if (target.kind === "subtask") {
    const { subtask, task } = target;
    const parts = [
      task?.name ?? subtask.task,
      subtask.name ?? subtask.id,
      spanText(subtask.from, subtask.to, date),
      ...stateText(subtask),
      ...findingsText(target),
      ...(selected === undefined ? [] : [selected ? wording.scheduleSelected : wording.scheduleNotSelected]),
      ...(lead === undefined ? [] : [`${lead.side === "leadIn" ? wording.scheduleLeadIn : wording.scheduleLeadOut} ${duration(lead.length)}`]),
    ];
    return (
      <>
        {lane}
        {`, ${parts.join(", ")}`}
      </>
    );
  }
  if (target.kind === "milestone") {
    const { milestone } = target;
    return (
      <>
        {lane}
        {`, ${wording.scheduleMilestone(milestone.label ?? milestone.id)}, ${date(new Date(milestone.at))} ${timeText(formats, milestone.at)}`}
      </>
    );
  }
  if (target.kind === "blocked") {
    const { blocked } = target;
    const parts = [wording.scheduleBlockedTime, ...(blocked.label === undefined ? [] : [blocked.label]), spanText(blocked.from, blocked.to, date)];
    return (
      <>
        {lane}
        {`, ${parts.join(", ")}`}
      </>
    );
  }
  const { dependency, from, to, violated } = target;
  return [
    dependencyHead(wording, target),
    lagText(wording, duration, dependency.lag),
    wording.scheduleRoute(from?.name ?? predecessorOf(dependency), to?.name ?? successorOf(dependency)),
    ...(violated === undefined ? [] : [wording.scheduleViolatedBy(duration(violated.shortBy))]),
    ...(selected === undefined ? [] : [selected ? wording.scheduleSelected : wording.scheduleNotSelected]),
  ].join(", ");
}

/** How many findings a tooltip writes out before it counts the rest. */
const TOOLTIP_FINDINGS = 4;

export function ScheduleTooltipContent({ target }: { target: ScheduleTooltipTarget }): ReactNode {
  const formats = useFormats();
  const wording = useWording();
  const duration = useDuration();
  const spanText = useSpanText();

  if (target.kind === "subtask") {
    const { subtask, task } = target;
    /* The ones that stop the work first; an overlap stands on the plot too. */
    const findings = [
      ...target.violatedDependencies.map((violated) => wording.scheduleViolatedBy(duration(violated.shortBy))),
      ...target.blocked.map((blocked) => wording.scheduleInBlockedTime(blocked.label)),
      ...target.overlapping.map((other) => wording.scheduleOverlapWith(other.name ?? other.id)),
    ];
    const listed = findings.length > TOOLTIP_FINDINGS + 1 ? TOOLTIP_FINDINGS : findings.length;
    return (
      <>
        <span className={styles.tooltipHead}>{task?.name ?? subtask.task}</span>
        <span>{subtask.name ?? subtask.id}</span>
        <span className={styles.tooltipTimes}>{spanText(subtask.from, subtask.to)}</span>
        {subtask.to >= subtask.from && <span>{duration(subtask.to - subtask.from)}</span>}
        {(subtask.leadIn ?? 0) > 0 && <span>{`${wording.scheduleLeadIn} ${duration(subtask.leadIn!)}`}</span>}
        {(subtask.leadOut ?? 0) > 0 && <span>{`${wording.scheduleLeadOut} ${duration(subtask.leadOut!)}`}</span>}
        {findings.slice(0, listed).map((finding, index) => (
          <span key={index} className={styles.finding}>
            {finding}
          </span>
        ))}
        {findings.length > listed && <span className={styles.finding}>{wording.scheduleMore(findings.length - listed, formats.count(findings.length - listed))}</span>}
      </>
    );
  }

  if (target.kind === "milestone") {
    return [target.milestone, ...(target.also ?? [])].map((milestone) => (
      <Fragment key={milestone.id}>
        <span className={styles.tooltipHead}>{wording.scheduleMilestone(milestone.label ?? milestone.id)}</span>
        <span className={styles.tooltipTimes}>{`${formats.date(new Date(milestone.at))} ${timeText(formats, milestone.at)}`}</span>
      </Fragment>
    ));
  }

  if (target.kind === "blocked") {
    const { blocked } = target;
    return (
      <>
        <span className={styles.tooltipHead}>{wording.scheduleBlockedTime}</span>
        {blocked.label !== undefined && <span>{blocked.label}</span>}
        <span className={styles.tooltipTimes}>{spanText(blocked.from, blocked.to)}</span>
      </>
    );
  }

  const { dependency, from, to, violated } = target;
  return (
    <>
      <span className={styles.tooltipHead}>{dependencyHead(wording, target)}</span>
      <span>{wording.scheduleRoute(from?.name ?? predecessorOf(dependency), to?.name ?? successorOf(dependency))}</span>
      <span>{lagText(wording, duration, dependency.lag)}</span>
      {violated !== undefined && <span className={styles.finding}>{wording.scheduleViolatedBy(duration(violated.shortBy))}</span>}
    </>
  );
}
