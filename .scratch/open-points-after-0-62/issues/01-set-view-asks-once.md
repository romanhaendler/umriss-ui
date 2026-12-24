# A view on a later page asks the server once

Status: ready-for-agent
Spec: ../spec.md

In server mode `setView({ page: 8 })` before the count of rows is known asks for the nearest page in reach, and for page 8 once the count
has arrived: two requests, the first for nothing.

- [ ] One `onRequest` with page 8; a page past the end still falls back to the last one after the answer.
- [ ] A test in `serverMode.test.tsx`.
