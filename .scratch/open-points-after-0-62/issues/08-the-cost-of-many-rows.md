# What is still slow with very much data

Status: ready-for-human
Spec: ../spec.md

Measured in Chromium, production build, before 0.62.0; none has a single cause with a contained fix:

- a row added to 5,000 in a table without `maxHeight`: 250 ms, every row renders. Memoised rows were decided against; the page or a `maxHeight` is the way today.
- ten series of 100,000 points, one reading appended to each: about 97 ms, of which 65 are the browser filling the canvas.
- opening a `CommandPalette` with 10,000 entries: about 185 ms, all rows are in the document; `content-visibility` made it slower.
- mounting 60 charts at once: 544 forced layouts, about 29 ms, mostly labels measured one chart after the other.
- an arrow key in an unpaged grid of 500 rows and 7 columns: about 60 ms.

- [ ] Decide which of these matters to an application; only that one gets a ticket of its own.
