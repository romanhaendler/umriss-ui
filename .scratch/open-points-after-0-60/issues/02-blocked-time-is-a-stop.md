# A blocked time is a stop of the walk

Status: done
Spec: ../spec.md
Blocked by: none

Spec: "Blocked time is a stop, as a milestone is", stories 1-12.

- [x] The keys stop at a blocked time in time order (milestone, blocked time, subtask at one instant), also on a lane that holds nothing else, and the view follows.
- [x] `ScheduleHit` and `ScheduleTooltipTarget` have the kind `"blocked"`; it is hit after everything but the bare lane; a press on it pans; no selection, no intent.
- [x] Tooltip and readout: lane (readout), "Blocked time" with its label, its own ends. English and German.
- [x] The summary counts the plan's blocked times, only where there are any.
- [x] The active one is outlined, under forced colours too. One the calendar removes is neither walked nor listed.
- [x] The data table has a row for each in view.
- [x] An ADR beside ADR-0053, and the glossary's **Blocked time** and the key help where they need it.
