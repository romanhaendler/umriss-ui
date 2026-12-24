# The rule between column groups at 125 % on Linux

Status: ready-for-human
Spec: ../spec.md

`packages/table/tests-visual/group-rule.spec.ts` holds on macOS at every zoom. In Chromium of the Playwright image the example
`every-column-option-in-one-head` differs at 1.25: head, body and foot draw the rule's faint neighbouring pixel on different sides,
about half a device pixel apart. So the test is not one of the quick ones that GitHub runs.

- [ ] Decide whether half a pixel at 125 % is seen by anyone (Windows often stands at 125 %); then either the rule or the test's bound changes.
