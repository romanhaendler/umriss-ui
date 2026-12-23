# One page load, two pictures

Status: ready-for-agent
Spec: ../spec.md
Blocked by: 01

Spec: section 6. Tried on the schedule.

- [x] Every example and page picture is taken light and dark from one load, under its present file name, and equals its present baseline.
- [ ] Kept only if the time falls; both times under Comments. If kept, the other packages follow.

## Comments

Tried on the schedule and kept. Whole schedule suite, 2 workers, old and new in turn on a busy Mac:

| Run | Old | New |
| --- | --- | --- |
| 1 | 537 s | 443 s |
| 2 | 570 s | 492 s |

- 1216 tests before and after; 126 more are skipped, the picture tests of `schedule-dark`. All 252 pictures
  are still compared, and the same 22 differ in all four runs.
- Broken baselines fail: light alone, dark alone, and both of one example.
- The schedule follows a theme change at run time: no dark picture needed anything but the switch.
- Run alone, `--project=schedule-dark` takes no screenshot of `screenshots.spec.ts`.

The other packages need the same helper in their `screenshots.spec.ts` (put it in `packages/demo/checks` with
the second one) and, each, a proof of its own:

- alarms, dashboard: page and example loops only.
- charts, table, calculation: also tests that click, focus, hover or zoom first; that state survives the switch
  and has to be shown to give the present dark picture. Charts repaint on the switch through their own theme observer.
- core: 12 calls, among them palette, drawer, popover and toasts, which clip the window and depend on hover,
  focus or a stack's state. Convert the plain loops first.

Open: the other packages. It saves about 15 % of the schedule's time, so it holds up no release.
