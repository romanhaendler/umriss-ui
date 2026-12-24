# In Safari, Tab stops behind the sticky footer now and then

Status: ready-for-agent
Spec: ../spec.md

The scroll area's `scroll-padding-bottom` keeps what Tab brings in clear of the footer. WebKit scrolls to the focus by a way of its own:
on a busy machine it takes a control half behind the footer for one in view and leaves it there (`packages/table/tests-visual/focus-in-view.spec.ts`,
14 of 25 runs with six workers in the Playwright image). `scrollIntoView({ block: "nearest" })` on the same element honours the padding.

- [ ] A control that got the focus by key and lies behind the footer is scrolled to; a mouse press moves nothing under the pointer.
- [ ] The test runs in WebKit again.
