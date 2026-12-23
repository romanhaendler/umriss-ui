# Tests that fail on a busy machine

Status: done
Spec: ../spec.md
Blocked by: none

Spec: section 5, story 22.

- [x] The table's field contract, core's row of typed field, Today and Clear at 375 px, the calculation's metrics in their frame, and the dashboard's mode label wait for what they mean or select one element. No raised timeout, no retry.
- [x] Each still fails for the fault it guards; the fault is named under Comments.

## Comments

Fault put in by hand, the test red before and after the mend, then taken out again:

- Field contract: `<ProgressBar showLabel>` in the table's Search example. Now one test per demo; the longest took 4.7 s where all in one took up to 14.8 s. File alone, 3 runs: 20.4 / 21.9 / 8.7 s before, 50.4 / 18.8 / 22.7 s after (load 22 and 63): no faster, only no longer one sum against the limit.
- 375 px row: `.typed { min-width: 30ch }`. Cause read from the code, not reproduced: the panel scales in while three boxes are read one after another. File alone: 4.1 / 4.8 / 4.9 s before, 37.6 / 9.2 / 3.7 s after.
- Metrics in their frame: `.label { min-width: 20rem }`. The sweep is one call into the page instead of 854 round trips, and waits two frames for the observer. File alone: 12.2 / 18.0 / 11.4 s before, 38.9 / 7.1 / 6.4 s after.
- Mode label: `text-transform: uppercase` fixed on `.mode`. Waiting for the announcer first makes the old test fail with two matches; the new one passes. File alone: 2.9 / 3.1 / 2.7 s before, 39.7 / 2.6 / 2.6 s after.

The first "after" run of the browser files started at load 160.
