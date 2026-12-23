# A blocked time is a stop of the walk

Status: accepted
Date:   2026-12

A blocked time with no work on it was drawn and nothing else: no key reached it,
no tooltip named it, no table listed it. A planner who uses a screen reader
learnt that a lane was on maintenance only once work lay in it.

**A blocked time is met like a milestone (ADR-0053): read-only, a stop of the
walk, a hit of its own.** `ScheduleHit` and `ScheduleTooltipTarget` gain the
kind `"blocked"`, carrying the `BlockedTime`; the walk is how a keyboard meets
anything on the plot (ADR-0030).

- **Order.** By start within the lane; at one instant milestone, blocked time,
  subtask.
- **Hit last.** It lies behind everything, so milestones, subtasks and
  dependencies are hit first, the bare lane after it.
- **Read-only.** No selection, no intent, no finding of its own. A press on it
  pans.
- **Its own ends.** Tooltip, readout and data table give them, also where they
  lie past the plan or the view. The summary says how many there are.
- **One the calendar removes** as a whole is not drawn, and so neither hit,
  walked, listed nor counted.

## Considered Options

- **A sentence in the lane's header or the summary.** Says that a lane is
  blocked, not when, and a long plan makes it unreadable.

## Consequences

- A `tooltip` function and an `onInteraction` handler meet a new kind, where a
  pointer over blocked time was `"lane"` before.
