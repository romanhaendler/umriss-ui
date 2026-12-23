# What the plan shows, its table and its keys say too

Status: ready-for-agent
Date:   2026-12-23
Origin: the analyses made beside each bug of 0.60.0; the maintainer asked for a spec of all open points.

## Problem Statement

While the bugs of 0.60.0 were fixed, each area was searched for more of the same. What was found and left
alone falls into four groups:

1. **A reader who does not see the plot misses facts that are drawn on it.** A blocked time with no work on it
   is reached by no key, named by no tooltip and listed in no table: a planner who uses a screen reader cannot
   learn that a lane is on maintenance on Thursday until work already lies in it. The schedule's data table
   also says nothing of dependencies that fit, lane groups, lanes without work, the now line, a subtask's
   appearance and progress, or the selection. The charts' data table names no limit.
2. **The documents say what the code does not do.** They say in several places that a dependency joins
   subtasks of one task only. The schedule draws, checks, walks and ripples a dependency across tasks as any
   other, without a warning.
3. **Marks and words lie on each other.** The labels of overlapping subtasks print over each other, a label
   runs across a milestone further along the bar, and a milestone on the edge of a selected subtask takes the
   press meant for the edge.
4. **Small texts mislead.** At some zooms the schedule's bands show no year; the now line has no text; a
   chart over one full year is captioned "from 1 Jan 00:00 to 1 Jan 00:00"; an excess below the format's
   precision reads "+0"; a cell's editor puts its text on another side than the column.

## Solution

Whatever the plan draws can also be reached by the keys and read in the data table. The documents say that a
dependency may join any two subtasks. A bar label takes the free part of its bar, and the grips of the selected
subtask can always be taken. Every text says which year, which moment and how much.

A plan or a chart without blocked time, groups, appearances or limits looks and reads as before.

## User Stories

### Blocked time

1. As a planner using a screen reader, I want the arrow keys to stop at a blocked time, so that I learn a lane is not available before I put work there.
2. As a planner using a screen reader, I want a blocked time read with its lane, its label and both its ends, so that I know why and for how long.
3. As a planner using a screen reader, I want a blocked time without a label read as "Blocked time", so that I can tell it from work.
4. As a keyboard user, I want blocked times in time order among the work and the milestones of a lane, so that the walk follows the plan.
5. As a keyboard user, I want a lane that holds nothing but a blocked time to be reachable, so that no lane is silent.
6. As a keyboard user, I want the view to follow me to a blocked time, so that I see where I stand.
7. As a planner with a mouse, I want a tooltip on a blocked time, so that I read "Maintenance" and not only a hatch.
8. As a planner with a mouse, I want work lying in blocked time to keep its own tooltip, so that the bar stays what I point at.
9. As a planner, I want a press on a blocked time to pan as on an empty lane, so that nothing about dragging changes.
10. As a planner using a screen reader, I want the summary to say how many blocked times the plan has, so that I know to look for them.
11. As a German reader, I want all of it in German, so that the plan speaks one language.

### The schedule's data table

12. As a reader of the table, I want a row for each blocked time in view with its lane, label, start, end and duration, so that the table is the whole plan.
13. As a reader of the table, I want each subtask to name what it follows and with which lag, so that I see the order without the lines.
14. As a reader of the table, I want a predecessor of another task named with its task, so that I do not look for it in the wrong one.
15. As a reader of the table, I want the lane's group named where the plan has groups, so that "Press 2" of two halls is told apart.
16. As a reader of the table, I want a lane without anything in view to have a row that says so, so that I see free capacity.
17. As a reader of the table, I want the present moment named where the plan has a now line, so that I know what is behind and what is ahead.
18. As a reader of the table, I want provisional, fixed, muted and open work and its progress in words, so that no statement is made by the drawing alone.
19. As a reader of the table, I want to know which rows belong to the selected task, so that the table and the plot agree.
20. As a reader of a simple plan, I want no empty columns, so that a plan without dependencies, groups or appearances keeps its short table.
21. As a planner using a screen reader, I want the readout of a subtask to name its appearance and progress too, so that the keys say no less than the table.

### The charts' data table

22. As a reader of a chart's table, I want its labelled limits named with their values, so that I can judge the values in it.
23. As a reader of a chart's table, I want a limit band read as its two edges, so that I know the range.
24. As a reader of a chart with several axes, I want each limit under the table whose series it belongs to, so that a value is held against the right one.
25. As a developer, I want nothing new to switch on, so that every existing chart gets it.

### Dependencies across tasks

26. As a developer, I want the documents to say that a dependency may join subtasks of different tasks, so that I use what the schedule already does.
27. As a developer, I want to read which task such a dependency belongs to when it is selected, so that my selection handler is not surprised.
28. As a developer, I want to read that `ripple` pushes work of other tasks through such a dependency, so that I ask before applying it.
29. As a planner, I want the tooltip and the readout of such a dependency to name both tasks, so that I see it leaves mine.
30. As a planner, I want such a dependency shown as selected when either of its tasks is, so that I see what my task waits for.

### Labels and marks

31. As a planner, I want the label of a bar to end where a bar drawn over it begins, so that I can read both.
32. As a planner, I want an overlap to stay drawn as the finding it is, so that tidier labels hide no conflict.
33. As a planner, I want a label to end before a milestone further along the bar, so that no letter lies on the diamond.
34. As a planner, I want a label to use the free part after a milestone near the bar's start, so that it does not vanish needlessly.
35. As a planner, I want a label left out when no free part is wide enough to read, so that I see no letter with an ellipsis.
36. As a planner, I want to take the edge or the grip of the selected subtask even where a milestone stands on it, so that I can always stretch it.
37. As a planner, I want a milestone on a subtask that is not selected to behave as today, so that a press on it still moves nothing.

### Years and the present

38. As a planner, I want to see the year at every zoom, so that "01/07" is never a guess.
39. As a planner, I want the year to stand still while I pan, so that the bands do not flicker.
40. As a planner looking across New Year, I want both years named, so that I know the view crosses one.
41. As a planner using a screen reader, I want the summary to say the present moment where a now line is asked for, so that the line has a text.
42. As a reader of a chart over one full year, I want its caption to tell the two New Years apart, so that the span is not read as nothing.

### The table

43. As a user editing a cell, I want the text to stay on the column's side when the editor opens, so that it does not jump.
44. As a user editing a centred checkbox column, I want the checkbox to stay in the middle, so that it stands where the value stood.
45. As an operator, I want a violated limit never to read "+0", so that a small excess is not taken for none.
46. As an operator, I want an excess the format can show to be written as before, so that nothing else changes.

## Implementation Decisions

### Blocked time is a stop, as a milestone is

- The walk of the active subtask takes blocked times in beside the subtasks and milestones, ordered by start.
  At one instant the order is milestone, blocked time, subtask.
- The public hit and the public tooltip target each gain the kind `"blocked"`, carrying the `BlockedTime`. A
  caller's own `tooltip` function is called with it, as it is with a milestone; the changelog says so under
  "Changed", with its migration line.
- A blocked time is hit last: after milestones, subtasks and dependencies, before the bare lane.
- It is read-only: no selection, no intent, no finding of its own. A press on it pans.
- The active blocked time is outlined within its lane. The hatch stays as it is.
- Tooltip and readout use the existing wording for blocked time, its label after it, and the span text the
  subtasks use. A blocked time reaching past the plan is read with its own ends, not the view's.
- The summary counts the plan's blocked times in a sentence of its own, only where there are any. The count
  that exists today is of subtasks in blocked time and stays.
- A calendar can remove a whole blocked time from the axis. It is then not drawn, and neither walked nor listed.
- **A new ADR** records this, beside ADR-0053, whose reasoning it follows: the walk is how a keyboard meets
  anything on the plot.

### The schedule's data table

- One table stays one table. New columns appear only where the rows in view have something for them:
  - **Group**: the path of lane groups, before the lane, where the plan has groups.
  - **Follows**: each predecessor by name with its lag, separated as the findings are; a predecessor of another
    task with its task's name.
  - **State**: the appearances in words, then the progress in per cent.
- Order of the columns: Group, Lane, Task, Subtask, From, To, Duration, Follows, State, Findings.
- A blocked time is a row like a milestone's: its name in the subtask column, From, To, Duration, no findings.
- A lane without an entry in view has one row: its name, and "Nothing in view" as the row's text.
- The now line is a sentence in the caption, where one is asked for, also when it lies outside the view.
- The rows of the selected task carry `aria-current="true"` and the row's ground is marked in the table.
- Contradictory appearances are settled by `resolveAppearance`, so the table says what is drawn.
- The words of the four appearances and of the progress are new wording keys in English and German, and the
  readout uses the same ones. Words: provisional, fixed, muted, open end; German: vorläufig, fest,
  zurückgenommen, offenes Ende.

### The charts' data table

- The caption of a table gets the sentence the summary already has for labelled limits, with the same wording
  and the same formats.
- A table lists the limits of its own x axis and of the y axes its series stand on.
- A limit without a label is still named nowhere (ADR-0055).
- ADR-0055 says the data table is untouched. **This changes that sentence**, and the ADR gets a note.

### Dependencies across tasks are allowed

- The code stays as it is in what it computes. The README, the demo's outline (four sentences), the type's
  description and the glossary's **Dependency** change; the item leaves the README's "not yet" list. The planning
  documents of the road to 1.0 already count this as built.
- A dependency belongs to the task of its predecessor: that is the task a click on it selects.
- It is drawn as selected when either of its two tasks is.
- Tooltip and readout name both tasks where they differ, joined as the route's two ends are.
- It stays finish-to-start only (ADR-0032).

### Labels and marks

- One rule for the label's place: the first stretch of the bar's visible main time that is free of milestones,
  caps and bars drawn over it, and at least as wide as the smallest readable label. None: no label. It replaces
  the present rule that looks only at the label's first pixels.
- "Drawn over it" means a subtask of the same lane at a greater overlap depth. The bars themselves and the
  finding's band do not change.
- For the **selected** subtask, where the caller handles the intent, its edges and grips are tried before the
  milestones. Everywhere else a milestone is hit first (ADR-0053). The ADR gets a note.

### Years and the present

- Where the coarse band writes its dates without a year, the empty corner beside it names the year, or both
  years where the view crosses a New Year. Where a zone's name stands there, the year follows it.
- The corner is part of the bands' picture and hidden from a screen reader, which has the summary.
- The view ends before its last instant, as the other texts already hold: a view ending at New Year's midnight
  is in one year.
- The summary gets a sentence with the present moment where the caller asks for a now line. It is a
  description, not a live region, so a clock that moves on does not speak.
- Charts: where the two ends of a named range are different instants but would be written alike, both are
  written with the year. This holds for the caption and for the summary's range.

### The table

- The editor's field takes the side of its column: the text of the text, number, date and select editors, and
  the place of the checkbox. The side is the one the cell already computes, so a column without `align` keeps
  numbers at the end and text at the start.
- An editor of the caller's own is not touched.
- An excess that its format would write as zero is written with one significant digit in the same notation and
  unit: "+0.04" where the format has one decimal. It is judged on the written digits, not by guessing from the options.

### Wording

- New required keys enter `Wording` for the schedule, in English and German. A hand-written wording must add
  them; the changelog lists them.

### Release

- These are additions, so the version is **0.61.0**. The road to 1.0 says polishing adds no capability:
  everything here makes an existing statement reachable or true.

### Order of work

1. Documents on dependencies across tasks, with both tasks named and the selection.
2. Blocked time as a stop. The table's row for it builds on this.
3. The schedule's data table.
4. The label's place and the grips.
5. Years and the present, schedule and charts.
6. The charts' limits, the table's editors and the excess: three small tickets, independent of the rest.

## Testing Decisions

- A test says what a reader sees, hears or gets reported, never how it is computed. Expected texts are written
  out, not built from the wording.
- **One seam for nearly everything: the mounted component in jsdom**, as an application uses it. The existing
  suites there are the prior art:
  - blocked time as a stop, tooltip and readout: beside the milestones' and the readout's suites, which already
    press keys and read the live region;
  - the data table: beside its present suite, with one test that a plain plan's table is unchanged;
  - summary and now line: beside the summary's suite;
  - the charts' limits and the full year: beside the charts' data table and year suites;
  - editors and excess: beside the table's cell editing and excess suites.
- **Two existing lower seams**, only where jsdom has no layout:
  - the label's place is a pure function with a suite of its own, whose cases for a mark further along change;
  - the grip before the milestone is decided by the gestures, which have a suite without a browser.
- **The browser** proves only what neither can: the outline of the active blocked time, the corner's year at
  three zooms, labels of overlapping bars, and the side of an open editor. New pictures come from new examples;
  changed baselines are looked at one by one.
- The accessibility run covers the opened table with every new column.
- No new kind of test and no new helper is needed.

## Out of Scope

- **Packing overlapping subtasks into sub-lanes.** The offset is the finding (glossary: **Overlap**).
- **Milestones standing almost at one instant.** They still lie on each other. The keys and the table reach
  each one, and a closer zoom parts them.
- **A milestone on a fixed bar's cap.** The other cap and now the table say "fixed".
- **A milestone at the start of a selected subtask's lead-in stays under the grip.** The grip wins on purpose;
  the milestone is seen again once the selection goes.
- **A flex column without `minWidth` shrinking to its head.** This is documented as the default; `minWidth` is the answer.
- **An option to hide the excess.** A wish of its own. It needs a case first.
- **Dependency types, critical path, moving a blocked time** (ADR-0032, ADR-0023).
- **Two leftovers nobody could reproduce:** days and months alternating at the walking limit of 400 days on a
  very wide plot, and month or year lines 5 to 11 px apart at the edge of a calendar that covers only part of a
  view of several years. Each gets a ticket when someone sees it.

## Further Notes

- The seams were proposed by the agent and still need the maintainer's word.
- The maintainer had been asked what should hold for dependencies across tasks. The answer taken here, that
  they are allowed, is the agent's, because the code and the planning documents already agree. The other way
  would be a warning in development and would take away something that works.
- Pictures will change for the coarse band's corner on every plan whose dates are written short. That is the
  widest visible effect of this spec.
