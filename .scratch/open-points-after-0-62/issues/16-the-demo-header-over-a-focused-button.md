# The demo's header stands over a focused button in Safari and Firefox

Status: ready-for-agent
Spec: ../spec.md

The demo shell keeps what the focus scrolls to below its sticky header with `scroll-padding-top` on the root. Chromium heeds it on a
focus; WebKit does not, and Firefox misses a few with text at 200 %. Going backwards through a page at 320 px, a button can take the
focus behind the header there. The table's `useTabClearOfEdges` solves the same for its own head and footer.

- [ ] The check `at 320 px the header covers no button that takes the focus` (`packages/demo/checks/shell.ts`) runs in all three engines.
- [ ] A press and a focus placed with `preventScroll` move nothing.
