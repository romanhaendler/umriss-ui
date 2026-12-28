# Changes to `@umriss-ui/schedule`

This document describes what changes for **callers** of the package: exports,
props, behaviour.

**The numbers.** The middle digit rises when something is added; the last one
when something is repaired. The seven packages are released in step, and a rename
keeps its old name for one further minor, with a warning, before the minor after
it removes the name ([the upgrade promise, ADR-0066](../../docs/adr/0066-one-number-peers-over-the-minor-a-rename-lives-one-minor.md)).
Whatever changes existing behaviour stands under a heading "Changed" of its own,
no matter which digit rose, with a `Migration:` line.

From 0.34.0 the packages share one number - five, six from 0.40.0, when the dashboard joined, and seven from 0.47.0, when alarms joined: they are released together, and a package without a change of its own still gets a heading for it.

**Release candidates.** The package started as a release candidate under the
tag `next`. With `0.1.0` it is released: the tag is gone, and the interface
moves from here under the rule above.

---

## 0.65.1 – Released in step with charts (Dec. 2026)

No change of its own; the number moves with charts, whose clicks right after new rows are no longer lost.

## 0.65.0 – Every lane on paper (Dec. 2026)

### Changed

- **A printed schedule has every lane,** over as many sheets as it takes, the time axis on each and no lane parted by a sheet's end. Only the lanes in view were printed before.
  - Migration: Nothing; a long plan takes more sheets.
- **A tap on a bar shows its tooltip;** a tap elsewhere or a scroll takes it away.
  - Migration: Nothing.
- **The whole head of a group folds it,** not the chevron alone.
  - Migration: Inside a group's label, use a button for an element with a click of its own; any other click there folds the group too.
- **Loading before the first work stands a placeholder bar in each lane** instead of dimming an empty plan, and "No data" is a small, quiet line.
  - Migration: Nothing.

## 0.64.0 – Tooltip, gestures and paper hold (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Added

- **`empty`** says what a plan without anything to draw shows; the wording's "No data" otherwise.
- **A dependency with end marks has an arrowhead at its successor.**

### Changed

- **A press takes the bar under it:** grabbing the end of a bar no longer stretches the neighbour that touches it, the middle third of a short bar moves it, and a finger held anywhere on a bar grabs it.
  - Migration: Nothing.
- **The held bar stands faded while its ghost is out,** and the tooltip names every milestone under the pointer (`ScheduleTooltipTarget.also`).
  - Migration: A tooltip of your own may list `target.also` beside `target.milestone`.
- **Escape clears the selection first and leaves the plan at the second press;** Enter on the selected subtask clears it.
  - Migration: `onSelectedTaskChange` is now also called with `(null, null)` from the keys.
- **"muted" reads "for information only",** and the key help names the successor, the predecessor and the whole plan.
  - Migration: Tests that look for the old words need the new ones.
- **Blocked time is hatched more strongly,** as one area per lane and at least 3 px wide.
  - Migration: Nothing; screenshots of plans change.

### Fixed

- **A line wider than the tooltip wraps inside it** instead of running out over its edge, in the built-in content and in that of a `tooltip` function; a long word breaks.
- **A printed plan is no longer blank:** it shows the bars at the times the axis names, in light colours, with every row of an open data table and without its key.
- **A bar's label stands whole above its progress rail or not at all,** and two bars that touch are parted by an edge.
- **A drag follows live data:** a drop keeps a length or a lane the data gave the bar meanwhile, and a drag whose bar was removed ends and says so. Near the edge the plot pans by elapsed time, a touch or a right click no longer ends the drag, and two fingers pan and pinch with the times under them.
- **Dragging over the autumn clock change** no longer makes the ghost jump, and the label of a dragged bar carries the date where the view shows more than one day.
- **`snap="ticks"` and the keys use the raster of the lines drawn.** A move that is applied late is read out; Space and Enter say whether a subtask is selected.
- **Zooming never turns around** outside `zoomLimits`.
- **The time bands** read as one row each: no shorter dates, dropped or overlapping times at the edge or in the doubled hour.
- **No now line stands before or after a working calendar,** and a blocked time the calendar removes is not drawn.
- **Names, labels and marks hold** in narrow, crowded and large-type plans and under forced colours.
- **Two items with one id** set off no React key warning, and dragging one no longer moves the other.
- **Where the caller keeps the selection,** a second Escape goes on to the dialog around the plan, and a held Enter or Space no longer switches it on and off.

## 0.63.0 – The tooltip leaves its bar in sight (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Changed

- **The tooltip no longer covers what it names:** it stands below the bar, above it where there is no room below, or beside it. It lies in the browser's top layer, placed in the window's coordinates.
  - Migration: Nothing, unless a style of your own positions `[data-schedule-tooltip]` inside the plot; it no longer applies.
- **A press or a context menu closes the tooltip** until the pointer or the keys next move to a target, so that it does not cover the menu or the popover your application opens.
  - Migration: Nothing, unless a test reads the tooltip after a click on the same bar.
- **A lane's or group's name that the header column cuts shows its whole text** by pointer, by key and by a held finger. The cut names of a schedule are one tab stop, walked by ArrowUp, ArrowDown, Home and End. The browser's own `title` is gone from the names.
  - Migration: Nothing, unless a test counts the tab stops or reads a name's `title`.

### Fixed

- **A low plot no longer cuts the tooltip;** one higher than the window keeps its first lines.
- **Under a CSS `zoom` or a scaling `transform` the pointer meets the bar it is on.** Hover, click, drag, the tooltip, `positionAt` and `clientPointOf` read the plot at the size it is shown.

## 0.62.0 – Work ends at closing time, and parts stand in their order (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Changed

- **An end that lies on a seam of the working calendar is the closing time.** A stretch of the end, by drag or by Alt+Shift+arrow, and a lead-out reported the next opening, so that no gesture could end work at closing time. A start still takes the opening.
  - Migration: A handler of `onIntent` that expected the next opening as `to` gets the closing time before it, and a `leadOut` shorter by the removed time.
- **Alt+←/→, Alt+Shift+←/→ and Alt+I/O step by the raster on the clock,** and across removed time to the next raster line. With a raster of a day under a working calendar one key jumped several days.
  - Migration: Nothing in code; a test that presses these keys under a calendar expects the next raster line.
- **Alt+↑/↓ passes over a lane that refuses** and proposes the next one that takes the work; where none does, the live region says why.
  - Migration: A `canMoveTo` or `onIntent` that relied on only the adjacent lane being asked is asked about the lanes behind it too.
- **The parts' changes are taken once per commit.** Lanes, groups and layers that render together are laid out once, after their effects; lane labels written as elements no longer rebuild the plan once per lane at every render.
  - Migration: A parent's `useLayoutEffect` that read the schedule right after changing its data sees the previous plan; read it in a `useEffect`.

### Fixed

- **A lane, lane group or layer added in the middle, or a keyed list sorted anew, stands in the order of the JSX;** a group gaining a lane appeared twice. Beside lanes that a `React.memo` wrapper kept from rendering, a new one goes to the end. Under Strict Mode it stood last until the next render.
- **The cursor of a lane that refuses work dragged in from outside** goes with the drag, and a subtask taken away while it is dragged reports no intent.
- **Alt+Shift+← and a drag that shortens a bar** no longer lengthen one that is shorter than the raster step.
- **The label at a seam of the calendar says when work starts again,** 06:00, not the close before it.
- **A view set on time the calendar removes** is widened to the narrowest zoom span, so that it can be zoomed and panned out of; one panned past the calendar's end no longer reports a span without length.
- **"In blocked time" is spoken for every refused key,** not only the first of a row.
- **The context-menu key and Shift+F10 report the subtask the keys stand on.**
- **After a drop the tooltip follows the pointer,** not the place the bar was picked up; after a cancelled drag it is gone until the pointer moves.
- **The plot is drawn sharp again** after a move to a screen of another pixel density.
- **Ctrl with the wheel** no longer zooms several times faster where the browser counts in lines, and the wheel scrolls the open data table, not the hidden lanes behind it.
- **A pinch no longer jumps when one of three fingers lifts,** and a plot unmounted under a finger no longer keeps the press.
- **Faster with large plans:** panning with lanes labelled by elements, a drag, the open data table, violated and curved dependencies, and the colours after a change of data.
- **The README describes the `calendar` prop.**

## 0.61.0 – Blocked time is reached, dependencies join two tasks, and the table says the whole plan (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Added

- **A dependency may join subtasks of two tasks.** It worked, but the documents forbade it and the texts named only one. The tooltip and the live region name both tasks, the line is highlighted when either is selected, and a tooltip's target has `successorTask`. A dependency belongs to its predecessor's task: a click on it selects that one. `ripple` returns moves of other tasks through it.
- **The keys reach blocked time,** in time order among the work of its lane, and the tooltip, the live region and the data table name it with its ends. The summary counts it. It stays read-only. One without an end, `to: Infinity`, reads "open end".
- **`DataTable` says what the plot only draws:** the lane groups, what a subtask follows and with which lag, its appearance and progress, the present moment, and the free lanes. The rows of the selected task are marked, with `aria-current`.
- **The year stands in the corner above the lanes** where the dates of the band leave it out.
- **The summary says the present moment** where the now line is asked for, and the live region a subtask's appearance and progress.

### Changed

- **Free blocked time is a target of its own.** A `ScheduleHit` and a `ScheduleTooltipTarget` can be `{ kind: "blocked", blocked }`; `onInteraction` reported the bare `"lane"` there, and the tooltip had nothing to say.
  - Migration: A `tooltip` function or a handler that tells the kinds apart handles `"blocked"` as well; return `null` for no tooltip.
- **The data table says more, and its shape follows the plan:** a "Group", "Follows" or "State" column where a row in view needs one, a row "Nothing in view" for a lane that is free, and rows for blocked time.
  - Migration: Nothing in code; a test that counts the table's columns or rows counts the new ones.

### Fixed

- **A bar's label lies on nothing.** It takes the first part of its bar that is wide enough to read and free of milestones and of bars drawn over it; two overlapping bars wrote their labels into each other.
- **The selected subtask can be stretched where a milestone stands on its edge.** The milestone took the press.

## 0.60.0 – Milestones in the data table, and texts that say the year (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Added

- **`DataTable` lists the milestones in view among the subtasks,** in lane order and by time: the lane, the milestone's name and its instant under "From". The caption says so. While the table is open it lies over the plot, so they were nowhere before.

### Fixed

- **Texts say which year where the plan or the view spans more than one:** the live region, the data table and its caption, the summary and the visible range. The live region and the ghost name both dates of work that ends on another day. A milestone's tooltip always has the year, as a subtask's has.
- **A length of two weeks or more reads in whole days,** "730 days" instead of "17520 hrs".
- **A bar's label begins after a milestone that stands on the bar's start.** The diamond covered its first letter.
- **A day has a grid line only where it can be told from the next.** Below 12 px a day only the dates the bands name have one, and a working calendar's dotted seams follow the same rule; between a fortnight per date and a readable day the plot looked like a barcode.
- **Both bands name the same dates at every zoom, and the same ones however far the plot is panned,** under a working calendar too, and two times no longer run into each other across a night taken out. At a large root font size no time is cut at the band's edge.
- **The open data table is `aria-busy` while the plan loads.**
- **A subtask or milestone whose time or lead is not a number is left out** and warned of in development; reached by a key or a drag it threw and took the page down.

## 0.59.0 – The axis goes on to months and years (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Added

- **Zoomed out past a fortnight per date, both bands name months, then quarters, years and every second, fourth ... year,** as the width allows, on the first of the month at the zone's midnight; day lines, hours and calendar seams are then not drawn. `zoomLimits` still ends at 28 days by default: widen it to let a reader zoom out that far.

## 0.58.3 – Released in step with core and the table (Dec. 2026)

No change of its own; the number moves with core, whose popovers leave the page where it is when they open again and whose lists show their options whole.

## 0.58.2 – Released in step with the table (Dec. 2026)

No change of its own; the number moves with the table, whose paged scroll area no longer keeps a scrollbar over blank surface.

## 0.58.1 – `API.md` gives functions their signatures (Nov. 2026)

### Added

- **`API.md` prints every function's signature and the members of every record type with their types** (a closing section "Types in full"), so that a caller reads what a function takes and what a record's fields are without opening the source.

## 0.58.0 – The candidate for 1.0: `predecessor` and `successor`, `barLabel`, a lead by keyboard (Nov. 2026)

This is the last minor before `1.0.0`, and the surface is frozen with it. Every old name below works for this minor, warns once in development, and is removed in `1.0.0`; nothing else will differ between the two.

### Added

- **Alt+I and Alt+O lengthen the active subtask's lead-in and lead-out by one raster step**, with Shift they shorten it; a refusal by blocked time is read out.
- **`aria-labelledby` alone names a schedule.**
- **After Alt+I or Alt+O the live region reads the lead-in or lead-out and its new length.**

### Changed

- **A dependency names its `predecessor` and `successor` (were `from` and `to`).**
  - Migration: Rename `from` to `predecessor` and `to` to `successor` on every dependency; the old names are read for this minor with a warning and removed in 1.0.0.
- **`Schedule`'s `label` is `barLabel`, and `ends` on `Schedule` and on a dependency is `endMarks`.**
  - Migration: Rename them; the old names work for this minor with a warning and are removed in 1.0.0.
- **The resolved appearance is `{ provisional, fixed, muted, open }`.**
  - Migration: Read `provisional` for `dashed` and `fixed` for `hatched`; the old two work for this minor and are removed in 1.0.0.

### Fixed

- **Moving, stretching and changing lane by keyboard read out a refusal by blocked time**; a lane change by keyboard into blocked time is refused, as a drag refuses it.

## 0.57.0 – `API.md` lists the props of the schedule's parts; `SubtaskPart` (Nov. 2026)

### Added

- **`API.md` lists the whole surface:** the props of `Schedule`, `Lane` and the other parts under `useSchedule`, and the values of `SubtaskAppearance`, `DependencyRoute`, `DependencyAttachment`, `DependencyEnds` and the kinds of `ScheduleHit`. What is marked `@experimental` will stand under a heading of its own, and a deprecated member last in its table.
- **`SubtaskPart`,** the type of the part a hit on a subtask reports.

### Changed

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### Fixed

- **The browser floors are the ones the source needs: Chrome 125, Firefox 121, Safari 17.5.** The documents named Chrome 123 and Firefox 120, though `round()` and `:has()` were in use; nothing changes in a browser. A test now derives the three numbers from the source. A build that pins `cssTarget` or `browserslist` to `chrome123` or `firefox120` raises them to `chrome125` and `firefox121`.
- **The doc sentences of `children`, `tooltip` and `calendar`** name every part, the milestone, and where `CalendarInput` comes from.

## 0.56.0 – Released in step with the table (Nov. 2026)

No change of its own; the number moves with the table, whose columns now take `align` and stand at the start, centred or at the end.

## 0.55.1 – Released in step with the table (Nov. 2026)

No change of its own; the number moves with the table, whose heads now stand whole and line up with their columns in every sort state.

## 0.55.0 – Released in step with core (Nov. 2026)

No change of its own; the number moves with core, which adds `ColorPicker` and makes its dark theme lighter.

## 0.54.0 – A schedule that survives an unreadable time and a clock change (Nov. 2026)

### Changed

- **The tooltip's duration comes from core's `formatDuration`.**
  - Migration: nothing to change; the result is unchanged.

### Fixed

- **One subtask with an unreadable time** (NaN or a string) no longer leaves the schedule empty; the first window fits the valid subtasks.
- **Arrow keys stay smooth** with thousands of subtasks in one row.
- **A bar dragged or moved on a clock-change day** snaps onto the real local raster line (handover or midnight) instead of landing an hour off.

## 0.53.0 – Released in step with core (Nov. 2026)

No change of its own; the number moves with core, which removes a field's deprecated `onChange(value)` (ADR-0081).

## 0.52.0 – Lane headers that leave room, a lane intent from the keyboard, a schedule that prints (Oct. 2026)

### Added

- **Print styles**: a schedule prints without lane chevrons, resize grips, tooltip and focus ring.
- **Alt+ArrowUp/ArrowDown** proposes a lane intent to the lane above or below, announced and listed in the key help (English and German). `API.md` ships in the package.

### Changed

- **The lane headers take at most 28 % of the width**, never under 120 px (was 40 %); on a phone the gutter is at most 28 %, never under 88 px.
  - Migration: a test or screenshot that measured the lane column adjusts.

### Fixed

- A domain of Dates or strings, or layer data that is not an array, warns in DEV and renders without crashing the tree.
- The tooltip gives the date (year included) and the duration; a dependency without lag is no longer read as "0 min".
- Without a domain, and for fit, work wider than the widest zoom span shows its earliest part, not the empty middle.
- A drop reports the subtask's current id where ids were reminted during the drag; a cut lane name shows in full as a title; a pinch over the plot zooms the page.

## 0.51.0 – A page is what its frame holds: a table fills its pane, the pager says the range (Oct. 2026)

No change of its own; the number moves with the other packages (ADR-0066).

## 0.50.0 – Straightened: dialogs focus without React's internals, tables work per change, the edges 0.49.0 left (Oct. 2026)

### Fixed

- **No false "dependency is left out" warning** for a plan with a `Dependencies` layer between two `Subtasks` layers: the dependency and lane checks run once every layer has registered; a dependency naming a subtask no layer has still warns once.

## 0.49.0 – The second shakedown: lists that shrink, a flood that scrolls, five things the table lacked (Oct. 2026)

### Added

- **The week bands follow the formats' `weekStart`**: a Sunday-first locale sees its weeks open on Sunday; the default formats keep Monday.
- In development, a subtask whose `from`/`to` are strings, Dates or seconds warns once, naming the expected milliseconds.

### Fixed

- **`Dependencies` placed before `Subtasks`** (the README's own order) no longer warns that a drawn dependency is left out.
- **The plot is named "<label>, plot"**, so a screen reader no longer hears the figure's name twice.
- **README links resolve on npm**: links to files the package does not ship point to the repository on GitHub.

## 0.48.0 – Released in step with core (Oct. 2026)

No change of its own; the number moves with core's touch scale, now an opt-in (ADR-0079): a `md` control of core stays 32 px under a finger unless the application imports `@umriss-ui/core/touch-scale.css`.

## 0.47.1 – Released in step with the table (Oct. 2026)

No change of its own; the number moves with the table's repaired exports.

## 0.47.0 – Released in step with alarms (Oct. 2026)

No change of its own; the number moves with the new package `@umriss-ui/alarms`.

### Changed

- **The peer ranges move to `^0.47.0`.**
  - Migration: install the 0.47 version of `@umriss-ui/core` and `@umriss-ui/charts` beside it.

## 0.46.0 – Zoom keys, and the plan as a table (Oct. 2026)

### Added

- **On the focused plot `+` and `=` zoom in, `-` and `_` zoom out and `0` fits the work**, about the active subtask, each reported once through `onViewChange`; the live region says the new span.
- **`useSchedule` hands back `DataTable`:** placed inside a `Schedule` it adds a "Show data" key that opens a table of the subtasks in view - lane, task, subtask, from and to with their dates, duration, findings - while the plot and the lane headers are hidden.
- **The demo shows what the application writes itself:** zoom and fit buttons, undo of the applied intents, a critical path and a highlighted lane.

### Changed

- **A `Schedule`'s children render inside its root element** instead of after it; the parts that declare render nothing, so nothing visible moves.
  - Migration: nothing changes unless a child of `Schedule` renders an element of its own, which now lands in the grid inside the root.
- **The peer ranges on core and charts move to `^0.46.0`.**
  - Migration: install the 0.46 versions of `@umriss-ui/core` and `@umriss-ui/charts` beside it.

## 0.45.0 – A plan in the plant's time (Oct. 2026)

### Added

- **The schedule follows the time zone named in core's formats** (ADR-0076): the day and fine bands, the snap raster of a drag or a key move, and today are the zone's, and the zone's name stands once above the lane headers and in the plot's description where the reader's own zone is another. `snapTime` takes the zone as an optional last argument.

### Changed

- **On the day the clocks go back, the time axis follows the clock change** in the reader's zone as in a named one: a two-hour step stays on even hours, and a time inside the doubled hour carries its offset (`02:30 GMT+1`) in the band, the tooltip, the ghost and the summary. Today covers the whole 25-hour day.
  - Migration: none needed; only a plan across a clock change looks different.
- **The peer ranges on core and charts move to `^0.45.0`.**
  - Migration: install the 0.45 versions of `@umriss-ui/core` and `@umriss-ui/charts` beside it.

## 0.44.0 – Malformed data says so, and the handle goes (Oct. 2026)

### Added

- **Malformed data warns once per cause in development:** a span that does not end after it starts, an item on an undeclared lane, an unknown task or dependency end, an id that stands twice. The checks run only in development.

### Changed

- **`ScheduleHandle` and the handle ref are removed;** 0.43.0 deprecated them. A `Schedule` ref is typed `HTMLDivElement`, and `positionAt`, `clientPointOf` and `visibleDomain` are on `useSchedule`'s return.
  - Migration: replace `ref.current.positionAt(x, y)` with `positionAt(x, y)` from `const { positionAt } = useSchedule()`, and the same for `clientPointOf` and `visibleDomain`; type a ref as `HTMLDivElement`.
- **`ariaLabel` on `Schedule` is removed;** 0.43.0 renamed it `aria-label`.
  - Migration: write `aria-label` (TypeScript flags every use of `ariaLabel`).
- **The peer ranges on core and charts move to `^0.44.0`.**
  - Migration: install the 0.44 versions of `@umriss-ui/core` and `@umriss-ui/charts` beside it.

## 0.43.0 – A schedule that fills its frame, and takes a finger (Oct. 2026)

### Added

- **`loading`**, as the chart has it: a plan stays, dims after `--u-delay-stale` and starts no drag, tooltip, context menu or key intent until the answer is in; a drag begun before it finishes. With no lanes, placeholder lines stand in the lane column. The plot is `aria-busy`, also in a server's markup.
- **Touch editing:** a long press on a bar grabs it, and the finger then moves it in time and across lanes as a mouse does, with `canMoveTo`, blocked time and auto-pan; stretching and lead-in/out stay with the mouse, pen and keyboard. A second finger cancels the grab, and the page does not scroll under a grabbed bar (ADR-0070).
- **`scrollToLane(lane)`, `scrollToSubtask(id)` and `focusSubtask(id)` on `useSchedule`'s return** show a lane or a subtask picked from a list of your own. `scrollToSubtask` brings the subtask's lane and time into view - the span moves to it and keeps its width - and leaves the focus; `focusSubtask` also makes it the Active subtask and focuses the plot. All three return `false` and change nothing for an unknown lane or subtask, a lane inside a folded group (none is unfolded) and a schedule that is not mounted.
- **`positionAt`, `clientPointOf` and `visibleDomain` on `useSchedule`'s return**, the functions the handle ref carried; the first two return `null` before mount.

### Changed

- **Without `height` a schedule fills its frame and never goes below 400 px** (ADR-0050, amended). Alone in a block it is 400 px as before, whatever its lanes; in a frame taller than that it now takes that height.
  - Migration: a schedule that relied on the 400 px default in a taller frame sets `height={400}` or `style={{ height: 400 }}`.
- **The schedule's `ref` is its root `<div>`** (ADR-0068): `className`, `style`, `id` and `data-*` reach it, `aria-label` and `aria-labelledby` name it, and a caller's `aria-describedby` follows the plot's own summary.
  - Migration: nothing to change for an element ref.
- **`ScheduleHandle` is deprecated; 0.44.0 removes it.** A handle ref keeps working for this minor and warns once in development on its first call.
  - Migration: replace `ref.current.positionAt(x, y)` with `positionAt(x, y)` from `const { positionAt } = useSchedule()`, and the same for `clientPointOf` and `visibleDomain`.
- **`ariaLabel` on `Schedule` is renamed `aria-label`.** `ariaLabel` stays as a deprecated alias and warns once in development; 0.44.0 removes it.
  - Migration: write `aria-label`.
- **A vertical swipe over the plot scrolls the page while every lane fits.** While the lanes overflow, the plot keeps the swipe and scrolls its lanes; the lane names scroll the page.
  - Migration: nothing to change; on a touch device a short plan no longer traps the page's scroll.
- **The peer ranges on core and charts move to `^0.43.0`.**
  - Migration: install the 0.43 versions of `@umriss-ui/core` and `@umriss-ui/charts` beside it.

## 0.42.0 – A schedule under test, and quiet on a server (Oct. 2026)

### Added

- **Loadable in Vitest and Jest** with core's and charts' lines one after the other: the `.` entry carries a `default` condition, the README's "Testing" section says how the two setup files combine, and the release check runs a test of a lane with a bar under both runners.
- **TypeScript 5.4 or newer**, stated in the Install section (the declarations use `NoInfer`); the release check compiles a strict consumer under 5.4 as well as the current TypeScript.

### Changed

- **The peer range on core and charts covers the minor: `^0.42.0`.** It named the exact patch before (`^0.41.1`), so npm refused an install beside an earlier patch of core with `ERESOLVE`; the six packages move under one number and a minor moves the range (ADR-0066).
  - Migration: nothing to change; any 0.42 patch of `@umriss-ui/core` and `@umriss-ui/charts` satisfies the peers.
- **On a server the schedule's description holds no summary.** A server knows no lanes, so it described "0 lanes, 0 subtasks" for a plan that had both; the summary arrives with the lanes after mount, and the key help stays.
  - Migration: nothing to change; a server-rendered test that read the summary's counts finds the key help only.
- **A date or time rendered on a server is empty until the page has hydrated** (core 0.42.0, ADR-0067). Only the browser knows the reader's zone, so a server in another zone wrote a different text and React raised hydration error #418; the schedule now shows its dates and times right after hydration.
  - Migration: nothing to change in an application that renders in the browser; a test that renders to a string and expects a date finds an empty text - render it in the DOM instead.

## 0.41.1 – The documentation runs where the code is (Oct. 2026)

### Changed

- **The documentation is no longer hosted.** The site on GitHub Pages is gone, and the package's `homepage` now names its README on GitHub. The running documentation of this version opens from a checkout of the tag `schedule-v0.41.1` with `pnpm install` and `pnpm start`, at `http://localhost:4170/umriss-ui/` - the repository README says how, under "See it running".
  - Migration: nothing to change; a bookmark or link to the old hosted site no longer resolves - open the documentation from a checkout of the tag, as described above.
- **`docs/llms-full.md` in the package stands on its own:** a link to another page points at that page's heading in the same file, a link to a place on the site that the file does not hold keeps only its text, and ADR-0032 is linked at this version's tag.
  - Migration: nothing to change; look at any tool that read `docs/llms-full.md` and followed its links to the site, which now find the heading in the same file.

## 0.41.0 – Strict consumers compile (Oct. 2026)

### Fixed

- **The declarations compile for strict consumers** with `exactOptionalPropertyTypes` and `skipLibCheck: false`, through core's `RefProp`.

## 0.40.4 – A larger font keeps its lanes (Oct. 2026)

### Fixed

- **Lanes, group heads and the time axis grow with the reader's font size.** `laneHeight` (and its default 44) is now the height at the default 16 px root; above it the schedule multiplies it by the root font size over 16, rounded to whole pixels. At a browser font size of 200 %, lane names and their badges were cut and the axis labels ran into each other. At the default size nothing changes.

## 0.40.3 – No change of its own (Oct. 2026)

Released with the other five packages under their one number. No change of its
own.

## 0.40.2 – No change of its own (Oct. 2026)

Released with the other five packages under their one number. No change of its
own.

## 0.40.1 – No change of its own (Oct. 2026)

Released with the other five packages under their one number. No change of its
own.

## 0.40.0 – No change of its own (Oct. 2026)

Released with the other five packages under their one number. No change of its
own.

## 0.39.0 – No change of its own (Oct. 2026)

Released with the other four packages under their one number. No change of its
own.

## 0.38.0 – No change of its own (Oct. 2026)

Released with the other four packages under their one number. No change of its
own.

## 0.37.0 – No change of its own (Oct. 2026)

Needs `@umriss-ui/core` and `@umriss-ui/charts` 0.37; the peer ranges are
`^0.37.0`. No change of its own.

## 0.36.0 – No change of its own (Oct. 2026)

Needs `@umriss-ui/core` and `@umriss-ui/charts` 0.36; the peer ranges are
`^0.36.0`. No change of its own.

## 0.35.0 – React 19 is the floor, and a hover that leaves the plan alone (Oct. 2026)

Needs `@umriss-ui/core` and `@umriss-ui/charts` 0.35; the peer ranges are
`^0.35.0`.

### Changed

- **React 19 is required.** The peers `react` and `react-dom` are `>=19`; `0.34.0` is the last version that serves React 18.

- **`ref` is a prop of the schedule.** `ScheduleProps` declares it as `Ref<ScheduleHandle>`, and the component is no `forwardRef` object any more. The handle arrives as it did.

- **The package ships ES2022 syntax.** An application that serves older browsers transpiles it itself.

### Otherwise

- **A hover redraws what the hover shows.** A pointer moving along a bar published the whole plan again and drew both canvases on every event; it now publishes the tooltip and the cursor and draws the overlay alone. At 5,000 subtasks the frame of a hover ends after 17 ms where it took 24 ms - the figure of a plan of 200.

- **A pan or a zoom lays the plan out once per frame**, however many events the frame holds, and a dependency wholly outside the view is not stroked.

---

## 0.34.0 – A view is set, not handed back (Oct. 2026)

From this version all five packages carry one number and are released
together. Needs `@umriss-ui/core` and `@umriss-ui/charts` 0.34; the peer ranges
are `^0.34.0`.

### Changed

- **`initialView` is read once, and `setView` is new.** A different `initialView` on a later render is now ignored, as React ignores a changed `defaultValue`; it used to be applied whenever its content differed from the last one handed in. To go to a view later, call the new `setView(view)` that `useSchedule` returns: it applies a whole view, and what the view leaves out goes back to its default. `setView` is not reported through `onViewChange`, which reports what the planner did, so two schedules kept in step by `onViewChange: (v) => other.setView(v)` in both directions do not answer each other. A caller that kept the reported view in state and handed it back as `initialView` writes `setView` instead: restoring a kept view is `setView(kept)`, and the state that mirrors the schedule's view becomes `view` from the hook.

---

## 0.7.1 – Core 0.33.0, charts 0.16.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.33 and `@umriss-ui/charts` 0.16; the peer ranges move to `^0.33.0` and `^0.16.0`.

### Added

- **The unit tests run against React 18.3.1 and 19 in CI**, and a schedule is rendered to a string with no `window` in a test (`tests-unit/ssr.test.tsx`): its labelled frame and empty canvases.

### Changed

- **Every entry begins with `"use client";`.** The built file `dist/schedule.js` starts with the directive, then the stylesheet import, so a bundler that splits server from client code takes each as client code. The directive is written to the built entries only; the sources are unchanged.

- **Every export is a client component.** A hook called in a Server Component now fails with React's message about a client reference, not one about `useState`.

---

## 0.7.0 – The summary counts the milestones (Oct. 2026)

Needs `@umriss-ui/core` 0.32; the peer range moves to `^0.32.0`.

### Added

- **Milestones in the summary**: the plot's description names how many milestones the plan shows ("2 milestones."), and nothing where there are none. Needs `@umriss-ui/core` with the new `scheduleSummary` argument.

---

## 0.6.0 – Milestones (Oct. 2026)

Needs `@umriss-ui/core` 0.31 and `@umriss-ui/charts` 0.15; the peer ranges move to `^0.31.0` and `^0.15.0`.

### Added

- **`<Milestones data />`.** A point in time on a lane, drawn as a diamond
  above the work: plain data `{ id, lane, at, label? }`, declared inside the
  `Schedule` like `BlockedTimes` and handed out by `useSchedule`. It is
  read-only - not dragged, no intent, no finding. The tooltip names it by
  label (or id) and time, and the keys walk to it in time order among the work
  of its lane. New types `Milestone` and `MilestonesProps`; the words come
  from core's new `scheduleMilestone` wording ("Milestone: Release"), so it
  needs a core with it.

### Changed

- **`ScheduleTooltipTarget` and `ScheduleHit` have a third kind,
  `"milestone"`.** A `tooltip` function of your own that reads `target.task`
  or `target.violated` without checking `target.kind` first no longer
  type-checks; add a case for the milestone (`target.milestone`) or return
  `null` for it.

---

## 0.5.7 – Charts 0.14.0 (Oct. 2026)

Needs `@umriss-ui/charts` 0.14; the peer range moves to `^0.14.0`. Nothing else changes for a caller.

---

## 0.5.6 – Core 0.30.0, charts 0.13.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.30 and `@umriss-ui/charts` 0.13; the peer ranges move to `^0.30.0` and `^0.13.0`. Nothing else changes for a caller.

---

## 0.5.5 – Core 0.29.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.29; the peer range moves to `^0.29.0`. Nothing else changes for a caller.

---

## 0.5.4 – Core 0.28.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.28; the peer range moves to `^0.28.0`. Nothing else changes for a caller.

---

## 0.5.3 – Core 0.27.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.27; the peer range moves to `^0.27.0`. Nothing else changes for a caller.

---

## 0.5.2 – Core 0.26.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.26; the peer range moves to `^0.26.0`. Nothing else changes for a caller.

---

## 0.5.1 – Charts 0.12.0 (Oct. 2026)

Needs `@umriss-ui/charts` 0.12; the peer range moves to `^0.12.0`. Nothing else changes for a caller.

---

## 0.5.0 – Declared through useSchedule, with a view of its own (Oct. 2026)

Released together with `@umriss-ui/charts` and `@umriss-ui/table`, which
break in the same release. A schedule is declared through `useSchedule`, as a
table is through `useTable` and a chart through `useChart` (ADR-0048), and it
holds its own **view** - the span in view and the folded lane groups -, taken
as a start and reported whole (ADR-0047). The free components and the
controlled pairs are removed, not deprecated.

### Changed

**Moving over.** Every export and prop that went, and what stands in its
place:

| Was | Is |
|---|---|
| `import { Schedule, Lane, LaneGroup, Subtasks, Dependencies, BlockedTimes }` | `const { Schedule, Lane, … } = useSchedule()` - one `Schedule` per call; a ref on it still gives the `ScheduleHandle` |
| `Schedule initialDomain` (required) | `useSchedule({ initialView: { domain } })`; without a span the schedule shows the extent of its subtasks |
| `Schedule collapsedGroups` (controlled) | `view.folded`, and `toggleGroup`, `foldAll`, `unfoldAll` from `useSchedule`; or a new `initialView: { folded }` |
| `Schedule defaultCollapsedGroups` | `useSchedule({ initialView: { folded } })` |
| `Schedule onCollapsedGroupsChange` | `useSchedule({ onViewChange })`, `view.folded` |
| `Schedule onDomainChange` | `useSchedule({ onViewChange })`, `view.domain` |

- **`Schedule` and its parts are no exports of their own.** `useSchedule()`
  hands them out; they keep their identity over every render. Their props
  stay public types.
- **A span is optional.** `initialDomain` was required; without a `domain`
  in the view the schedule shows the extent of its subtasks, lead-in and
  lead-out included, widened or narrowed around its middle into
  `zoomLimits` - fitted once, not after every change of the data, so a
  dragged bar does not make the plan jump; without subtasks the local day of
  today.
- **A view handed in applies by its content.** `initialDomain` went back to
  a new pair of values; `initialView` applies whenever it differs in content
  from the last one handed in - the folded groups compared as a set -, the
  same view again changes nothing, and what it leaves out is reset. A group
  id no group carries falls out. **A known limit:** a view handed in that
  equals one the schedule reported less than a second ago, and that has not
  come back yet, is taken for the schedule's own report coming back late and
  is not applied - so that linked schedules do not jump back mid-pan. An
  application that restores a just-reported view within that second sees no
  change.
- **One report for both.** `onViewChange(view)` replaces
  `onDomainChange` and `onCollapsedGroupsChange`: every change once, always
  the whole view, a pan or zoom at most once per frame, not the view the
  schedule starts with. `selectedTask` and `onSelectedTaskChange` are a
  selection, not the view, and stay as they are; so does `zoomLimits`.

### Added

- **`useSchedule({ initialView, onViewChange })`** with `view`,
  `setDomain(span | null)` (`null` = the subtasks' extent), `toggleGroup(id)`,
  `foldAll()` and `unfoldAll()` on what it hands back.
- **Types**: `ScheduleParts`, `ScheduleOptions`, `ScheduleView`.
- **The demo** has a page 'View' (keep a view across a reload and restore
  it); 'Linked schedules' keep in step through a shared view, and Lane
  groups' "Fold groups from outside" folds through the setters, at the
  anchor `#fold-from-outside` - the old `#controlled` lands there.

---

## 0.4.0 – Every export explained, and lane counts in every language (Oct. 2026)

The package explains itself where it is used: every export carries a comment,
every default a `@default` tag, and the demo lists all of it in an API index
(ADR-0044). A group's lane count is fitted anew when the language changes.
Needs `@umriss-ui/core` 0.25 and `@umriss-ui/charts` 0.10; the peer ranges move
to `^0.25.0` and `^0.10.0`.

### Added

- **The First schedule page says what a screen reader meets**: a section
  Accessibility after Keyboard names the plot's role, name and summary, the
  readout after a key, the label to pass and what forced colours and reduced
  motion change. Every other page with a schedule in its examples has a
  Keyboard section linking First schedule's keys; Dependencies and Pan and
  zoom also list the keys of their own feature there. In the demo, the
  Markdown twins and `docs/llms-full.md`; the schedule is unchanged.
- **Every export carries a comment**: what a component, a function or a type is
  for, and for a function `@param` and `@returns` where its type alone does not
  say it. The editor shows it on hover, from the package's `.d.ts`. Nothing
  else changes.
- **A prop's default stands in a `@default` tag** where its comment used to say
  it in words: the editor shows it on hover, and the props table in its Default
  column. Nothing else changes.
- **`docs/llms-full.md` defines every type a props table names**: a type
  without a table of its own (`Intent`, the charts' `WorkingCalendar`) stands
  under "Types on this page" of each page that names it, with its comment and
  its members or its declaration.
- **The demo has an API index**: `/schedule/api/`, the last entry of the
  sidebar, lists every export of `@umriss-ui/schedule`, grouped as components,
  functions, constants and types, alphabetical - each value with its comment
  and its declaration, each type with a link to its table or its definition,
  and the pages that use it. A hook or a function a page names, in its text or
  its import line, leads to its entry. `docs/llms-full.md` ends with the same
  index, in place of the appendix "The rest of the API". The library is
  unchanged.
- **Every prop of a props table is shown, or named as an exception**: new
  examples for groups that start folded (`defaultCollapsedGroups`), one
  handover drawn its own way (a dependency's `attach` and `ends`) and a
  tooltip that says what a bar covers and a line joins (`subtask`, `blocked`,
  `dependency`, `from`, `to`); the list of findings now writes `departure`
  and `arrival`, and "Report the pointer" names the lane, as its lead
  promised. The two props left without an example, `className` and `style`,
  are pass-throughs; the demo's list says so. The schedule is unchanged.

### Fixed

- **A group's lane count is measured anew when the language changes**: a
  wording switched under a mounted schedule (English to German, say) left the
  counts as the old wording had fitted them, so "2 Bahnen" stood beside a cut
  name. Now the name wins over the count in every language, as it already did
  after a reload - measured anew whenever the header column changes size or
  anything it shows changes, a custom label's content included.
- **`docs/llms-full.md` names the peers in its install line**:
  `npm install @umriss-ui/schedule @umriss-ui/core @umriss-ui/charts`, read
  from the manifest. It had named the schedule alone, and an install after it
  lacked core and charts.

---

## 0.3.16 – Core 0.24.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.24; the peer range moves to `^0.24.0`. Nothing else changes for a caller.

---

## 0.3.15 – Core 0.23.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.23; the peer range moves to `^0.23.0`. Nothing else changes for a caller.

---

## 0.3.14 – Core 0.22.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.22; the peer range moves to `^0.22.0`. Nothing else changes for a caller.

---

## 0.3.13 – Core 0.21.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.21; the peer range moves to `^0.21.0`. Nothing else changes for a caller.

---

## 0.3.12 – Core 0.20.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.20; the peer range moves to `^0.20.0`. Nothing else changes for a caller.

---

## 0.3.11 – Charts 0.9.0 (Oct. 2026)

Needs `@umriss-ui/charts` 0.9; the peer range moves to `^0.9.0`. Nothing else changes for a caller.

---

## 0.3.10 – Core 0.19.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.19; the peer range moves to `^0.19.0`. Nothing else changes for a caller.

---

## 0.3.9 – Core 0.18.0 (Sep. 2026)

Needs `@umriss-ui/core` 0.18; the peer range moves to `^0.18.0`. Nothing else changes for a caller.

---

## 0.3.8 – Core 0.17.0 (Sep. 2026)

Needs `@umriss-ui/core` 0.17; the peer range moves to `^0.17.0`. Nothing else changes for a caller.

---

## 0.3.7 – Room on a phone (Sep. 2026)

Needs `@umriss-ui/core` 0.16 and `@umriss-ui/charts` 0.8.2; the peer ranges move to `^0.16.0` and `^0.8.2`.

### Changed

- **On narrow days a date covers a run of days** - 1, 2, 7, 14 or 28, counted
  from Mondays - in both bands: a ten-day plan on a phone wrote a date under
  every midnight, and they ran into each other.
- **A lane group's name wins over its count**: where a name in the header
  column would be cut, every count in that column gives way.
- **A text lane label may take a second line** where its row is tall enough
  for two.

---

## 0.3.6 – Core 0.15.0 (Sep. 2026)

Needs `@umriss-ui/core` 0.15; the peer range moves to `^0.15.0`. Nothing else changes for a caller.

---

## 0.3.5 – Found by search (Sep. 2026)

### Fixed

- **The package's description and keywords say what it is in the words a
  search uses**, and the demo it links to addresses every page by a path
  (`…/schedule/<page>/`) instead of a hash, with the page's text readable before
  the demo starts. Old `#/<page>` links still land. Nothing in the package's
  code changed.

---

## 0.3.4 – Core 0.14.0 (Sep. 2026)

Needs `@umriss-ui/core` 0.14; the peer range moves to `^0.14.0`. Nothing else changes for a caller.

---

## 0.3.3 – What you are working with (Sep. 2026)

### Changed

- **A selection steps the rest of the plan back.** The subtask that was
  clicked keeps its task's full colour, the other subtasks of its task go
  halfway to grey, and all other work - bars, dependencies, the strips of a
  folded group - goes grey. The grey is the colour's own lightness without
  its hue, so a label keeps its colour and greyed work never reads as
  `"muted"`, which grows lighter instead. Findings keep their colours. A task
  selected by its dependency, or through `selectedTask` alone, stays whole in
  its colour; the ghost of a drag is always in full colour. Under forced
  colours the selected task stays in the text colour and the rest takes
  `GrayText`. Nothing to change for a caller: the picture follows the
  selection the schedule already has.

---

## 0.3.2 – Core 0.13.0 (Sep. 2026)

Needs `@umriss-ui/core` 0.13; the peer range moves to `^0.13.0`. Nothing else changes for a caller.

---

## 0.3.1 – Core 0.12.0 (Sep. 2026)

Needs `@umriss-ui/core` 0.12; the peer range moves to `^0.12.0`. Nothing else changes for a caller.

---

## 0.3.0 – Dependencies and blocked time (Sep. 2026)

Needs `@umriss-ui/core` 0.11 and `@umriss-ui/charts` 0.8: it reads the renamed wording keys, the new ones for blocked time, and the charts' working-time functions; the peer ranges move to `^0.11.0` and `^0.8.0`.

### Added

- **Blocked time per lane.** `<BlockedTimes data={…} />` takes a list of
  `BlockedTime` — `{ id, lane, from, to, label? }`, plain data keyed by lane
  like a subtask — for leave, maintenance and any other time a lane is not
  available. It is drawn hatched behind all the work on the lane, in forced
  colours too, wherever the layer is declared.
- **A finding: a subtask in blocked time.** `inBlockedTime(subtasks, blocked)`
  returns every subtask that covers blocked time on its lane (lead-in and
  lead-out included) as `InBlockedTime` — `{ subtask, blocked, lane, from, to }`.
  `findings()` takes the blocked time as an optional third argument, and
  `Findings` has the field `inBlockedTime`. The schedule marks the covered time
  like an overlap; the tooltip and the keys' readout name it ("In blocked time
  (Leave)"), and the plot's description counts it where there is any.
  `ScheduleTooltipTarget` of kind `"subtask"` carries `blocked`, the blocked
  times the subtask covers.
- **Blocked time is part of where a subtask may go.** A drag — inside the plot
  or from outside — does not put work into blocked time it did not already
  cover: the ghost stays where it was allowed, the cursor says no, a line ties
  the ghost to the pointer, and its label says "Blocked time" (`data-blocked`
  on the ghost label). Alt with an arrow key steps over blocked time instead of
  into it; Alt+Shift does not stretch into it. Work the data already put there
  is never locked in.
- A demo page, *Blocked time*.

### Changed

- **Neutral names for the schedule's terms** (ADR-0035). The schedule is for
  any plan of work on lanes, and its names said "plant": a transport is now a
  **dependency** with a **lag**, setup and teardown are **lead-in** and
  **lead-out**, and a late transport is a **violated dependency** — with every
  name built on them. One hard cut, no deprecated aliases. What the terms do is
  unchanged: a dependency still joins two subtasks of one task, from an end to
  a start, and its anchors decide whether it is violated. `]`/`[` and `t`/Shift+T
  still walk along it. The tooltip, the ghost, the readout and the summary say
  "Lead-in", "Lead-out", "Dependency" and "Violated dependency" (German
  "Vorlauf", "Nachlauf", "Abhängigkeit", "Abhängigkeit verletzt").

  | Before | Now |
  |---|---|
  | `Subtask.setup` | `Subtask.leadIn` |
  | `Subtask.teardown` | `Subtask.leadOut` |
  | `PlaceIntent.setup`, `.teardown` | `PlaceIntent.leadIn`, `.leadOut` |
  | `PlacingItem.setup`, `.teardown` | `PlacingItem.leadIn`, `.leadOut` |
  | `SetupIntent` (`kind: "setup"`, field `setup`) | `LeadInIntent` (`kind: "leadIn"`, field `leadIn`) |
  | `TeardownIntent` (`kind: "teardown"`, field `teardown`) | `LeadOutIntent` (`kind: "leadOut"`, field `leadOut`) |
  | `"setup"`, `"teardown"` in `intents` | `"leadIn"`, `"leadOut"` |
  | `Transport` | `Dependency` |
  | `Transport.duration` | `Dependency.lag` |
  | `leaves: "teardown"` (the default) | `leaves: "leadOut"` |
  | `arrives: "setup"` (the default) | `arrives: "leadIn"` |
  | `TransportRoute`, `TransportAttachment`, `TransportEnds` | `DependencyRoute`, `DependencyAttachment`, `DependencyEnds` |
  | `<Transports>`, `TransportsProps` | `<Dependencies>`, `DependenciesProps` |
  | `LateTransport` (field `transport`) | `ViolatedDependency` (field `dependency`) |
  | `lateTransports()` | `violatedDependencies()` |
  | `Findings.lateTransports` | `Findings.violatedDependencies` |
  | `ScheduleTooltipTarget`: `kind: "transport"`, `transport`, `late`; `lateTransports` | `kind: "dependency"`, `dependency`, `violated`; `violatedDependencies` |
  | `ScheduleHit`: `kind: "transport"`, `transport`; `part: "setup" \| "teardown"` | `kind: "dependency"`, `dependency`; `part: "leadIn" \| "leadOut"` |
  | ghost `data-findings` value `late-transport` | `violated-dependency` |
  | grip `data-grip` values `setup`, `teardown` | `leadIn`, `leadOut` |

---

## 0.2.0 – By keyboard and screen reader (Sep. 2026)

Needs `@umriss-ui/core` 0.10 and `@umriss-ui/charts` 0.7: it reads the schedule's wording keys; the peer ranges move to `^0.10.0` and `^0.7.0`.

### Added

- **The Windows contrast mode** (`forced-colors: active`, forced-colors 03).
  The browser forces the page around the plot and none of its pixels, so the
  plot paints itself in the system colours, as the charts do: the work in the
  text colour, lines in `GrayText`, and the selection colour kept for the
  **Active subtask** alone, as an outline around its bar. Overlaps and late
  transports are drawn in the text colour and dashed, the present in
  `GrayText`. The frame, the tooltip, the grips and the ghost's label keep an
  edge. Nothing changes outside forced colours.
- **`docs/llms-full.md`**, the package's documentation as one Markdown file for
  a coding agent, in the npm package and pinned to its version: every demo page
  with its import line, its examples' source, its props tables and why it is
  built as it is, and the declaration of every other export. The same text
  stands online as <https://romanhaendler.github.io/umriss-ui/schedule/llms-full.txt>,
  with an index of the pages beside it (`llms.txt`).
- **The schedule by keyboard and screen reader** (schedule-a11y, ADR-0030's
  pattern; ADR-0033 where it departs from it). The plot is one tab stop (`role="application"`, role description
  "schedule", the schedule's `ariaLabel`) with an **Active subtask**: ←/→ walk
  a lane in time order, ↑/↓ go to the nearest subtask on the lane above or
  below (a folded group is one row), Home/End to the lane's first and last,
  PageUp/PageDown by a tenth of the view. `]` or `t` follows a transport out
  from its subtask and on to the next stop, `[` or Shift+T goes back - `t`
  because a German keyboard reaches the brackets only with AltGr. The view
  pans and scrolls to bring the active subtask into it. The active subtask is drawn and tooltipped
  as the hover is; the pointer takes it over by moving, and keys walk on from
  the pointer's.
- **Space and Enter select** the active subtask's task, reported through
  `onSelectedTaskChange` as a click is.
- **Editing by key**: Alt+←/→ proposes a move by one step of the snap raster,
  Alt+Shift+←/→ a new end - the same `move` and `stretch` intents a drag of that
  length reports, and only where `intents` lists them.
- **What a screen reader hears**: once the keys rest (150 ms), a polite readout
  of the lane, the task, the subtask, its day and times and every finding by
  name; never after the pointer. The plot is described by a summary - lanes,
  subtasks in view, the visible span, the plan's overlaps and late transports -
  and the key help. New wording entries in `@umriss-ui/core`, English and
  German: `scheduleRoleDescription`, `scheduleSummary`, `scheduleKeyHelp`.

## 0.1.8 – Core 0.9.0 (Sep. 2026)

Admits `@umriss-ui/core` 0.9, which only adds a token; the peer range moves to `^0.9.0`. Nothing else changes.

---

## 0.1.7 – Core 0.8.0: a fold that turns (Sep. 2026)

Needs `@umriss-ui/core` 0.8: it reads core's pressed surfaces and motion tokens; the peer range moves to `^0.8.0`.

### Changed

- **The lane-group fold is core's `AngleGlyph`** – the same chevron, at the
  one stroke width (1.4 instead of 1.5).

- **The fold chevron of a lane group has a surface.** Under the pointer it now
  takes the sunken surface of core's quiet keys, and a stronger one while
  pressed, like the table's expander; it only darkened its type before. Its
  focus is the ring alone - the ring no longer darkens the type as well.

### Fixed

- **The fold chevron of a lane group turns.** Its transition named a curve token
  that does not exist (`--u-ease-standard`), which made the whole declaration
  invalid, so the chevron has always jumped. It now reads `--u-ease-out`.

---

## 0.1.6 – Core 0.7.0 (Sep. 2026)

### Changed

- **A finding in the tooltip reads core's `--u-color-danger-text`** - lighter in
  the dark theme, 4.5:1 on its surface. The peer range moves to
  `@umriss-ui/core` `^0.7.0`.

---

## 0.1.5 – Core 0.6.0 (Sep. 2026)

### Changed

- **The schedule takes `@umriss-ui/core` 0.6.** Nothing in the schedule
  changed; the peer range moves to `^0.6.0`, so that it installs beside
  `@umriss-ui/table` 0.3, which needs core's new wording.

---

## 0.1.4 – Core 0.5.0 (Sep. 2026)

### Changed

- **The schedule takes `@umriss-ui/core` 0.5.** Nothing in the schedule
  changed; the peer range moves to `^0.5.0`, so that it installs beside
  `@umriss-ui/calculation`, which needs core's new wording.
  `@umriss-ui/charts` stays at `^0.4.0`.

---

## 0.1.3 – Core 0.4.0 and charts 0.4.0 (Sep. 2026)

### Changed

- **The schedule takes `@umriss-ui/core` 0.4 and `@umriss-ui/charts` 0.4.**
  The peer ranges move to `^0.4.0`. The schedule places its day and shift
  boundaries with the local offset that charts now exports (`localOffset`);
  its own copy is gone. What it draws is unchanged.

---

## 0.1.2 – Phones, touch and a review (Sep. 2026)

### Changed

- **The lane headers take at most 40 % of the schedule.** `headerWidth` is
  now `min(headerWidth px, 40%)`, so that on a phone the plot keeps the larger
  part.
- **The wheel over the lane headers scrolls the lanes**, as it does over the
  plot; Ctrl or ⌘ there zooms around the plot's first instant.
- **A finger's tap may wander ten pixels** and still select; the mouse keeps
  its three.

### Fixed

- A pinch that ends with one finger still down pans on with that finger,
  instead of doing nothing until it is lifted; a third finger no longer breaks
  the pinch.
- A pan ended by `pointercancel` gives the cursor back.
- A schedule unmounted during a drag stops its auto-pan and the timer of a
  folded group it rested over; before, the auto-pan ran on and kept reporting
  `onDomainChange`.
- A new `calendar` - an inline array counts, being new on every render - under
  a view panned past the old calendar's ends no longer turns the domain into
  NaN and the plot blank.
- A lane or group id containing a space no longer breaks the fold control's
  `aria-controls`.

---

## 0.1.1 – The README catches up (Sep. 2026)

Nothing in the code changed. The README names the online demo, the design
language and the licence, as the other three packages do. The peer ranges are
`^0.3.1` on `@umriss-ui/core` and `@umriss-ui/charts`, released beside it.

---

## 0.1.0 – The first release (Sep. 2026)

No longer a release candidate: the tag `next` is gone, `pnpm add
@umriss-ui/schedule` is the whole install line, and `@umriss-ui/core` and
`@umriss-ui/charts` are released versions too. What the candidate `0.1.0-rc.0`
was is still here; three deliveries stand on top of it, newest first, each with
its own report below.

The numbers keep their meaning from here: the middle digit rises when something
is added, the last one when something is repaired, and whatever changes
existing behaviour stands under a heading "Changed" of its own. As long as the
first digit is `0`, no number promises compatibility.

---

## Lanes that fold, and one language for the bars (Sep. 2026)

Delivery report for `.scratch/schedule-lane-groups/spec.md`, tickets 01–11.

### Added

- **`<LaneGroup id label>`** puts structure over the lanes — halls, lines,
  machine groups, to any depth. It is declared by composition, so a group reads
  in JSX as it reads in the plant, and a lane never names its group.

  A group is **never a lane** (ADR-0025). Nothing sits on it: a subtask names a
  machine, a finding belongs to a machine, `canMoveTo` is asked about a machine
  and every intent names one. Folding a group changes none of it.

  ```tsx
  <Schedule …>
    <LaneGroup id="hall-a" label="Hall A">
      <LaneGroup id="turning" label="Turning line">
        <Lane id="lathe-1" label="Lathe 1" />
        <Lane id="lathe-2" label="Lathe 2" />
      </LaneGroup>
      <Lane id="press-1" label="Press 1" />
    </LaneGroup>
    <Lane id="paint" label="Paint shop" />
  </Schedule>
  ```
- **`collapsedGroups`, `defaultCollapsedGroups` and `onCollapsedGroupsChange`**
  say which groups are folded — controlled, with an uncontrolled default: the
  shape `selectedTask` has. It is **not an intent**. Folding says what is on
  screen and nothing about the plan, so a caller that applies every intent it
  receives will never find a fold among them.
- **A folded group shows a miniature**: every lane in it as a thin strip, at a
  smaller scale, with its work in the tasks' own colours. Transports arrive at
  a strip, a finding inside a fold is marked on the strip and on the row, and a
  strip can be hovered, tooltipped and selected. A strip carries no appearance,
  no bar label, no progress rail and no grips — that is what unfolding is for.
- **The header of a group** carries a chevron button with `aria-expanded` and
  `aria-controls`, the group's label and how many lanes it holds; children
  indent one step per level. It is the first thing the schedule puts into the
  tab order, and it has a focus ring of its own. Two wording entries in English
  and in `@umriss-ui/core/wording/de`, plus the lane count.
- **A drag held over a folded group opens it** after a moment, so work can be
  moved into a group without preparing the view first. It closes again when the
  drag ends, and the caller's list is never written to — the application did
  not fold anything, and hears nothing.

### Changed

- **Every appearance is drawn differently.** The words a caller writes are
  unchanged and so is `resolveAppearance`; the picture is not. Each statement
  now owns exactly one property of the drawing, so that several on one bar stay
  several statements:
  - `"provisional"` is **hollow** - no fill at all, the surface shows through,
    with its dashed outline in the task colour at full weight. It used to be a
    45-per-cent fill, which read as a setup; empty is not faint.
  - `"fixed"` carries a **cap at each end** of the main time, three pixels, in
    the colour the bar's label takes, set just inside the end. The hatch across
    its face is gone: it lay under the label, and it was the loudest mark in
    the picture for the calmest statement.
  - `"muted"` is at **full height** in the task colour mixed half into the
    surface, opaque and without an outline. It used to be drawn at half height,
    which read as a different kind of thing and cost it its label.
  - `"open"` **fades at whichever edge of the view** the bar passes, left as
    well as right. A bar that began before the view used to say nothing at all.
- **A `progress` rail** lies within the main time and above the bar's lower
  edge. It measures the work, so it stops where the main time does.
- **A hatch now means one thing only**: a lane a drag may not put its work on.
  It is no longer a mark on any bar.
- **A refused lane is visible before it is met.** The lanes `canMoveTo` turns
  down are marked from the first frame of a drag - drawn back and hatched, and
  their headers with them (`[data-lane][data-refused]`, to style beside the
  schedule). Over one of them the cursor says no and a hairline ties the ghost
  to the pointer it is not following.
- **A refused lane no longer costs the whole gesture.** A drop after one still
  reports the move in time; only the lane change is dropped. `canMoveTo` is
  asked once per lane when a drag takes hold, and again at the drop.
- **`ScheduleHandle` answers for a folded lane** with its strip:
  `clientPointOf` and `positionAt` read the place a lane is actually drawn, so
  a caller's own marks keep pointing at the work when a group folds.

---

## A plan one can read (Sep. 2026)

Delivery report for `.scratch/schedule-legibility/spec.md`, tickets 01–06.
The formats of `@umriss-ui/core` became English in the same delivery
(ADR-0024), which is what the dates and numbers of a schedule follow.

### Added

- **`label`** writes a line into every bar: the order, the article, whatever a
  planner reads first. It is real DOM text, cut off with an ellipsis where the
  bar is too narrow, left out where nothing would be readable, and held at the
  view's edge for a bar that began before it. Its colour follows the brightness
  of the bar's.
- **`route`, `anchor` and `ends`** decide how a transport is drawn: a curve, a
  straight line or orthogonal segments; from the middle of a bar or from the
  edge facing the other stop; with or without a dot at each end. All three are
  options of the schedule and all three are overridable per transport. They
  change the picture and never a finding - `leaves` and `arrives` alone decide
  whether a transport is late.
- **`appearance` and `progress` on a subtask:** `"provisional"` (a dashed
  outline), `"fixed"` (a hatch), `"muted"` (drawn slim), `"open"` (fading where
  it continues past the view), and a share of the work that is done, drawn as a
  rail along the bar. Each is a pattern or an outline and not only a colour, and
  none of them uses the faint fill that means a setup or a teardown.
- **`canMoveTo(subtask, lane)`** narrows where a drag may land. The ghost stays
  on the last lane that was allowed and says "Not this lane"; a refused drop
  reports nothing. It is asked for work dragged in from outside as well. Two
  wording entries come with it.

---

## The schedule in daily use (Sep. 2026)

Delivery report for `.scratch/schedule-refinement/spec.md`, tickets 01–09.
Read **Changed** first: the wheel does something else now.

### Changed

- **The wheel scrolls the lanes** and lets the page scroll on once they are at
  their end. **Ctrl or ⌘ with the wheel, and a pinch, zoom**; a horizontal
  wheel or Shift with a vertical one pans through time. Before this, every
  wheel movement zoomed, which trapped the wheel on a long page and left
  twenty lanes unreachable by it.
- **`onSelectedTaskChange` carries the clicked subtask** as a second argument
  (null for a click on a transport or on nothing), and is called again when
  another subtask of the same task is clicked. A caller that reads only the
  first argument is unaffected.

### Added

- **A tooltip** on a hovered subtask or transport: the order, the stop, its
  times, setup and teardown, the transport's route and duration, and the
  findings on it. `tooltip={false}` switches it off; a function replaces its
  content and receives a `ScheduleTooltipTarget` with the findings.
- **`now`** draws a line across the lanes at the present: `true` follows the
  clock by the minute, an instant fixes it there. Off by default.
- **A drag near the edge of the plot pans the plot along**, faster the closer
  to the edge, so a subtask reaches a time that was not in view in one
  gesture.
- **`snap` takes a raster with an offset** (`{ step, offset }`): shifts at
  06:00, 14:00 and 22:00 are eight hours offset by six. A snapped time that
  would land in time an operating calendar removes moves on to the seam, so an
  intent never asks for a time the plant does not run.
- **`shiftTask(subtasks, task, by)`** returns one move intent per stop of a
  task - the whole order moved, distances kept.
- **The place intent and `placing`:** work that is not on the plan can be
  dragged in from any list, with the platform's drag and drop. The application
  declares what it is dragging in `placing` while it drags; a drop on a lane
  reports `{ kind: "place", item, task, lane, from, to, setup, teardown }`.
  `subtaskFromPlace(intent, id)` builds the subtask, `applyIntent` leaves the
  data alone for it, and `ripple` pushes nothing until the subtask exists.
  Without `"place"` in `intents` no drop is accepted.
- **`onDomainChange`** reports the visible span after the planner pans or
  zooms - for keeping a second schedule, or a chart's time axis, in step. A
  span handed in through `initialDomain` is not reported back.
- **A ref handle** (`ScheduleHandle`): `positionAt(clientX, clientY)`,
  `clientPointOf(time, lane?)`, `visibleDomain()`.

---

## 0.1.0-rc.0 – The schedule (Sep. 2026)

Delivery report for `.scratch/schedule/spec.md` (ADR-0022, ADR-0023). Not yet
published.

### Added

- **`Schedule`** with **`Lane`**, **`Subtasks`** and **`Transports`** declared
  as children. Lane headers at the left as text, a day band above the plot and a
  time band below it that steps from the day down to the quarter hour with the
  zoom. Subtasks drawn with main time, setup and teardown in their task's colour;
  transports as lines from an end to a start, anchored per transport
  (`leaves`, `arrives`). Canvas colours follow `color-scheme`.
- **Findings drawn and never resolved:** an overlap on a lane — setup and
  teardown included — offset and marked; a late transport dashed in the finding
  colour.
- **Pan and zoom:** drag the background in both directions, the wheel and a
  pinch zoom around the pointer, a horizontal wheel pans; `zoomLimits`. An
  operating calendar (`calendar`) cuts removed time out of the axis.
- **Interaction:** `onInteraction` reports click, context menu and hover with
  the hit (subtask and part, transport, lane, nothing), the client point, the
  time and the lane. A click selects the whole task; `selectedTask` and
  `onSelectedTaskChange` control it.
- **Controlled editing:** `intents` and `onIntent` — move, lane, stretch at the
  edges, setup and teardown grips on the selected subtask — with a ghost that
  shows its times and findings while the drag is in flight; Escape cancels.
  `snap`: the tick raster by default, a step, or `false`.
- **The arithmetic:** `findings`, `overlaps`, `lateTransports`, `ripple`,
  `applyIntent`, `snapTime`, `occupied`, `departure`, `arrival`, and the types
  `Task`, `Subtask`, `Transport`, `Intent` and its five kinds.
