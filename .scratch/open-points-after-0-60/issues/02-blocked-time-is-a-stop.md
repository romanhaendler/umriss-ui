# A blocked time is a stop of the walk

Status: ready-for-agent
Spec: ../spec.md
Blocked by: none

Spec: "Blocked time is a stop, as a milestone is", stories 1-12.

- [ ] The keys stop at a blocked time in time order (milestone, blocked time, subtask at one instant), also on a lane that holds nothing else, and the view follows.
- [ ] `ScheduleHit` and `ScheduleTooltipTarget` have the kind `"blocked"`; it is hit after everything but the bare lane; a press on it pans; no selection, no intent.
- [ ] Tooltip and readout: lane (readout), "Blocked time" with its label, its own ends. English and German.
- [ ] The summary counts the plan's blocked times, only where there are any.
- [ ] The active one is outlined, under forced colours too. One the calendar removes is neither walked nor listed.
- [ ] The data table has a row for each in view.
- [ ] An ADR beside ADR-0053, and the glossary's **Blocked time** and the key help where they need it.
