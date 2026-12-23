# Every check once

Status: done
Spec: ../spec.md
Blocked by: 03

Spec: section 3, stories 11-16 and 23.

- [x] The checks are one reusable workflow with a job each for lint, types, unit tests per package, build with `check:dist`, Semgrep, and layout checks per package.
- [x] A pull request calls it; on a push Publish does, and `publish` needs all of it. The job with the token stays as it is; the concurrency group is its own.
- [x] The manual check of npm's trust runs no check.
- [x] A skipped job lets `publish` go on only where the script said so.
- [x] Not provable here: the runs the spec lists need a push. They are named under Comments for the maintainer.

## Comments

Not proved here, each needs a push; for the maintainer, with what was seen written below:

- A push that releases nothing runs the checks and asks for no approval.
- A fix in one package starts only its jobs.
- The manual check of npm's trust (Publish, *Run workflow* with `check`) passes and runs no check.
- The first push finds no green `checks / passed` and checks everything; the next one takes it as its base.
- A version waiting for approval does not hold up the checks of a later push.

The broken picture that keeps a pull request red waits for the pictures job.

The number of unit tests, on one tree, on 2026-12-23: what the old workflow ran (`pnpm test:unit`) and what the
`unit` jobs run when everything is affected (`test:unit` of each of the eight packages) are the same 7,077 tests in
596 files: core 2,819, charts 1,175, table 1,475, schedule 611, calculation 212, dashboard 140, alarms 222, the
demo shell 423. A change that affects less runs less, on purpose.
