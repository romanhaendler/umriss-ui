# Tests without a DOM run without one

Status: ready-for-agent
Spec: ../spec.md
Blocked by: 05, 06

Spec: section 6. Core, table, schedule, calculation, dashboard, alarms.

- [ ] Every unit test file that needs no DOM runs in the node environment; the number of tests is unchanged. Times under Comments.
- [ ] `pnpm check` lists the ten slowest files at its end and does not fail for them.
