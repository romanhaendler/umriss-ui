# Tests without a DOM run without one

Status: done
Spec: ../spec.md
Blocked by: 05, 06

Spec: section 6. Core, table, schedule, calculation, dashboard, alarms.

- [x] Every unit test file that needs no DOM runs in the node environment; the number of tests is unchanged. Times under Comments.
- [x] `pnpm check` lists the ten slowest files at its end and does not fail for them.

## Comments

Tests before and after: core 2819, table 1475, schedule 594, calculation 212,
dashboard 140, alarms 222, identical test by test. Files now in node: core 51
of 176, table 28 of 147, schedule 27 of 51, calculation 13 of 24, dashboard 9
of 27, alarms 12 of 27.

Wall time in seconds, before and after in turn, load average 27 to 107:

| | before | after |
| --- | --- | --- |
| table | 89, 89, 100 | 82, 67, 163 |
| core | 103, 89, 85 | 74, 83, 54 |
