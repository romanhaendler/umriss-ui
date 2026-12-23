# A small fix ships quickly

Status: ready-for-agent
Date:   2026-12-23
Origin: the maintainer, after 0.60.0: a fix of ten minutes must not be followed by hours of waiting; and the
tests themselves are to be made faster.

## Problem Statement

The maintainer fixes a bug in ten minutes and then waits hours until the version can be approved for npm. The
wait does not depend on the size of the fix. Every release checks all seven packages, and much of it several
times:

- The full visual suite (5,231 tests passed, 39.5 minutes with four workers) runs on the maintainer's machine,
  which must be quiet meanwhile, because its baselines are macOS pictures.
- Lint, types, unit tests, build and the check of the built packages run locally, again in CI and again in
  Publish. In the run of 0.60.0 CI's `check` job took 594 s and Publish's `build` job 595 s, for the same commit.
- The layout checks run in three engines locally in Docker and again in CI, one package after the other: 1,087 s.
- Unit tests alone take about half of the `check` job (306 s), all packages in one job.
- The suite is so long that it is not repeated after a last small change. On `main` eight pictures under forced
  colours are therefore red today, four of the schedule and four of the calculation: the full run reported them,
  the renewal of the baselines missed them, and no later run said so. What they show is intended.
- Some tests fail when the machine is busy. Each such failure costs another run to show it was nothing.

## Solution

A change is checked once, on GitHub, for the packages it can affect, on many machines at once. The maintainer
or an agent runs only the quick checks of the changed package locally, then pushes. The approval for npm
appears when everything is green, and nothing reaches npm before. A small fix follows a short written path; a
larger release keeps the thorough one.

The price is accepted: some failures show only after the push to `main`. They are still found before npm.

## User Stories

1. As the maintainer, I want a fix in one package to be checked for that package and those that use it, so that I do not wait for the rest.
2. As the maintainer, I want a change to core or to the demo shell to be checked everywhere, so that speed costs no safety.
3. As the maintainer, I want to see which packages a change affects and why, so that I can trust the choice.
4. As the maintainer, I want anything the rule does not know to count as affecting everything, so that a gap in the rule never skips a check.
5. As the maintainer, I want to ask for the full check by hand, so that I can be thorough when I wish.
6. As the maintainer, I want the visual suite to run on GitHub, so that my machine stays free.
7. As the maintainer, I want the visual suite split over several machines, so that it takes minutes.
8. As the maintainer, I want the changed pictures of a failed run in one download, so that I can look at them without running anything.
9. As the maintainer, I want one set of baselines, so that a picture is renewed once.
10. As the maintainer, I want to renew a baseline on my Mac and have it match GitHub's, so that I am not guessing.
11. As the maintainer, I want the same commit checked once, so that Publish does not repeat CI.
12. As the maintainer, I want the approval offered only when lint, types, unit tests, layout checks, pictures and the built packages are green, so that I can approve without looking further.
13. As the maintainer, I want a push that releases nothing to be checked and to ask for no approval, so that everyday work stays quiet.
14. As the maintainer, I want a new push to be checked while an older version still waits for approval, so that one does not block the other.
15. As the maintainer, I want the job that holds the npm token to keep running no foreign code, so that the release stays as safe as it is.
16. As the maintainer, I want npm to go on trusting the workflow, so that no package has to be set up again.
17. As an agent, I want one command that runs the quick local checks for what I changed, so that I do not choose by hand.
18. As an agent, I want a written path for a small fix, so that I do not run the long one out of caution.
19. As an agent, I want to know when a fix is not small, so that I take the long path when it matters.
20. As an agent, I want what I find beside a fix to become a ticket, so that the fix ships without it.
21. As the maintainer, I want no loss of tests in the change, so that I can compare the counts before and after.
22. As the maintainer, I want tests that fail only on a busy machine mended, so that a red run means something.
23. As a contributor, I want a pull request checked by the same rules, so that there is one standard.
24. As a contributor on Linux, I want the baselines to work on my machine through the same container, so that I can run the suite at all.
25. As the maintainer, I want the measured times before and after written down, so that I know whether it was worth it.
26. As the maintainer, I want the slowest tests made faster, so that the wait shrinks locally as well as on GitHub.
27. As the maintainer, I want a test to prove the same after it was made faster, so that speed is not bought with proof.
28. As an agent, I want the unit tests of one package done in seconds, so that I run them after every change.
29. As the maintainer, I want to be told when a test becomes slow, so that the suite does not grow back.

## Implementation Decisions

### 1. Which packages a change affects

- One small script takes a base commit and prints the affected packages, each with its reason. Local commands
  and the workflow both use it; the rule exists once.
- It derives the graph from the packages' own manifests: a changed package affects itself and every package
  that depends on it, directly or not.
- One edge is in no manifest: a demo may reach another package's source by alias. Core's demo does so for its
  control room, the dashboard's for its trends. The script reads these from the demos' build configuration. A
  package reached only so runs what looks at its demo: its types (the demo's, and the tests' that import the
  reached sources), its smoke test and its browser checks.
- Everything is affected by a change to the demo shell, the lockfile, the root configuration, the shared
  scripts or the workflows, and by any path the script does not know.
- A change only to documents runs no lint, types, build, Semgrep or layout check: it runs the site's gates and
  the unit tests that read documents.
- Tests read documents, so the demo shell's unit tests run on every change, documents and releases included,
  and a changed document of a package runs those of its unit test files that read documents.
- The base of a push is the last commit of `main` whose checks were green, not simply the one before: a red
  push followed by a small green one must not hide the first.
- A release commit raises every manifest and writes every changelog, so by paths alone it would affect
  everything. The script leaves out a manifest whose only changes are the version and the ranges between the
  packages, and a changelog. The built packages are always checked for all seven.

### 2. Pictures on GitHub

- The pictures are taken in the Playwright Linux container, pinned by digest and matching the Playwright
  version in the lockfile. The runners are Linux on ARM, the architecture Docker has on the maintainer's Mac,
  so that a baseline renewed there is the one GitHub compares.
- **This is an assumption and is proved first**, before any baseline is replaced: two packages are photographed
  on the Mac in the container and on a runner, and compared at the tolerance in force. If they differ,
  baselines are renewed only by a workflow run whose pictures are downloaded and checked in.
- The Linux baselines replace the macOS ones, about 2,260 files and 80 MB. Two sets would mean every renewal
  twice. The replacement is one commit that changes nothing else; a sample of every package is looked at
  against the old pictures.
- The suite is split with Playwright's own sharding. The number of machines follows the number of affected
  packages, at most ten.
- A failed run offers one download with expected, actual and difference.
- The unused workflow for macOS goes.
- **A new ADR** records where pictures are taken and why.

### 3. Every check once

- The checks become one reusable workflow. A pull request calls it; on a push to `main` Publish calls it. So one
  push has one run, and a commit is checked once.
- Publish stays the file npm trusts, with the environment `npm`. Its `publish` job still installs nothing,
  runs no package script and alone holds the token.
- The order is: find what is not on npm; the checks; pack; wait for approval; publish. The job that packs runs
  no check again except the one on the built packages.
- `publish` needs every check. A skipped check counts as passed only where the script said the package is not
  affected.
- The group that keeps two publications apart moves from the whole workflow to the `publish` job. Otherwise a
  version waiting for approval would hold up the checks of every later push.
- The manual check of npm's trust stays and runs none of the checks.
- Within the checks, lint, types, unit tests, build with the check of the built packages, layout checks and
  pictures are jobs of their own. Unit tests and layout checks run one job per affected package.
- The three engines are no longer run locally before a push. CI does it, before npm.

### 4. The path for a small fix

- `docs/releasing.md` gets the short path beside the long one. A fix is **small** when it changes the source of
  one package that is neither core nor the demo shell, adds no export, prop or wording key, and needs no ADR.
- The short path:
  1. A test that fails without the fix.
  2. The local command: lint, types and unit tests of the package, and its quick layout checks in Chromium.
  3. One review of the diff. Its findings are fixed without a second round, unless a fix changes the approach.
  4. Release commit and push.
  5. The approval.
- What is found beside the fix becomes a ticket for the next version and holds nothing up.
- Everything else takes the long path: reviews until nothing is found, the look at every changed picture, the
  fresh worktree. The long path loses only what GitHub now does.

### 5. Tests that fail on a busy machine

- Four are known: a unit test of the table's field contract, which ran into its 30 s limit; core's row of typed
  field, Today and Clear at 375 px; the calculation's metrics that must not widen the frame; and the dashboard's
  mode label, whose text stands both in the label and in the live region.
- Each is given what it really waits for, or a selector that means one element. Raising a timeout is not a
  mend, and neither is a retry: the suite keeps none.

### 6. The tests themselves

Measured on 2026-12-23, on the maintainer's machine unless CI is named:

| What | Time |
| --- | --- |
| Visual suite of the schedule, 4 workers | 241 s |
| The same, 7 workers | 207 s, and two more tests failed under the load |
| Its 250 example and page pictures | 358 s of 915 s spent in tests, 1.4 s each |
| Its 412 skipped tests | 6 s |
| Unit tests of the table | 44 s; 167 s in CI |
| The same without isolation | 54 s, and four tests failed |
| Slowest unit test files in CI | table's demo smoke test 43 s, the demo shell's props reader 32 s and guard of the generated texts 29 s, the alarm list's flood 24 s, the table's server mode 16 s |

What follows from it:

- **Chromium's layout checks run once.** The visual suite runs the same tests in Chromium. Once it runs on
  GitHub, the three-engine job runs Firefox and WebKit only, for a package whose pictures run in the same check.
- **One page load, two pictures.** A picture test loads its page once and is photographed light, then dark,
  instead of loading it in two projects. File names stay. It is tried on one package first and kept only if
  every picture equals its present baseline and the time falls. Behaviour tests stay light only, the
  accessibility run stays in both themes.
- **The slow unit test files are taken one by one**, the five above first. Look for work repeated per test that
  could be done once per file: reading and parsing the sources, building the texts, mounting a page. What a
  test asserts does not change.
- **Tests without a DOM run without one.** About 100 test files outside charts name nothing of a DOM but start
  jsdom, which takes a fifth to a third of the time. They get the node environment, as charts' already have.
- **No waiting by the clock.** About 60 places in the browser suites wait a fixed time. Each waits for what it
  means instead, unless the elapsed time is the subject of the test.
- **A slow test is reported.** The check lists the ten slowest files at its end. It does not fail for them: a
  limit in seconds would only make another load-sensitive test.

Not worth doing, by the same figures: more local workers, giving up isolation, removing the skipped tests.

### Order of work

1. The eight missed baselines: looked at, renewed, and nothing else in the commit. Then `main` is green.
2. The four load-sensitive tests. Useful at once.
3. The script and the local command.
4. One workflow for the checks, split into jobs. This alone ends the double run.
5. The slow unit tests, the node environment and the fixed waits. Independent of the rest; one ticket per package.
6. One load for two pictures, tried on the schedule. Before the baselines are replaced, because only the
   present ones can prove that nothing changed.
7. The proof of the Linux pictures, then the replacement, then the shards.
8. The documents, and the times measured on the first real release.

## Testing Decisions

- **One new seam: the script that names the affected packages**, called with a list of changed paths and given
  the real manifests. Its cases are the contract:
  - schedule alone: schedule, and core's demo;
  - charts: charts, schedule, and the demos of core and the dashboard;
  - table: table, alarms, and core's demo;
  - core, demo shell, lockfile, an unknown path: everything;
  - documents only: the site's gates and the unit tests that read documents;
  - a release commit with a fix in one package: that package's set.
- The aliases are held by a test that compares what the script found with the imports the demos really have, so
  that a new one cannot be missed.
- Prior art: the unit tests of the repo's other scripts, which live with the demo shell's tooling.
- The workflow has no unit test. It is proved by runs, and what was seen is written into the ticket:
  - a push that releases nothing asks for no approval;
  - a fix in one package starts only its jobs;
  - a deliberately broken picture on a pull request keeps the run red and offers the download;
  - the manual check of npm's trust passes.
- A test made faster is proved by breaking what it guards: the fault it was written for is put in once, by hand,
  and the test must fail as before. The ticket names the fault.
- Before the old checks go, the number of tests the new jobs run is compared with the old for a change that
  affects everything. A smaller number needs a reason for each missing test.

## Out of Scope

- **Fewer tests, a looser tolerance, retries.** The time comes from choosing, splitting and not repeating.
- **Publishing without the maintainer's approval.** The approval stays with a person.
- **Releasing packages under different numbers** (ADR-0066). All seven still go out together.
- **Paid runners or a paid service.** The repository is public and uses GitHub's standard runners.
- **A build cache across packages.** Build takes about 20 s.
- **The manual checks of a release:** the VoiceOver pass and opening an XLSX file.

## Further Notes

- The aim is about 15 minutes from the push to the approval for a small fix in one package. That is an estimate:
  the visual suite has never run on GitHub. The last step measures it.
- The longest single piece today is the layout checks in three engines, 1,087 s for seven packages in a row. One
  job per package removes most of it.
- GitHub limits how many jobs run at once. If the jobs of a full check wait for each other, fewer shards are the
  first thing to try.
- The maintainer's rule to run the three engines in Docker before every push changes with the one workflow. Until then it holds.
- The seams were proposed by the agent and still need the maintainer's word.
