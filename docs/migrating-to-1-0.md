# From 0.56 to 1.0

What a caller changes on the way from `0.56.0` to `1.0.0`, assembled from the packages' changelogs: every entry
under "Changed" of `0.57.0` to `0.63.0` with its migration line. Whoever comes from an older version reads the
changelogs up to `0.56.0` first.

**The way.** Move to `0.63.0`. There every renamed prop, value, type, field,
export and token still works under its old name and warns once in development, naming the new one. Work
through the warnings until none is left; an application that runs on `0.63.0` without a warning runs on
`1.0.0`, which removes the old names and changes nothing else. The seven packages move together under one
number, so they are raised together.

**Where the warnings are.** In development only: a production build says nothing. Several appear only when the
old name is used, not when the page loads: a menu item's tone when the menu opens, `onClear` when the cross is
pressed, `t.asCsv()`, `t.foldAll()` and `catalogue()` when they are called. So click through the application
once on the development server, with the console open, before calling it clean. A renamed type (`Key`, `Side`,
`Align`, `Direction`, `GroupByBase`, `GroupByComponent`, `OwnAggregate`) warns nowhere and still compiles on
`0.63.0`: search for it.

**What needs a look although nothing warns** stands under its package below: a type that became narrower, an
export that is gone, a default that reads differently. Each line says what to do.

From `1.0.0` on a break costs a major ([ADR-0083](adr/0083-from-1-0-a-break-costs-a-major.md)); what is marked
`@experimental` in a package's `API.md` is exempt.

## `@umriss-ui/core`

### In 0.57.0

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### In 0.58.0

- **`UmrissProvider`'s density is `"regular" | "compact"`; `"comfortable"` still works for this minor and warns.**
  - Migration: Write `density="regular"` for `"comfortable"`; the old word is removed in 1.0.0.
- **`useDensity()` returns `undefined` where no provider set a density (it returned `"comfortable"`).** Under a provider that still says `density="comfortable"` it returns `"regular"`.
  - Migration: Read `undefined` as not set and apply your own default; a comparison with `"comfortable"` in your own code becomes one with `"regular"`. Nothing warns here.
- **`showLabel` on `Meter` and `ProgressBar` is `showValue`**, `CommandPalette`'s `onChoose` is `onSelect`, `MenuItem`'s `tone` `"default"` is `"neutral"`, and the types `Key`, `Direction`, `Align` and `Side` are `TreeKey`, `TreeDirection`, `PopoverAlign` and `LimitSide`.
  - Migration: Use the new names; the old ones work for this minor with a warning and are removed in 1.0.0.
- **The space scale `--u-space-1` to `--u-space-8`**, the icon sizes, the buttons' paddings and the widths of modal, drawer and toast are rem, each equal to its former px at a `16px` root.
  - Migration: Nothing moves at a `16px` root; at another root they grow with the text - set the token to a px value to pin one.
- **`--u-control-height-xs` is removed.**
  - Migration: Write the height where you read it (it was `1.125rem`).
- **`--u-shadow-sticky` is `--u-color-shadow-sticky`, and `--u-color-edge-hover` is `--u-edge-color-hover`.**
  - Migration: Use the new names; the old ones work for this minor, a development warning names them, and 1.0.0 removes them.
- **`qualityGood` is removed from `Wording`, `DEFAULT_WORDING` and `GERMAN_WORDING`; nothing displayed it.**
  - Migration: Delete `qualityGood` from a wording object you hand in; it has no replacement.
- **The cross of `clearable` on `Input`**, `Select` and `TreeSearch` clears the field, controlled or not, and reports the empty value through `onValueChange` and `onChange`; `onClear` is deprecated.
  - Migration: Handle the clearing in `onValueChange`; `onClear` is still called for this minor with a warning and is removed in 1.0.0.
- **`value` of `Input` and `Textarea` is `string | null` (no number, no list).**
  - Migration: Pass `String(n)`.
- **`Select` no longer takes the native `multiple`, and its `value` and `defaultValue` are `T | null`.**
  - Migration: Use `MultiSelect` for several values.
- **`hasWarned`, `mergeLanguage`, `scrollForRow`, `RowPlacement`, `WindowInput` and `PressPoint` are no longer exported.**
  - Migration: They were internals; to merge a wording spread `DEFAULT_WORDING`, to build a language use `UmrissProvider` or `LanguageProvider`.

### In 0.60.0

- **A broken limit reads "Warning limit breached" and "Alarm limit breached", in German "Warngrenze verletzt" and "Alarmgrenze verletzt".** "Exceeded" said the opposite of a value below a lower limit. `Stat`, the table's `VerdictColumn` and the calculation show the words.
  - Migration: Nothing in code; a test that looks for "limit exceeded" or "überschritten" looks for the new words.

### In 0.61.0

- **`Wording` has ten new required keys for the schedule,** in English and German: `scheduleNow`, `scheduleColumnGroup`, `scheduleColumnFollows`, `scheduleColumnState`, `scheduleNothingInView`, `scheduleProvisional`, `scheduleFixed`, `scheduleMuted`, `scheduleOpenEnd` and `scheduleProgress`.
  - Migration: A wording written out in full needs them; one built on the shipped English or German needs nothing.

### In 0.62.0

- **A tooltip can be pointed at** (WCAG 1.4.13): it stays for 150 ms after the pointer leaves its trigger, and as long as the pointer rests on it. A press on it takes no focus and closes no popover, and no press or click on it reaches what surrounds the trigger.
  - Migration: A browser test that clicks something a tooltip covers moves the pointer away first. A `mousedown` or `pointerdown` listener of your own on `document` hears a press on a tooltip only in the capture phase.
- **`NumberInput` leaves its value alone when the focus only passes through.** It no longer rounds it to `decimals` or clamps it into `min` and `max` then, and reports nothing.
  - Migration: An application that relied on a blur to clamp a stored value clamps it itself.
- **A `FileInput` that is offered only files `accept` refuses keeps the files it had** and reports nothing.
  - Migration: Nothing, unless `onValueChange` with an empty list was read as "refused".
- **A field follows a form's reset only if the form's `onReset` did not prevent it.** It hears the reset at the form's document or shadow root.
  - Migration: Take a `stopPropagation()` out of `onReset`; it keeps the fields from following.
- **A `TimeInput`'s field id stands on its hour input** inside a `FormField`, no longer on the `role="group"` element, so that a click on the label focuses the hour.
  - Migration: Code or a test that found the group by that id finds it by its role.
- **A picker says "Selected …" only for a value picked in its panel,** no longer for one that hydration, a load, a form reset or the application brings.
  - Migration: An application that relied on it announces its own change.
- **The calendar's month arrows carry `aria-disabled` at `min` and `max`,** not `disabled`, so that the arrow that paged there keeps the focus.
  - Migration: A test reads `aria-disabled="true"`.
- **A dialog the browser closed is shown again while `open` stays true:** `Modal`, `Drawer`, `ConfirmDialog` and `CommandPalette`, after a second Escape. That includes an owner who sets `open` to false a moment after `onClose`.
  - Migration: Set `open` to false in `onClose` itself.
- **`TreeView` leaves the keys of a control inside a node to that control:** a button, a text field, a menu.
  - Migration: A node whose content was focusable and relied on Enter, Space or the arrows driving the tree calls `activate`, `toggleCheck` or `move` in its own handler.
- **An arrow, Home or End with Alt, Ctrl or Cmd is the browser's** in `TreeView`, `Tabs`, `TagGroup`, `RadioGroup` and `SegmentedControl`: Alt+← goes back. Ctrl+A in a checkable tree stays.
  - Migration: Nothing, unless such a combination was documented to your users.
- **Only the chosen `Tab` carries `aria-controls`;** the others pointed at a panel that is not in the document.
  - Migration: A test that finds a panel through a tab chooses the tab first.

## `@umriss-ui/table`

### In 0.57.0

- **The properties the table sets on itself for pinning and header levels are named `--_table-*`** (were `--u-table-*` and `--u-header-level`); they carried the tokens' prefix and were never tokens.
  - Migration: nothing, unless a stylesheet of your own read them.
- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### In 0.58.0

- **`t.filter` is `t.conditions`**, `t.foldAll` and `t.unfoldAll` are `t.foldAllGroups` and `t.unfoldAllGroups`, `GroupBy` (with `GroupByBase` and `GroupByComponent`) is `GroupKey`, `pin` on `RowActions` is `pinned`, and the model's input `filter` is `preFilter`.
  - Migration: Use the new names; the old ones work for this minor with a warning and are removed in 1.0.0.
- **`stickyRowHeader` and `t.asCsv()` are deprecated.**
  - Migration: Put `pin="start"` on the row-header column and call `t.exportAs(csv)`, with `csv` imported from `@umriss-ui/table`; both old forms work for this minor with a warning and are removed in 1.0.0.
- **`Table<Z, S, Key>` and `ActionProps<Z, S, Key>` are `Table<Z, Key, S>` and `ActionProps<Z, Key, S>`.**
  - Migration: Swap the second and third type argument (`Table<Row, false, number>` becomes `Table<Row, number>`).
- **`CellEdit.value`**, `RowSave.changes` and `RowAdd.values` are typed `string | number | boolean | Date | null` (were `unknown`).
  - Migration: Code that assigned them to another type narrows or casts.
- **The pure model (`tableModel`**, `TableProjection`, `TableInput`, `TreeInput`, `ModelColumn`, `AggregateColumn`, `AggregateKind`, `GroupLevel`, `RowGroup`, `Line`) is experimental; a model column's unset `searchable` follows the column (text is searched); `OwnAggregate` is `AggregateFunction`.
  - Migration: Nothing in a table built with `useTable`; a direct caller of `tableModel` says `searchable: false` on a text column it does not want searched.

### In 0.59.0

- **A column with `flex` is no longer held open by its values.** They use its whole width - they were cut at 20rem - and give way to its `minWidth`; without one the label is the least width.
  - Migration: Give a flex column the `minWidth` its values need, where a narrow window now cuts them.
- **In a right-aligned head the sort arrow and the rank stand before the label, and the label ends where the values end.** The hidden arrow's slot held the label off their edge. A column with a filter keeps its funnel at the edge, and the label before it.
  - Migration: Nothing in code; a screenshot test sees the labels of right-aligned columns move by the arrow's width.

### In 0.61.0

- **`groupable={false}` together with `defaultGrouping` fixes the grouping.** The table stands grouped as the application said, and the user can fold the groups but neither remove nor change the grouping: no "Grouped by" tag, no entry in the column menu, and no toolbar that is there only for the tag. The column menu offers "Unfold all" and "Fold all" instead. A grouping from a view or `setGrouping` is passed over, `setGrouping` with a development warning. Until now `groupable={false}` passed over `defaultGrouping` too.
  - Migration: Leave `defaultGrouping` out where a table that sets both should stay ungrouped.

### In 0.62.0

- **An edit reports only what was changed in it.** A value that moved on in `rows` while the editor was open is no longer reported back with its old value, by `onCellEdit` or in `onRowSave`'s `changes`.
  - Migration: A handler that expected every field of the row in `changes` reads the others from the row.
- **A text column with a `sortValue` is searched by the text it shows,** no longer by its sort key.
  - Migration: A search that relied on the key needs a column, hidden if need be, whose value is that key.
- **A `Date` that names no point in time is an absent value:** the dash in its cell, no group and no filter value of its own.
  - Migration: Nothing, unless "Invalid Date" was looked for in the page.
- **A date column of days without a `format` writes days everywhere:** in group lines, minimum, maximum and range, the list filter and its tag, and a row's spoken name, as its cells do.
  - Migration: Give the column a `format` where the time of day is wanted.
- **Ticking a group's box calls `selection.set` once,** instead of `toggle` for each row.
  - Migration: An application that hands over its own `TableSelection` and listens to `toggle` for a group listens to `set`, as for a range of rows.
- **A search or a condition does not sort again** where the rows are sorted already.
  - Migration: A `compare` of your own that counts on being called at each keystroke is not.
- **`t.visible` of a grouped table without `Pagination` names the rows on the screen:** in the order of the groups, without those of a folded one. It named every row in the order of the data.
  - Migration: Code that wants every row that matches reads `t.filtered`.
- **An exported or copied file keeps the head of a column whose field has no value in any row,** and a table without rows keeps the heads of its fields. Such a column was left out, so that a file's columns followed its data.
  - Migration: Hide the column where the file should not have it.

### In 0.63.0

- **The tip of a cut value stays while the pointer rests on it** (WCAG 1.4.13), as core's `Tooltip` does. It goes 150 ms after the pointer has left the cell and the tip, or with a click on it. By key it comes 100 ms after the focus, no longer at once.
  - Migration: Nothing, unless a test expects the tip there at once on focus, or gone at once when the pointer leaves the cell.
- **Escape hides the tip of a cut value and does nothing else:** the dialog or the panel the table stands in stays open, and the next Escape closes it.
  - Migration: A listener of your own for Escape does not hear the press that hides a tip.
- **A cut column name is a tab stop where the column can neither be sorted nor resized,** so that its tip can be reached by key.
  - Migration: Nothing, unless a test counts the tab stops.

## `@umriss-ui/charts`

### In 0.57.0

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### In 0.58.0

- **The type `Side` is `LimitSide`.**
  - Migration: Use `LimitSide`; `Side` works for this minor and is removed in 1.0.0.
- **A series' verdict colour is `verdict` (was `tone`) on `Line`, `Area`, `Bar`, `Scatter`, `BoxPlot` and `ControlChart`.**
  - Migration: Rename `tone` to `verdict`; `tone` works for this minor with a warning and is removed in 1.0.0.
- **`Matrix` takes `row` and `StateBand` takes `state` in place of `value`.**
  - Migration: Rename `value` to `row` on a `Matrix` and to `state` on a `StateBand`; `value` works for this minor with a warning and is removed in 1.0.0.
- **The registry's types are no longer exported**: `AxisConfig`, `SeriesBase`, `SeriesConfig`, `SeriesKind`, the seven series configs, `LimitConfig`, `LimitLineConfig`, `LimitBandConfig`, `LegendConfig`, `TooltipConfig`, `MaterializedSeries`, `BoxChannels`, `Padding`, `Rect`, `ResolvedTheme`, `DataTableGroup` and `ParetoOptions`.
  - Migration: Derive what a component's props carry from them (`ChartProps["padding"]`); for the registry's own shapes (`SeriesConfig`, `SeriesKind` and the like) there is nothing to derive from: declare your own type.
- **`ChartProps` no longer takes a div's `onSelect`, `title` or `color`.**
  - Migration: Drop them, or put them on an element around the chart.
- **The role of a `LimitLine` or `LimitBand` is `"specification"` or `"control"`; `"zone"` is the control chart's own.**
  - Migration: Give a limit with `role="zone"` the role `"control"` or `"specification"`.
- **A `Chart` must be given `aria-label` or `aria-labelledby` by type.**
  - Migration: Name every chart that compiled without a name. At run time nothing changes: a chart without a name is drawn, and warns in development as it did before.

### In 0.59.0

- **`ChartsWording` has four new required keys,** `verdictOk`, `verdictWarning`, `verdictAlarm` and `walkHelpRows`, in English and German.
  - Migration: A wording written out in full adds them; one built on the shipped wording needs nothing.

### In 0.62.0

- **A limit outside the visible domain has no label,** on a zoomed x axis or a fixed y domain; a band's label stands in the middle of its visible part.
  - Migration: Widen the axis' `domain` where the label of a limit outside it was relied on.
- **A time axis over a single instant spans the minute around it** and labels it, instead of 2 ms without a tick.
  - Migration: Nothing.
- **The data table lists no row for a reading in time the calendar removed, or without an x,** and they no longer count towards thinning.
  - Migration: A test that counts the table's rows counts those that are drawn.
- **The spoken summary of a chart without data begins with the empty text:** `empty` where it is text, else the wording's.
  - Migration: A test that reads the summary reads that text first.

## `@umriss-ui/schedule`

### In 0.57.0

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### In 0.58.0

- **A dependency names its `predecessor` and `successor` (were `from` and `to`).**
  - Migration: Rename `from` to `predecessor` and `to` to `successor` on every dependency; the old names are read for this minor with a warning and removed in 1.0.0.
- **`Schedule`'s `label` is `barLabel`, and `ends` on `Schedule` and on a dependency is `endMarks`.**
  - Migration: Rename them; the old names work for this minor with a warning and are removed in 1.0.0.
- **The resolved appearance is `{ provisional, fixed, muted, open }`.**
  - Migration: Read `provisional` for `dashed` and `fixed` for `hatched`; the old two work for this minor and are removed in 1.0.0.

### In 0.61.0

- **Free blocked time is a target of its own.** A `ScheduleHit` and a `ScheduleTooltipTarget` can be `{ kind: "blocked", blocked }`; `onInteraction` reported the bare `"lane"` there, and the tooltip had nothing to say.
  - Migration: A `tooltip` function or a handler that tells the kinds apart handles `"blocked"` as well; return `null` for no tooltip.
- **The data table says more, and its shape follows the plan:** a "Group", "Follows" or "State" column where a row in view needs one, a row "Nothing in view" for a lane that is free, and rows for blocked time.
  - Migration: Nothing in code; a test that counts the table's columns or rows counts the new ones.

### In 0.62.0

- **An end that lies on a seam of the working calendar is the closing time.** A stretch of the end, by drag or by Alt+Shift+arrow, and a lead-out reported the next opening, so that no gesture could end work at closing time. A start still takes the opening.
  - Migration: A handler of `onIntent` that expected the next opening as `to` gets the closing time before it, and a `leadOut` shorter by the removed time.
- **Alt+←/→, Alt+Shift+←/→ and Alt+I/O step by the raster on the clock,** and across removed time to the next raster line. With a raster of a day under a working calendar one key jumped several days.
  - Migration: Nothing in code; a test that presses these keys under a calendar expects the next raster line.
- **Alt+↑/↓ passes over a lane that refuses** and proposes the next one that takes the work; where none does, the live region says why.
  - Migration: A `canMoveTo` or `onIntent` that relied on only the adjacent lane being asked is asked about the lanes behind it too.
- **The parts' changes are taken once per commit.** Lanes, groups and layers that render together are laid out once, after their effects; lane labels written as elements no longer rebuild the plan once per lane at every render.
  - Migration: A parent's `useLayoutEffect` that read the schedule right after changing its data sees the previous plan; read it in a `useEffect`.

### In 0.63.0

- **The tooltip no longer covers what it names:** it stands below the bar, above it where there is no room below, or beside it. It lies in the browser's top layer, placed in the window's coordinates.
  - Migration: Nothing, unless a style of your own positions `[data-schedule-tooltip]` inside the plot; it no longer applies.
- **A press or a context menu closes the tooltip** until the pointer or the keys next move to a target, so that it does not cover the menu or the popover your application opens.
  - Migration: Nothing, unless a test reads the tooltip after a click on the same bar.
- **A lane's or group's name that the header column cuts shows its whole text** by pointer, by key and by a held finger. The cut names of a schedule are one tab stop, walked by ArrowUp, ArrowDown, Home and End. The browser's own `title` is gone from the names.
  - Migration: Nothing, unless a test counts the tab stops or reads a name's `title`.

## `@umriss-ui/calculation`

### In 0.57.0

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### In 0.62.0

- **Float remainders are taken off every derived number:** `0.3 − 0.1 − 0.2` is 0 and divides as zero, and `0.1 + 0.2` stands on a bound of 0.3 instead of beyond it. Limits, targets and verdicts of such values change.
  - Migration: Nothing; a verdict that changes was raised by the remainder.

## `@umriss-ui/dashboard`

### In 0.57.0

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### In 0.58.0

- **`catalogue()` in `useDashboard`'s return is `openCatalogue()`.**
  - Migration: Call `openCatalogue()`; `catalogue()` works for this minor with a warning and is removed in 1.0.0. The prop `catalogue` of `Dashboard` stays.

### In 0.62.0

- **Typing into the built-in heading's field is one undo step,** not one a letter.
  - Migration: Nothing; an application's own `form` still makes one step per `change`.
- **With Alt, Ctrl or Meta an arrow, Home or End on a widget's head is the browser's** and no longer moves the widget.
  - Migration: Nothing, unless such a combination was documented to your users.
- **A draft that is open when `allowEdit` turns false keeps its bar until "Done" or "Cancel".** The bar went and the mode stayed, with Escape as the only way out.
  - Migration: An application that takes the permission away and wants the mode to end calls `cancel()` or `done()`.

## `@umriss-ui/alarms`

### In 0.57.0

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### In 0.58.0

- **`freshness` on `AlarmList` and `AlarmBanner` is `ages`.**
  - Migration: Pass `ages`; `freshness` works for this minor with a warning and is removed in 1.0.0.
- **`alarmModel`, `AlarmProjection`, `alarmColumns`, `ALARM_COLUMNS` and `DEFAULT_ORDER` are experimental.**
  - Migration: Nothing now; they may change in a minor.

## What looks different

Nothing warns for these, and no code changes; they are named so that a screenshot test is not a surprise.

- **`AlarmBanner` draws its border** (since `0.57.0`): it read a token that did not exist. The banner is two pixels
  taller, and what stands below it sits two pixels lower.
- **Spacing grows with the root font size** (since `0.58.0`): at a 16px root nothing moves; at another root the
  space scale, the icons, the buttons' paddings and the widths of modal, drawer and toast follow the text.
