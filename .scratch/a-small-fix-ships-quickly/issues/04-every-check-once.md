# Every check once

Status: ready-for-agent
Spec: ../spec.md
Blocked by: 03

Spec: section 3, stories 11-16 and 23.

- [ ] The checks are one reusable workflow with a job each for lint, types, unit tests per package, build with `check:dist`, Semgrep, and layout checks per package.
- [ ] A pull request calls it; on a push Publish does, and `publish` needs all of it. The job with the token stays as it is; the concurrency group is its own.
- [ ] The manual check of npm's trust runs no check.
- [ ] A skipped job lets `publish` go on only where the script said so.
- [ ] Not provable here: the runs the spec lists need a push. They are named under Comments for the maintainer.
