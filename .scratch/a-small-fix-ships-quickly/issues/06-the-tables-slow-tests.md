# The table's and the alarms' slow tests

Status: done
Spec: ../spec.md
Blocked by: 02

Spec: section 6. The table's demo smoke test (43 s in CI) and server mode (16 s), the alarm list's flood (24 s).

- [x] As in 05.

## Comments

- Alarm list's flood: the queries by role over 500 and 1,000 rows were the work to spare (the button found once per render, checkboxes and rows as elements). Fault: the table's rows keyed with `rowKey + Math.random()`; both tick tests red before and after. File alone, 3 runs: 36.3 / 27.2 / 30.8 s before, 13.5 / 16.6 / 11.6 s after (load 14 to 80); run again in alternation: 13.9 / 67.9 / 69.9 s against 21.0 / 38.6 / 29.4 s. What is left is React rendering the rows each tick.
- Table's demo smoke test, unchanged: 35.5 / 45.6 / 23.3 s. The time is mounting 32 pages (8 s) and 156 examples (8 s); each mount is what its test asserts, none is repeated within the file that could be dropped without asserting less.
- Server mode, unchanged: 4.4 / 3.6 / 3.8 s, about 2 s of it in the tests. Each needs its own table, and the queries by role are part of what it asserts.
