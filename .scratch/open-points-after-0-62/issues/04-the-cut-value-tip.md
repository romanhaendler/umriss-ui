# The tip of a cut value can be pointed at

Status: done
Spec: ../spec.md

Core's `Tooltip` stays while the pointer rests on it (WCAG 1.4.13). The table shows the whole text of a cut cell by a tip of its own,
which goes when the pointer leaves the cell.

- [x] The same behaviour, with no listener per cell: a table of thousands of rows gets no slower.
- [x] Escape hides it without closing what the table stands in.
