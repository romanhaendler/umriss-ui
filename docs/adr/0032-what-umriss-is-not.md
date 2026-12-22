# What umriss is not

Status: accepted, superseded in two points by ADR-0052 (the x axis reads categories; still no band scale) and by ADR-0059 (the set of kinds is open; horizontal bars are the first to come, built with ADR-0085); extended by ADR-0060; superseded in part by ADR-0075 (its "export" point)
Date:   2026-09

The library comparison of September 2026 (`docs/research/library-comparison-2026-09/`)
put umriss beside MUI, Mantine, AG Grid, ECharts, Bryntum and a dozen others,
and its verdict was plain: as a general component library umriss loses, as a
library for plant screens it has hardly any competition. Every row in those
tables where another library has a tick and umriss has a dash is a question a
reader will ask - "not yet, or never?" Until now the answers stood in scattered
"Out" lists, in the "Out of scope" sections of specs, or nowhere. A dash with no
answer reads as "not yet", and a library whose argument is honesty cannot leave
a reader to guess.

**umriss is a set of React components for data-dense applications -
dashboards, monitoring, planning, and the tools in which people read a lot of
data and act on it (ADR-0035, which replaced this ADR's earlier plant-only
sentence). What does not serve such an application is not built, however common
it is elsewhere.** The list below is the "never"; what
is only "not yet" stands in each package's record and waits for a caller who needs it.

## Everywhere

- **More languages than English and German, and right-to-left.** Two wordings
  ship (ADR-0019), and each register is a type, so a third language is a typed
  object any application can pass - umriss does not write it. RTL is not a
  wording but a mirrored layout of every component, the canvas axes included;
  for a library whose readers work in German and English that is a second
  library's worth of testing for no reader it has. *Instead:* pass your own
  wording object; for RTL, a general library.
- **Rich text, carousel, and the rest of a marketing site's parts.** An editor
  is a product of its own (Mantine wraps Tiptap for it), and a carousel hides
  all but one value at a time - the opposite of a data-dense screen, which
  shows everything at once. *Instead:* a dedicated editor; for a carousel, a list.
- *Added 2026-10-26:* **A mimic or P&ID layer.** Symbols for pumps, valves and
  tanks, the piping between them and a plant picture to place them on are the
  operator interface itself, and screens, navigation and faceplates are the
  application's (`docs/standards.md`). Every plant draws its own, to its own
  norms. *Instead:* the application's own SVG, coloured with the verdict tokens,
  with a `Stat` beside or over each value.

## The table

- **Pivot.** A pivot turns rows into columns chosen at runtime, and with it the
  column declaration (ADR-0017) stops being the source of the columns. It is an
  analysis tool, and the analysis is the application's - or a BI tool's.
  *Instead:* compute the pivoted rows and declare their columns; grouping with
  aggregates (ADR-0029) covers "the same measure per team and week".
- **Cell range selection and undo.** Both belong to a spreadsheet: a range is
  what one copies into Excel, and undo presumes the table owns the data. The
  table does not own the data - editing, when `table-grid-mode` brings it,
  reports what was typed and applies nothing, the rule ADR-0023 set for the
  schedule. An undo stack in the component would be a second truth beside the
  application's. A clipboard for ranges goes with the ranges; copying rows
  stays among the "later" items.
  *Instead:* undo in the application's state, where the data lives; select
  rows, not ranges.
- *Added 2026-10-26:* **Conditional formatting as rules.** A rule set would be
  a second way to present a cell beside `children` (ADR-0017), and a class hook
  is not offered either (ADR-0045). *Instead:* `children` in the column, which
  draws a bar, a colour scale, an icon or a verdict, as the Conditional
  formatting page shows; the colour is never the only sign.
- *Added 2026-10-26:* **A sticky-head offset.** The head sticks inside the
  table's own scroll area, which carries the horizontal scroll, the pinned
  blocks and the virtual window, so no offset under an app bar can hold it.
  *Instead:* the table's frame, the main area below the bar as a parent of
  definite height, or `maxHeight="calc(100dvh - 64px)"`, as the Width and
  pinning page shows.
- *Added 2026-10-26:* **A column drag on the header.** The header cell already
  takes the sort click, the resize grip, the pin blocks and, on touch, the pan.
  *Instead:* the drag in the ColumnMenu's list, and its move buttons.
- *Added 2026-10-26:* **Built-in median and standard deviation.** Each is four
  lines, and an aggregate the table did not write is read out without a name.
  *Instead:* an aggregate of one's own with its `aggregateLabel`, as the last
  example of the Aggregate page shows.

## The charts

- **Pie, donut, radar, candlestick.** The set of kinds is closed - there is no
  renderer interface for third parties - and none of the four answers a question
  a data-dense screen asks: a share is read better from sorted bars (`pareto()`), a
  profile from a line, and candles are for markets. *Instead:* `pareto()` with
  `Bar` and `Line` for a share, a `Line` per axis for a profile.
- **A log scale and a category scale.** Every scale is affine, and the drawing
  loop and the working-time axis rely on it (ADR-0001); categories are numeric
  positions with a naming `tickFormat` (ADR-0002). *Instead:* for values over
  decades, a second y axis with its own extent, or the logarithm computed in
  the accessor and named in the `tickFormat`; for categories, their index on x.
- **WebGL.** Downsampling keeps a week of seconds under 25 ms on Canvas 2D
  (`packages/charts/docs/capabilities.md`); a second renderer would double
  every kind for figures no data-dense screen needs. *Instead:* a WebGL specialist
  for tens of millions of points.
- **Smoothing, animation, export, horizontal bars.** A smoothed curve invents
  values nobody ever measured, an animated one is harder to read, a canvas
  already exports itself (`toDataURL`), and bars grow along the y axis. Each is
  argued in the capability record's "Out". *Instead:* `Line step` for what was
  held, `canvas.toDataURL()` for a picture, a `Matrix` or bars on x for a
  ranking.

## The calculation

- *Added 2026-10-26:* **Uncertainty propagation.** Carrying an error through a
  calculation needs a model of errors - whether two inputs are correlated, how
  each is distributed - and operators the calculation does not have, such as a
  root or a power. A calculation is written as it stands on paper (ADR-0027),
  and it does no unit algebra either. *Instead:* an error the application
  computed, shown as a `Given` of its own or in a line's `aside`.

## The schedule

- **Dependency types and a critical path.** Finish-to-start, start-to-start and
  the rest, with lags, slack and auto-scheduling, are a project-management
  engine: they decide where a task goes. The schedule draws where the
  application put a task and reports what a planner wants to change (ADR-0023);
  it computes dependencies and findings, never a plan. A Gantt engine is the
  commercial tier of Bryntum, DHTMLX and SVAR for a reason - it is a product of
  its own. *Instead:* the application's planning system decides, and the
  schedule shows the result and the findings.

## Consequences

- A request for any of these is answered with this ADR, not with a discussion.
  It is not a wall: a caller who brings a question of a data-dense application
  one of them answers reopens it, and the ADR is superseded, not edited.
- umriss will look narrower than a general library in every comparison table.
  That is the price, and it is paid on purpose: every item here would cost a
  test suite, a design pass and a maintenance share that the components for
  data-dense applications would otherwise get.
- The capability record's "Out" (`packages/charts/docs/capabilities.md`) and the
  "Out of scope" sections of the specs keep their detail and point here; this
  file carries the reasons, they carry the case.

## Amendment, 2026-10-25: the pivot's *Instead*

"Declare their columns" means one computed `Column` per key, mapped from the
data with `key` by that value, and the totals from `aggregate="sum"`: the
footer gives each column's total, a row-total field column gives the grand
total, a grouping gives subtotals. The Aggregate page shows it as "A matrix
with row and column totals". The decision is unchanged: no pivot engine, no
pivot mode, no column descriptors as data.
