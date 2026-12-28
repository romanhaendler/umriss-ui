# Changes to `@umriss-ui/table`

This document describes what changes for **callers** of the package: exports,
props, behaviour.

**The numbers** follow the rule of `@umriss-ui/core` and `@umriss-ui/charts`: the
middle digit rises when something is added, the last one when something is
repaired. The seven packages are released in step, and a rename keeps its old name
for one further minor, with a warning, before the minor after it removes the name
([the upgrade promise, ADR-0066](../../docs/adr/0066-one-number-peers-over-the-minor-a-rename-lives-one-minor.md)).
**Whatever changes existing behaviour stands under a heading "Changed" of its
own**, no matter which digit rose, with a `Migration:` line.

From 0.34.0 the packages share one number - five, six from 0.40.0, when the dashboard joined, and seven from 0.47.0, when alarms joined: they are released together, and a package without a change of its own still gets a heading for it.

**Names read forwards.** Where an entry describes a name that has since been
renamed, it is named here as it is called today; names that were removed stand
as they stood.

**Release candidates.** `0.2.0-rc.0` and `0.2.0-rc.1` were the two versions on
the registry, under the tag `next`. With `0.2.0` that is over:
`pnpm add @umriss-ui/table @umriss-ui/core` is the whole install line. `0.1.0`
was never published. Where an entry below names a `@umriss-ui/core` version, it
is one of the internal numbers from before core's first publication as `0.1.0`
(see core's changelog).

---

## 0.65.1 – Released in step with charts (Dec. 2026)

No change of its own; the number moves with charts, whose clicks right after new rows are no longer lost.

## 0.65.0 – A grid that edits like a spreadsheet (Dec. 2026)

### Added

- **`ExportSheet.totals`** hands the totals line to an export format of your own.

### Changed

- **Enter saves a cell and goes one row down,** Shift+Enter one up; on the last row it stays. A day chosen by Enter in the calendar does the same. In `editMode="row"` Enter still saves the row.
  - Migration: A test that expects the Active cell to stay after Enter looks one row further down.
- **Delete and Backspace empty the Active cell** and report it. Where `validate` refuses the empty value, or a select has no empty option, the editor opens instead.
  - Migration: `onCellEdit` can receive the empty value without an editor having been open: `""`, `null`, or `false` for a checkbox. Refuse it with `validate` where a cell must not be empty. A select that may be emptied lists `null` or `""` in `editOptions`.
- **A click opens the editor with the caret where the click was,** with nothing marked. Typing on the Active cell still replaces the value.
  - Migration: A test that clicks a cell and types over its value presses select-all first, or types without the click.
- **Text sorts by the numbers in it:** "item 9" before "item 10", in the rows, the groups and the list filter.
  - Migration: Give a column a `compare` of its own where the digit-by-digit order is meant; stored expectations of the order change.
- **Grouping by a column makes one "Blank" group** of empty and space-only texts.
  - Migration: A stored folded path of a space-only group no longer matches.
- **The Excel file has a bold head that stays, a bold totals line** under columns with an `aggregate`, and whole numbers of twelve digits and more in full – beyond fifteen as text.
  - Migration: A program that reads the workbook back skips the last line where a column has an `aggregate`.
- **"No entries" and "Nothing matches your filters" are one small, quiet line,** as in charts, schedule and alarm list.
  - Migration: Pass an `EmptyState` as `empty` for a titled message.
- **The filter and the row menus close on a Tab past their last control.**
  - Migration: Nothing.

### Fixed

- **Placeholder rows keep an edge under forced colours.**

## 0.64.0 – Editing, narrow frames and paper hold (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Added

- **A line under the head says why a Row draft waits,** with Save and Discard, while its row is on another page or hidden by sort, search or filter, or its invalid field is in a hidden column.
- **The column menu announces** a moved, hidden, shown, pinned or unpinned column.

### Changed

- **An edit of a row that a live update removes is no longer reported** through `onCellEdit` or `onRowSave`; what was typed never reaches the row that took its place.
  - Migration: Treat a removed row's edit as lost.
- **Typing -, +, . or , on a number opens the editor empty with that sign,** no longer appended to the value; a letter opens nothing.
  - Migration: Nothing; the callbacks are the same, without the wrong values.
- **A column header's name is its label alone,** and the filter button of a filtered column says so: "Filter Region, active".
  - Migration: A test that finds a header by a name containing "Filter", or an active filter's button by its exact name, uses the new names.
- **A spread of the hook's result leaves the deprecated `filter` out,** so that an application that never reads it gets no warning.
  - Migration: Read `t.conditions`; `t.filter` itself still works, with its warning.
- **At the first move of a resize every column takes the width it is drawn with,** so that the edge follows the pointer. The last `flex` column to the right goes on filling the frame; without one the table is as wide as its columns add up to. "Fit all columns" and `autoSizeColumns()` leave the last `flex` column its share where its content has room in it.
  - Migration: `onViewChange` reports a width for every shown column after a resize, not only for the resized one.
- **A row detail is as wide as the view** and scrolls inside itself where its content is wider. A footer no longer widens a column that has a width.
  - Migration: Give a detail's content no fixed width to have it fit.
- **On paper the columns give up their widths and cells wrap;** the totals stand once, after the last row, and a paged or virtualised table says which rows it printed.
  - Migration: Nothing, unless a print stylesheet relied on the repeated footer or the screen's widths.
- **`aggregate="worst"` on a verdict column shows, among equal verdicts, the reading farthest beyond its limit,** with none violated the one nearest to a limit. It showed the first of the current sort.
  - Migration: Nothing to change; the figure beside "worst" may differ from before.
- **In a verdict column the figures stand under each other,** with a true minus; the excess stands before the mark and the figure. The verdict word is the title of the mark, not of the whole value.
  - Migration: A test that reads the `title` from `[data-verdict]` reads it from the mark.
- **On a narrow table the first tick no longer moves the rows:** where the count and the bulk actions do not fit beside the library's own tools, they stand in their place until nothing is ticked. A control of yours, or a tool that has the focus, keeps its place.
  - Migration: Nothing.
- **Enter in `Search` no longer submits a form around the table.**
  - Migration: Submit from an `onKeyDown` of your own where that was wanted.
- **The list filter has one box per value it writes:** 10 and "10" are one choice, and so are empty and space-only texts, named "Blank". In server mode the request names every value of the box.
  - Migration: Nothing; a stored condition with either still matches.
- **A footer figure of your own without `aggregateLabel` is read as "Calculated",** and the empty search of a tree has no full stop.
  - Migration: Tests that look for the old words need the new ones.
- **Numbers sort before all texts in a mixed column,** whatever order the rows come in.
  - Migration: A `compare` of your own keeps another order.

### Fixed

**Editing in a grid**

- **Editors show the whole value they edit** in a narrow column.
- **A text a number editor cannot read is not reported as an emptied cell,** +5 gives 5, and a sign typed and deleted, or left alone, empties the value.
- **Keys work while a reload keeps the rows,** and act again after leaving the table and coming back or after `focusCell`, in a virtual table too. An edited row that is sorted out of a virtual window keeps the focus in its editor; F5, F12 and signs typed with AltGr or Option reach where they belong.
- **A time or date typed into a cell is reported on leaving it,** and so is a value typed back to what the editor opened with.
- **Walking towards a pinned column** leaves the active cell clear of it.

**Drawing**

- **In Safari a table with a sticky head no longer blanks the application** when a `Modal` or `Popover` opens it.
- **The lines between rows run on** past pinned columns, the actions, an edited cell and a selected row, with no seams at fractional screen scales. On a striped table every selected row looks selected and every row answers the pointer.
- **The footer is one line with an edge of its own,** ends a cut value in an ellipsis with its tip, and stays while rows reload.
- **An open detail stays in view** while the table scrolls sideways, lets a menu reach out of it, and leaves the stripes and the widths of a table inside it alone.
- **Under CSS `zoom` or `scale`** pinned columns meet, a dragged column follows the pointer and the tip of a cut value stands at its cell.
- **A number column keeps its side** while it loads or a search finds nothing.
- **A head with a width no longer cuts its label for a sort arrow that is not shown,** and a centred label stands over its values.
- **Funnel, box and chevron** keep their size without a CSS reset and grow with the reader's font size.
- **On a narrow table** the page steps are centred and wrap to two lines, and a toolbar that wraps starts where the search starts.
- **In Safari** focus rings and marks at the edge of a cell are whole.
- **In Safari a number column with a width** is exactly that wide; it was 3 px wider, a centred one 6 px.
- **Nothing shows through between two pinned columns** while the table scrolls sideways at a display scale of 125, 150 or 175 %.
- **The checkbox of a row** stands in the middle of its row; it stood up to 1.6 px low.
- **A page fitted to its frame holds every row that fits.** Where the table was a fraction of a pixel wide or its rows a fraction tall, a last row that fitted exactly was left out.

**Data and reports**

- **Sums and averages are written with the decimals of their cells,** without float noise.
- **Search and text filters find a letter** written composed or with a combining accent.
- **A stored view with a part of the wrong shape** no longer breaks the table; that part takes its default.
- **`onSelectionChange` comes once when a selected row is deleted,** also one that a search or a filter hides.
- **Every column of an exported XLSX has a width,** so that no date is a row of #. An export beyond Excel's limits says so in the wording's language.

**Announcements and paper**

- **A screen reader hears** the first page step, the offer to select all that match, a loading branch, the arrival of its rows, and the next try after a failure.
- **A virtualised table prints no blank sheets,** a long one inside a frame prints whole, and group lines and open details are not parted from their rows.

## 0.63.0 – The tip of a cut value can be pointed at (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Changed

- **The tip of a cut value stays while the pointer rests on it** (WCAG 1.4.13), as core's `Tooltip` does. It goes 150 ms after the pointer has left the cell and the tip, or with a click on it. By key it comes 100 ms after the focus, no longer at once.
  - Migration: Nothing, unless a test expects the tip there at once on focus, or gone at once when the pointer leaves the cell.
- **Escape hides the tip of a cut value and does nothing else:** the dialog or the panel the table stands in stays open, and the next Escape closes it.
  - Migration: A listener of your own for Escape does not hear the press that hides a tip.
- **A cut column name is a tab stop where the column can neither be sorted nor resized,** so that its tip can be reached by key.
  - Migration: Nothing, unless a test counts the tab stops.

### Fixed

- **In Safari a control that Tab reaches behind the sticky head or footer** is scrolled into view, as in the other browsers.
- **In server mode `setView` to a later page before the first answer** asks the server for that page once, without asking for another page in between, where the application sets `loading` until the answer is in or hands back `answers`. With neither, the table cannot tell that a request is still out and asks as before.
- **In server mode a page past the end falls back to page 1 when the first answer has no rows,** with `loading` or `answers`; the pager could stand at "Page 8 of 1".
- **A tree branch folded and opened again while its rows load** is no longer settled by the late answer to the first asking.
- **A cut column name shows its whole text by key** in `grid` mode and on a resizable column that is not sortable, and by pointer and key where the name of the time zone stands after it.
- **A cut value or column name that the focus scrolls into view** shows its whole text there; the scroll took the tip away.
- **A cut row name that is a button or a link** (`onCurrentRowChange`, `rowHref`) shows its whole text by pointer and by key.
- **A cut value in a table inside a `RowDetail`** shows one tip, not two on top of each other.

## 0.62.0 – The focus stays, and large tables are faster (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Added

- **Development says which id of a `defaultGrouping` is passed over, and why:** no column or group key carries it, its column says `groupable={false}` or cannot be grouped by, or it is a fourth level.

### Changed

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

### Fixed

- **The focus stays in the table when what had it goes:** "Reset", the last tag, a bulk action, a row action that removes its row, a filter whose column lost its values, a server's group that folds, the last step of the pager. It fell to the page, and the next Tab began at the top.
- **In `grid` mode** a day picked in a date cell gives the focus back to the cell, a cell with a link leaves the tab order when a click outside ends its edit, and a table that loads with a `ColumnGroup` has one tab stop, not two.
- **The view a table starts with is not reported through `onViewChange`** once its columns are there, and a page that only the grouped table has is kept.
- **A grouped page that begins inside a group** gives no `aria-rowindex` twice, and none beyond `aria-rowcount`.
- **A search in a tree that finds nothing while a branch is not loaded** keeps that branch in sight, instead of claiming "Nothing matches".
- **In a table too narrow for its pinned columns,** Tab through an open row draft no longer stops behind "Save" and "Discard".
- **A table that loads over groups that are all folded** keeps its counts and the pager's text.
- **A failed export says so** and leaves its button usable: an `exportRows` that throws at once, a format or an `onExport` that throws.
- **Rows from beyond a server's page keep their time of day** in an export and a copy.
- **In server mode, folds and a chosen group end with the grouping they were made under,** so that `onRequest` and a bulk action get no paths of an old one.
- **A row of a server's group that the page holds in part gives no "n of m",** nor does a group line where the server's groups run over several pages.
- **A poll in server mode leaves no width on the rows it keeps.**
- **Keys in a column's filter panel or in a popover a cell opened** no longer resize the column or move to another row.
- **A Row draft that a search, a condition or a sort took off the page** says to a screen reader why it is not left.
- **A row that Tab brings into view** no longer stops behind the sticky footer; in Safari it still can.
- **Stopping the last grouping level** from the grouping tag's menu keeps the focus in the page.
- **Another `aggregate` function reaches the group lines,** not the footer alone.
- **Two infinite values are sorted by the next level.**
- **A view's `sort: []` stays** when another column it names has gone.
- **XLSX: a date before 1900 is written as ISO text** (the year 1 was 1901), and text such as `_x0041_` stays as written.
- **Faster with many rows:** scrolling a virtual grid or tree, a date range beside a search, opening a range or text filter, ticking a group, rendering with a large selection, `scrollToRow` in grouped pages, and a row added to a table as tall as its rows.
- **The packaged `docs/llms-full.md` is a third smaller:** it names a type once and links each repetition to it.

## 0.61.0 – A grouping the application fixes (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Changed

- **`groupable={false}` together with `defaultGrouping` fixes the grouping.** The table stands grouped as the application said, and the user can fold the groups but neither remove nor change the grouping: no "Grouped by" tag, no entry in the column menu, and no toolbar that is there only for the tag. The column menu offers "Unfold all" and "Fold all" instead. A grouping from a view or `setGrouping` is passed over, `setGrouping` with a development warning. Until now `groupable={false}` passed over `defaultGrouping` too.
  - Migration: Leave `defaultGrouping` out where a table that sets both should stay ungrouped.

### Fixed

- **An editor stands on its column's side.** In a column with `align` the field, the select and the checkbox stood at the start, wherever the value had stood. An editor of your own is left alone.
- **The excess over a limit never reads "+0".** Where the column's format would round it to zero it has one significant digit, "+0.04".

## 0.60.0 – A row header's button fills its cell, and a shortfall has a minus (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Fixed

- **The current row's button shows its value in a column with `flex`.** In 0.59.0 it collapsed to nothing. It now fills the cell, as the link of `rowHref` does, and `align` places its value; so it does beside a tree's fold.
- **A `VerdictColumn` writes a value below a lower limit with a minus,** `−15` instead of `+15`, and one above an upper limit with a plus. The sign comes from the limit's side alone: a `format` with `signDisplay` adds no second one.
- **A column with `width` is that wide in every case.** A first or last column whose row header is a button or a link grew by 4 px, a tree column by its fold and indent.

## 0.59.0 – A row leads to a page, a limit per row, and a flex column that keeps its width (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Added

- **`rowHref` on `Table` makes a row lead to a page of its own (ADR-0084).** The row header holds a real link - one tab stop, named by the row, its address there to copy - and a click anywhere else in the row follows it, outside the row's controls and not at the end of a text selection; Ctrl, Cmd or Shift with a click and the middle button open a new tab. `undefined` leaves a row plain, and so does a row header that is hidden or grouped by. `renderRowLink` hands the link to a client-side router (type `RowLinkProps`). `currentRow` stays the way for views on one screen that follow a row.
- **`limits` and `format` of a `VerdictColumn` also take a function of the row,** for a table whose rows are different measures. A row whose `limits` gives `undefined` has no rule: its value stands alone, it sorts last by verdict and `aggregate="worst"` leaves it out. The function is held by its source text, as an inline `value` is: one that reads a changed outer variable reads as unchanged - carry the variable in the row, or give the column a `key` that changes with it.
- **`absent` on a column says what stands in place of an absent value** - a node or a function of the row; where it gives nothing, the muted dash stays. Presentation only: the value is still absent in sort, filters, search, totals, groups, copy and export.
- **`firstSort="desc"` on a column makes its first sort descending,** for counts, costs and durations; the next one turns it. `VerdictColumn` takes it too.

### Changed

- **A column with `flex` is no longer held open by its values.** They use its whole width - they were cut at 20rem - and give way to its `minWidth`; without one the label is the least width.
  - Migration: Give a flex column the `minWidth` its values need, where a narrow window now cuts them.
- **In a right-aligned head the sort arrow and the rank stand before the label, and the label ends where the values end.** The hidden arrow's slot held the label off their edge. A column with a filter keeps its funnel at the edge, and the label before it.
  - Migration: Nothing in code; a screenshot test sees the labels of right-aligned columns move by the arrow's width.

### Fixed

- **`flex` and `minWidth` on a `VerdictColumn` take effect;** the types offered both and the column passed neither on.
- **A `VerdictColumn` follows `limits` and `sortBy` that change after the first render.** It went on reading the first ones.
- **The docs name what shares a stretched `Card` with a table:** a pager's note or a caption beneath a table with `maxHeight="fill"` needs a body that is a flex column, or one plain element around both; the README and an example show it.

## 0.58.3 – The page size's list shows its sizes whole (Dec. 2026)

### Fixed

- **The list of page sizes shows the chosen size whole beside its check**, through core's `Select`.
- **A sort button ends where its filter button begins.** Its hit area and its focus ring reached up to 8 px into it; nothing else moves.

## 0.58.2 – A search that leaves few rows leaves no scrollbar (Dec. 2026)

### Fixed

- **A paged table scrolls only while its rows do not fit.** A page keeps its height when a search, a condition or a short last page leaves few rows or none, so that the pager stands still; under a `maxHeight`, or with a page size chosen by the reader or the view in a frame of definite height, that blank height reached past the scroll area, and a scrollbar stayed over nothing. It now ends at the area's edge: the pager and the totals footer stand where they stood, and rows that do not fit still scroll.

## 0.58.1 – After a re-sort the focus in a grid follows its row (Nov. 2026)

### Added

- **`API.md` prints every function's signature and the members of every record type with their types** (a closing section "Types in full"), so that a caller reads what a function takes and what a record's fields are without opening the source.

### Fixed

- **In a `grid` table that is `virtual`, the focus follows its row after the rows re-sort,** by the row's key into the same column, and the cell is scrolled into view. It landed on an unrelated row, in Chromium out of view. A row the reader scrolled away, and a row that is gone, keep what they did.

## 0.58.0 – The candidate for 1.0: `conditions`, `GroupKey`, one way to pin and one way to export (Nov. 2026)

This is the last minor before `1.0.0`, and the surface is frozen with it. Every old name below works for this minor, warns once in development, and is removed in `1.0.0`; nothing else will differ between the two.

### Added

- **The README states the three kinds of state an application can hold.**

### Changed

- **`t.filter` is `t.conditions`**, `t.foldAll` and `t.unfoldAll` are `t.foldAllGroups` and `t.unfoldAllGroups`, `GroupBy` (with `GroupByBase` and `GroupByComponent`) is `GroupKey`, `pin` on `RowActions` is `pinned`, and the model's input `filter` is `preFilter`.
  - Migration: Use the new names; the old ones work for this minor with a warning and are removed in 1.0.0.
- **`stickyRowHeader` and `t.asCsv()` are deprecated.**
  - Migration: Put `pin="start"` on the row-header column and call `t.exportAs(csv)`; both old forms work for this minor with a warning and are removed in 1.0.0.
- **`Table<Z, S, Key>` and `ActionProps<Z, S, Key>` are `Table<Z, Key, S>` and `ActionProps<Z, Key, S>`.**
  - Migration: Swap the second and third type argument (`Table<Row, false, number>` becomes `Table<Row, number>`).
- **`CellEdit.value`**, `RowSave.changes` and `RowAdd.values` are typed `string | number | boolean | Date | null` (were `unknown`).
  - Migration: Code that assigned them to another type narrows or casts.
- **The pure model (`tableModel`**, `TableProjection`, `TableInput`, `TreeInput`, `ModelColumn`, `AggregateColumn`, `AggregateKind`, `GroupLevel`, `RowGroup`, `Line`) is experimental; a model column's unset `searchable` follows the column (text is searched); `OwnAggregate` is `AggregateFunction`.
  - Migration: Nothing in a table built with `useTable`; a direct caller of `tableModel` says `searchable: false` on a text column it does not want searched.

## 0.57.0 – `API.md` lists the props of `Table`, `Column` and `Action`; three examples (Nov. 2026)

### Added

- **`API.md` lists the whole surface:** the props of `Table`, `Column`, `VerdictColumn`, `GroupBy`, `RowDetail`, `RowActions` and `Action` under `useTable`, `exportAs`, the members of `TableRef`, and the whole signature of the bulk action's `onSelect`. What is marked `@experimental` will stand under a heading of its own, and a deprecated member last in its table.
- **Examples** for a list filter set through `initialView`, a filter on a boolean column, and `Search`'s `onValueChange`.

### Changed

- **The properties the table sets on itself for pinning and header levels are named `--_table-*`** (were `--u-table-*` and `--u-header-level`); they carried the tokens' prefix and were never tokens.
  - Migration: nothing, unless a stylesheet of your own read them.
- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### Fixed

- **The browser floors are the ones the source needs: Chrome 125, Firefox 121, Safari 17.5.** The documents named Chrome 123 and Firefox 120, though `round()` and `:has()` were in use; nothing changes in a browser. A test now derives the three numbers from the source. A build that pins `cssTarget` or `browserslist` to `chrome123` or `firefox120` raises them to `chrome125` and `firefox121`.
- **`API.md` states `resizable`'s default,** and `TableView`'s doc comments name the folded groups, the open branches and the row filters' conditions.

## 0.56.0 – A column says where its values stand (Nov. 2026)

### Added

- **`align` on every column**, `VerdictColumn` and presets made with `column()` included: `"start"`, `"center"` or `"end"` sets the side of the whole column - the head label with its arrow, rank and funnel, the values, the footer, the aggregates in group lines and the loading rows - so a column of short codes, states or check marks stands centred under its label. It decides the side alone: `numeric`, given or decided by the first value, keeps deciding the figures, so `numeric align="center"` is tabular figures, centred, and `align="end"` on text is ordinary type, flush right. A centred head is centred as one group of label, arrow slot and funnel; a value or label wider than its column is cut at the end, as everywhere. Without `align` a table stands as before, and an export writes nothing of it.

## 0.55.1 – Every head stands whole, and lines up with its column (Nov. 2026)

### Changed

- **A right-aligned head keeps its sort arrow in its own slot.** In a `numeric` column, or any column of figures such as a time, the arrow no longer hangs past the label into the cell's padding: shown or hidden, it takes its place as in a left-aligned head, so it is whole beside the next head and at the table's edge, never under the filter funnel, and sorting, a second sort level or a hover moves nothing in the head. The whole head - label, rank, arrow, funnel - ends where the figures end; an unsorted head's label therefore stands in from its figures by the arrow's slot.
  - Migration: nothing to change. A column of figures needs room for the arrow's slot beside its label; a sized column narrower than that is raised to it, and its label gives way with an ellipsis. Look at layouts that sized a numeric column exactly to its label.

### Fixed

- **A head's sort button stays inside its cell**, the first and the last head included: its focus ring no longer reaches 4 px into the neighbouring heads, and a click near a boundary sorts the column it lands on.
- **A `ColumnGroup`'s label stands in the centre of its cell**, also in the first and the last group, which stood 2 px off.
- **A `ColumnGroup`'s rule is one even line** from the group head through the head and the body to the footer at any browser zoom or display scale - before, one row drew it one device pixel wide and another two lighter ones - and beside a pinned column too; a printed table keeps it.

## 0.55.0 – Released in step with core (Nov. 2026)

No change of its own; the number moves with core, which adds `ColorPicker` and makes its dark theme lighter.

## 0.54.0 – Search finds what a cell shows, editing holds up in big and tree tables (Nov. 2026)

### Added

- **`ModelColumn.searchValue`**, the text a search matches beside the sort value; a searchable date, number or boolean column fills it with the cell's text in the formats' notation.

### Fixed

- **Searching a date, number or boolean column** finds what the cells show ("2026", "1,234", "yes") and no longer matches epoch milliseconds or 1/0; a search keystroke does not format every cell again.
- **Big tables stay responsive:** a closed filter funnel no longer recomputes its values on every update, a page-size change in a grouped table is instant, Tab in grid editing no longer lags, and typing into a cell editor of a large grid no longer slows down with the number of rows.
- **A child row of a tree table** can be edited again without the editor closing at once.
- **A cell being edited** is no longer reported or dropped when the table starts loading, a row draft is no longer saved when a live update moves its row to another page, and the pager no longer leaves an open Row draft.
- **Ctrl+C on a day cell** copies the day in the plant's time zone, as the row copy and the exports do, not the previous day's UTC timestamp.
- **The list filter's popover** no longer flashes empty while it closes.

## 0.53.0 – Released in step with core (Nov. 2026)

No change of its own; the number moves with core, which removes a field's deprecated `onChange(value)` (ADR-0081).

## 0.52.0 – Server mode with groups, a printed table, announcements for a screen reader, keys that can be numbers (Oct. 2026)

### Added

- **Server mode groups**: `request.grouping` and `request.folded`, the answer's groups (`ServerGroup`), `groupPath()`, `matchCount` while the request is grouped, a group's box chooses the group and a bulk action receives `AllMatching.group`; a server-mode example with groups and "Fill a pane from a server".
- **Lazy branches**: `childRows` may return `null` for a branch whose children are not loaded, and `onBranchOpen(key, row)` is called when it opens; a returned promise shows a loading line, a rejection its message with "Try again".
- **Print styles**: the table prints its rows without toolbar, pager, selection, row actions and scroll box, and repeats its head on each sheet; a paged or fitted table prints the page shown, a virtualised one its rendered rows.
- **Announcements and names**: a sort, a folded or opened group, a refused cell edit and a finished export are announced to a screen reader in the wording's language; the match count carries its noun for a screen reader; a table without `aria-label` or `aria-labelledby` warns once in development.
- `Action` takes `disabled` and `hidden`, per row; `edit="dateTime"` and `edit="boolean"` for a column's cell editor; with `stickyHeader` the totals footer sticks to the bottom; `onSelectionChange` gets every key held as a second argument and Ctrl/Cmd+A selects all rows in grid mode.
- **Export**: `ExportSheet` columns may carry `day`; DEV warnings for an unexportable object column and a column without label; a mixed column is exported when any row has a writable value. In grid mode ArrowUp from the head reaches the column-group row, and Cmd+Arrow and Cmd+Home/End move to the grid's edges on macOS. A DEV warning for a numeric column or aggregate that meets a string value. `API.md` ships in the package.

### Changed

- **`TableRequest` carries `grouping` and `folded`**, required (empty when not grouped); the three "passed over in server mode" warnings for grouping and `groupable` are gone.
  - Migration: a server that builds a `TableRequest` itself (a test, a mock) adds `grouping: []` and `folded: []`; a server that ignores groups changes nothing.
- **`onSelectionChange(keys, all)`**: `keys` are the visible selected rows, `all` every held key; a row that leaves `rows` leaves the selection (not while `loading`), and `selection.count` no longer counts rows a search hides.
  - Migration: read `all` for every held key (hidden by search or a condition included) where you used `keys` as the whole selection.
- **The match count carries its noun as text** ("43 of 1,204 entries") and the text filter's two terms are groups named "Term 1" and "Term 2"; the scroll frame is focusable (`tabIndex=-1`).
  - Migration: a test that read the count as "43 of 1,204" or found the terms by another name adjusts; core's `filteredOfTotal` takes the row count as third argument if you override it.
- **`rowKey` may return a number**; `Table`, `TableProps`, `TableOptions`, `TableSnapshot`, `CellEdit`, `RowSave`, `RowDelete`, `ActionProps` and `AllMatching` take an optional `Key` type (default `string`); `RowKey` is exported.
  - Migration: nothing changes for string keys.
- **A Date column without `format` shows only the day** when every value is local midnight; a date column's CSV and XLSX export follows the column's format.
  - Migration: set `format` to keep the time of day on a column of midnights.
- **A fitted page refits when the frame grows or shrinks** while focus is in the grid; the focused row stays on the page and keeps focus; the pager's page text takes the type of its neighbours instead of the monospace face; a focused virtual row draws its ring in `--u-focus-row-color`.
  - Migration: nothing to change; a screenshot test of the pager or a focused virtual row differs.
- **Cell editors, filters and toolbar controls use core's `onValueChange` and `onCheckedChange`.**
  - Migration: nothing changes for a caller; the demos raise no deprecation warning.

### Fixed

- **Selection**: kept while the table is `loading`; a row removed from `rows` is not selected again when its id returns; in server mode a chosen group shows its rows ticked and takes unticked rows as exceptions; Ctrl/Cmd+C copies the selected rows after a click on a cell; "select all" in a fitted server page changes neither the page size nor the ticked row and sends no request.
- **Server paging**: fold all keeps the folds of groups on other pages; a fitted page keeps its anchor by lines while grouped; `rowCount: 0` after an answer is page 1 of 1; a page clamped because rows shrank is written back; a loading table shows no "0" count and no "Page 1 of 1"; the pager's status region follows a shrink of the data; the `answers` warning no longer fires for the placeholder answer; a paged table in a Modal no longer loops in WebKit.
- **Columns**: "Fit all columns" and the grip's double-click no longer widen a fitted column by a pixel each time and shrink columns that have a width or flex; a flex column with flex 0 gets no NaN width; dragging cannot go below `minWidth` and Escape cancels a resize; the columns keep their widths when a search empties the table; a numeric header sits flush with its figures; the sort button's focus ring is drawn inside it.
- **Editing**: `edit="date"` on a date-time column keeps the time of day; a click that opens an editor selects the value; an edit whose row a live update removes is reported and the focus moves to the neighbouring cell; the focus of a row leaving a virtual window moves to the cell now at its place; Ctrl+Home in a virtual grid scrolls to the top; Space on a grid header no longer scrolls the area.
- **Export**: a grouped table's `asCsv`/`exportAs`/`selectionAsText` write the rows in the groups' order; the CSV writes NaN and the infinities as empty and numbers in plain notation; `selectionAsText` of a tree carries the level column; `filename` is reduced to a safe file name.
- **Other**: ISO week numbers around New Year; a cleared sort survives view -> initialView with `defaultSort`; a text condition with `join` undefined is valid and a range with an open bound keeps infinite values; `editOptions` that is not an array warns instead of crashing; a disabled row action is dimmed at rest and does not light up on hover; aria: `aria-colcount` on the grid, `aria-rowindex` on a new-row draft, a tree row header named without its fold's label, blank column-group cells are not gridcells, draft and editor message popovers take no dialog role; the last table to unmount takes the announcer's region with it.

## 0.51.0 – A page is what its frame holds: a table fills its pane, the pager says the range (Oct. 2026)

### Changed

- **In a parent of definite height a table is exactly as tall as the parent, with no prop** - with no rows, five or a hundred: the toolbar on top, the pager at the bottom edge, the surface under the last row blank and unlined. It asks of its parent only the height of its held page, never its rows, so beside a taller neighbour it fills the row and the row shrinks back with the neighbour (ADR-0080; ADR-0050 amended). A parent whose height comes from the table itself, and a printout, see the table as tall as its page.
  - Migration: to keep the old look, give the table `maxHeight` or put it in a parent without a definite height. A fixed-height Card whose body is smaller than the table needs `min-height: 0` on its body.
- **With a Pagination in such a frame the page is what the frame holds** (a **Fitted page**): as many whole lines as fit between the head and the pager - group headers and the totals footer counted, at least one, no row cut and no scrollbar. `pageSize` is the page in flow and the start value before the first measurement; `snapshot.pageSize` is the page held now (ADR-0042 amended).
  - Migration: nothing for tables in flow or with `maxHeight`; in a pane of fixed height drop a `pageSize` tuned to the pane.
- **A page-size change keeps the row the user looks at**: `setPageSize`, a chosen size, a frame resize or a density change re-cut the pages so that the focused row - else the current row, else the top row - stays on the page, instead of going back to page one. A frame resize waits until the size has settled and while focus is in the rows; a search, a filter and a sort still go back to page one.
  - Migration: call `setPage(1)` after `setPageSize` where page one was wanted.
- **The pager says the range and steps by glyphs**: "13–24 of 120" where it said the entry count, beside "Page 2 of 10"; its steps are four icon buttons - first, previous, the page, next, last - named in a tooltip, and it stays visible with one page.
  - Migration: find the steps by their accessible names ("Previous page", "Next page") instead of the text "Back"/"Next"; the entry count is no longer in the pager.
- **A page size picked in a filled frame wins** over the fitted page and is kept in the view; "Fit" is never written to the view, and a frame resize under "Fit" fires no `onViewChange`.
  - Migration: none; pass no `pageSize` in `initialView` to keep fitting.
- **Server mode in a filled frame asks for the fitted page**: the first request waits for the first measurement and carries it, a resize sends one request after 300 ms of rest, and meanwhile the rows that stay stand and new slots show placeholders (ADR-0072 amended).
  - Migration: none for a server that answers the `pageSize` the request names; one that assumed the option's size now receives the fitted one.

### Added

- **`framed`** on what `useTable` returns and on the snapshot: whether the table fills a parent of definite height - for example to offer "View all" in a dashboard widget.
- **"Fit" in the page-size selector**, first and preselected in a filled frame; `setPageSize("fit")` goes back to it.
- **Steps to the first and the last page** in `Pagination`; in server mode "last page" is one request for that page.
- **A paged table tells a screen reader where a row stands**: `aria-rowcount` and `aria-rowindex` count the whole set, so a row on page 2 is "row 14 of 121"; paging announces the new range in a polite status message, a resize nothing.
- **A development warning** when fewer than three lines fit a table's frame.

## 0.50.0 – Straightened: dialogs focus without React's internals, tables work per change, the edges 0.49.0 left (Oct. 2026)

### Changed

- **A search or a column condition that narrows a virtual table scrolls it back to its top**, so the first matches are in view; a row set that shrinks for another reason (a live feed) keeps its clamped position.
  - Migration: nothing to change; a narrowed table opens at its top.

### Fixed

- **A header with a width shows its label whole when it fits**, such as "Budget (days)" at 130 px; a column narrower than its label still ends in an ellipsis with the full name.
- **Flex columns are fitted per change, not per render**: when the columns, their widths, order or pins, the rows or the scroll area's width change; a scroll frame of a virtual table measures nothing.
- **`onSelectionChange` no longer serialises the selection on every render**: a change is detected from the selection's identity, so an unchanged 50,000-key selection costs nothing.

## 0.49.0 – The second shakedown: lists that shrink, a flood that scrolls, five things the table lacked (Oct. 2026)

### Changed

- **Under `touch-scale.css` the toolbar, pagination and row actions are 44 px** with core's `sm` controls.
  - Migration: to keep them at 26 px under the opt-in, set `--u-control-height-sm` after the import (see core's changelog).

### Added

- **`ColumnGroup`**: a label in a second head row over the columns it wraps (`scope="colgroup"`), with a rule at each group boundary; hiding, resizing, flex and pinning stay per column, reordering keeps a column in its group, a group split by pinning shows its label over each part, and exports write "Q1 · Jan".
- **`filter="text"`**: contains, does not contain, starts with, ends with, equals, is empty; up to two terms joined by AND or OR, without regard to case; the condition is JSON in the view, a chip, and part of a server request (`TextCondition`, `TextTerm`, `TextOperator`).
- **`onSelectionChange(keys)`** on `useTable`, called from an effect after each change of the selection - never during render or at mount - with the table's own or a handed-in selection.
- **`flex` and `minWidth` on a column**: columns share the width the fixed ones leave; a hand resize stores a pixel width and ends the flex. **"Fit all columns"** in the column menu and **`autoSizeColumns()`** on the hook size every column to its content.
- In development, a column whose field no row of the first page has warns once, naming the field.
- A recipe for undo and redo over `onCellEdit` (README, Edits page); the API is unchanged.
- The README and capabilities say that dev mode is about ten times slower than the production figures.

### Fixed

- **A virtual table scrolled to the end** shows rows and a matching scroll height after a search narrows it.
- **`useTable` without `rowKey`, or with a string**, warns "rowKey must be a function (row) => string" and shows no rows instead of throwing.
- **README links resolve on npm**: links to files the package does not ship point to the repository on GitHub.

## 0.48.0 – Released in step with core (Oct. 2026)

No change of its own; the number moves with core's touch scale, now an opt-in (ADR-0079): a `md` control of core stays 32 px under a finger unless the application imports `@umriss-ui/core/touch-scale.css`.

## 0.47.1 – Exports that hostile text cannot turn into a formula or a broken file (Oct. 2026)

### Fixed

- **A CSV text that starts with whitespace and then `=`, `+`, `-` or `@`** - spaces, a non-breaking space - is written with the leading apostrophe too, in a cell and in a column label, so a spreadsheet that trims the whitespace does not run it as a formula.
- **The XLSX sheet name** (`wording.exportSheetName`) drops control characters, lone surrogates, U+FFFE and U+FFFF, which made the workbook unreadable, and a name cut at 31 characters keeps no half of an emoji.

## 0.47.0 – The alarm package's table, seconds, and a selection a grid announces (Oct. 2026)

### Added

- **`tableModel`**, the table's pipeline as a pure function - filter, sort, page over rows and model columns; the types `TableProjection` and `Line` join the main entry.
- **`format="timeWithSeconds"` and `format="dateTimeWithSeconds"`** write a point in time with its seconds, in the cell, the list filter, the group line and the aggregate, in the formats' own notation (German included). The CSV and the XLSX keep the timestamp.
- **A grid with `selectable` announces its selection:** the grid carries `aria-multiselectable` and every body row `aria-selected`; a click on a box, Space on a row and "select all" announce the count ("3 selected"). A selection changed from outside is not announced; a native table keeps its checkboxes as the carrier.

### Changed

- **The peer range on core moves to `^0.47.0`.**
  - Migration: install the 0.47 version of `@umriss-ui/core` beside it.

## 0.46.0 – Row ranges, a column drag, and a view that survives JSON (Oct. 2026)

### Added

- **Shift+click or Shift+Space on a row's checkbox, and Shift+Space on a cell in grid mode, tick or clear a range** - the rows from the one toggled last to the one chosen, in the order shown and across pages; a Shift press in the selection column marks no text.
- **A ColumnMenu entry is dragged by a grip at its start** with a mouse, a pen or a finger; the move buttons stay the keyboard's route.
- **`aggregateLabel` names an `aggregate` function of one's own** on a column or a `VerdictColumn`: the footer shows it before the value and a screen reader reads it; a group header shows no word, and a built-in kind keeps its own.
- **The demo:** a head below an app bar on the Width and pinning page, and a Conditional formatting page - a bar, a colour scale, an icon and a verdict in a column. ADR-0032 names a rule set, a sticky-head offset, a drag on the header and a built-in median and standard deviation as never, each with its *Instead*.

### Changed

- **`TableSelection` gains the required member `set(ids, selected)`**, which `useTableSelection` builds.
  - Migration: a hand-built `TableSelection` adds `set`, which gives every key in `ids` the state `selected` in one update (in "all that match" it moves the keys in or out of `except`); nothing else changes.
- **The peer range on core moves to `^0.46.0`.**
  - Migration: install the 0.46 version of `@umriss-ui/core` beside it.

### Fixed

- **A view stored as JSON and handed back to `initialView` or `setView` keeps its date conditions** - `t.view` holds `Date`s again and the same rows are filtered. A condition `setFilter` gives is taken as given.
- **Tabbing from a condition tag to the button in it moves the focus ring** from outside the tag to inside it; before, the ring did not change.

## 0.45.0 – A table in the plant's time (Oct. 2026)

### Added

- **The table follows the time zone named in core's formats** (ADR-0076): cells, day, week, month and year groups, the date filter's days and the aggregate's year are the zone's, and the head of a `"date"`, `"time"` or `"dateTime"` column names the zone where the reader's own is another. A date editor opens on the zone's day and commits its midnight.
- **The exports write the zone's wall clock:** the XLSX shows the times and days the screen shows, the CSV and the copy write a column of the zone's midnights as days, and other instants stay ISO. `ExportContext.wallClock` hands a custom format the zone's wall-clock fields of an instant.

### Changed

- **The row-actions trigger draws core's `MoreGlyph`** instead of the text "⋯"; its name and size stay.
  - Migration: none for the trigger; a caller that styled it by its text styles the svg instead.
- **The peer range on core moves to `^0.45.0`.**
  - Migration: install the 0.45 version of `@umriss-ui/core` beside it.

## 0.44.0 – A server that answers late, and an Excel file (Oct. 2026)

### Added

- **Server mode, answered** (ADR-0072): `answers` names the request the rows answer, so a late answer leaves the table loading, and the snapshot carries `request`; `error` shows in place of the rows with Try again, which reports the current request again; `selection.allMatching`, `except` and `selectMatching` stand for all that match, offered as "Select all N that match" on a ticked page and counted by the toolbar as `rowCount` less the exceptions; `exportRows(request)` lets Export write every match in the visible columns (busy and announced while it runs, a rejection shown beside it); `totals` shows the server's sums over every match in the footer, a skeleton while busy, each cell reading "All matches".
- **Excel through `@umriss-ui/table/xlsx`** (ADR-0073): a writer of the library's own - stored ZIP, typed cells, dates as local serials, limits that throw - in a second entry of under 4 kB gzipped that the main entry does not contain, with no runtime dependency. An export format is a value handed to `Export`: `format` and `label`; `csv` is one, `snapshot.exportAs(format)` writes any; the `ExportFormat`, `ExportSheet` and `ExportContext` types are exported.
- **Development warnings,** once each: a column's `value`, `sortValue`, `groupValue` or the `rowKey` held for its source text that reads a changed outer value (the first 1,000 rows are probed; the way out is the value in the rows or a `key` on the column); a `pageSize` with no `Pagination`; `Toolbar`, `Search`, `ColumnMenu`, `Export` or `Pagination` in no table and without `of`; a virtual table that renders every row in a scroll area taller than the viewport (it needs `maxHeight` or a parent of definite height); a date format over a column without points in time and a number format over a column without numbers; rows that are not an array, which read as none, with the warning naming what arrived.

### Changed

- **In server mode a bulk action's `onSelect` receives `Z[] | AllMatching`** (`{ request, except }`) while all that match are selected; an automatic table's receives `Z[]` (was `readonly Z[]`).
  - Migration: handle the second shape - `Array.isArray` tells the array; the `'except'` key tells `AllMatching`.
- **`TableSelection` gains `allMatching`, `except` and `selectMatching`, all required.** In server mode a new search or condition clears the selection's keys and `allMatching`.
  - Migration: a hand-built `TableSelection` adds the three.
- **In server mode a typed search is reported after a pause of 300 ms** instead of one request per letter; Enter, an empty field, `setSearch` and any other change report at once. The field, `t.search` and the view still take each letter at once.
  - Migration: nothing to change; a test that typed and expected a request per letter commits with Enter or waits.
- **A column of days exports as its local day, `YYYY-MM-DD`,** in the CSV and the copy (ADR-0061, amended); other points in time stay ISO text.
  - Migration: nothing to change; a test or a reader of the file that expected an ISO instant for a day column reads the day.
- **`ariaLabel` on `Table` is removed;** 0.43.0 renamed it `aria-label`.
  - Migration: write `aria-label` (TypeScript flags every use of `ariaLabel`).
- **The peer range on core moves to `^0.44.0`.**
  - Migration: install the 0.44 version of `@umriss-ui/core` beside it.

## 0.43.0 – A current row, and a table that stays in its frame (Oct. 2026)

### Added

- **A current row** (ADR-0071): `currentRow` marks the row the application holds and `onCurrentRowChange(key, row)` reports every choice, also of the row already current. A click on a body row outside its controls chooses it; in a native table the row header's content becomes a button, one tab stop per row; in grid mode Enter on a plain cell chooses its row. The row carries `aria-current="true"` and an accent bar at its inline start, which holds in forced colours. A current row set from outside comes into view - its page, the virtual window or the scroll - without moving the focus. Without a row header the development build warns once. The selection and the Active cell are untouched by it.
- **`useTable` returns `scrollToRow(key)` and `focusCell(key, column)`.** The first brings a row into view - its page (also in a grouped table), the window of a virtual table or the scroll; the second, in grid mode, also makes the cell the Active cell and focuses it. Both return `false` and change nothing for a key the table does not have, a row a search, condition or `preFilter` hides, a row in a folded group or branch, or a table not mounted.
- **A column's `format` takes Intl's options** (ADR-0069): `format={{ useGrouping: false }}` writes a year as 2024 in the cell, the filters and the group line, `format={{ style: "currency", currency: "EUR" }}` writes money. `NumberFormat` is core's shape, and the range filter drops grouping where the column does.
- **The search field tells the on-screen keyboard what Enter does** (`enterkeyhint`) and turns the browser's autocomplete off; a caller's own value wins.

### Changed

- **A table in a parent of definite height stays within it** (ADR-0050, amended): its frame is at most the parent's height, the toolbar and pager stay in view, and the scroll area takes what they leave - a virtual table renders a window instead of every row. In a parent without a definite height nothing changes.
  - Migration: nothing to change; a table that used to overflow a sized pane or widget now scrolls inside it. A wrapper of your own between the two passes the height on with `height: 100%`.
- **`Table` is a composite root** (ADR-0068): `ref`, `className`, `style`, `id` and `data-*` reach the frame `<div>`; `aria-label`, `aria-labelledby` and `aria-describedby` reach the `<table>`. `Toolbar`, `Pagination`, `Export` and `ColumnMenu` take the attributes and the ref of the element they render, and `Search` takes an `Input`'s props.
  - Migration: nothing to change for a class or a style; a ref now receives the frame `<div>`.
- **`ariaLabel` on `Table` is renamed `aria-label`.** `ariaLabel` stays as a deprecated alias and warns once in development; 0.44.0 removes it.
  - Migration: write `aria-label`.
- **Under a finger no target is smaller than 24 px** (ADR-0070): the fold, the expander, the filter key and the row-header button take an invisible pad; the grouping and condition keys grow to 24 px, and their tags with them.
  - Migration: nothing to change; under touch the grouping and condition tags stand taller. Row heights are untouched.
- **A number that rounds to zero no longer reads "-0".**
  - Migration: nothing to change; a test that expected "-0" reads "0".
- **The peer range on core moves to `^0.43.0`.**
  - Migration: install the 0.43 version of `@umriss-ui/core` beside it.

## 0.42.0 – Columns from the data keep their numbers (Oct. 2026)

### Added

- **An example builds a matrix with row and column totals from the data:** one computed column per year, `key` by the year, the row total as a field of the row and every total from `aggregate`. The "pivot" line on the first page points at it (ADR-0032, amended).
- **Loadable in Vitest and Jest** with core's lines: the `.` entry carries a `default` condition, the README's "Testing" section points at core's, and the release check runs a test of a sorted column under both runners.
- **The head and the grouping heading read core's `--u-transform-caps`.**
- **TypeScript 5.4 or newer**, stated in the Install section (the declarations use `NoInfer`); the release check compiles a strict consumer under 5.4 as well as the current TypeScript.

### Changed

- **The peer range on core covers the minor: `^0.42.0`.** It named the exact patch before (`^0.41.1`), so npm refused an install beside an earlier patch of core with `ERESOLVE`; the six packages move under one number and a minor moves the range (ADR-0066).
  - Migration: nothing to change; any `@umriss-ui/core` 0.42 patch satisfies the peer.
- **A row's line follows the type tokens.** It is derived from `--u-text-sm` (`--u-text-xs` when compact) and rounded up to a whole pixel, where it was 19 and 18 px written out: at the default tokens the rows stay 36 and 27 px, under an application's own type the pitch moves with it, and a dense or roomy token set no longer leaves the rows behind.
  - Migration: nothing to change at the default tokens; under an application's own type tokens the rows take a new height - look at a layout that counted on 36 px.
- **`footer` on a computed column is a type error.** It has been ignored since `aggregate` replaced it; a leftover overload still let it compile.
  - Migration: write `aggregate="sum"` (or `"avg"`) where a computed column has `footer`; the footer then shows the aggregate.
- **A date or time rendered on a server is empty until the page has hydrated** (core 0.42.0, ADR-0067). Only the browser knows the reader's zone, so a server in another zone wrote a different text and React raised hydration error #418; the table now shows its dates and times right after hydration.
  - Migration: nothing to change in an application that renders in the browser; a test that renders to a string and expects a date finds an empty text - render it in the DOM instead.

### Fixed

- **Columns mapped from the data with the index as `key` show their own numbers.** A column kept its accessor while its source text was unchanged, even when its id had changed, so after the years moved on the headers read the new years and the cells, sorting and footers the old ones; a column whose id changes now takes its new accessors.
- **The duplicate-id warning waits for the render's columns.** It ran after each column registered, so a column whose id was about to change warned about a duplicate that never existed; a real duplicate still warns once.

## 0.41.1 – The documentation runs where the code is (Oct. 2026)

### Changed

- **The documentation is no longer hosted.** The site on GitHub Pages is gone, and the package's `homepage` now names its README on GitHub. The running documentation of this version opens from a checkout of the tag `table-v0.41.1` with `pnpm install` and `pnpm start`, at `http://localhost:4170/umriss-ui/` - the repository README says how, under "See it running".
  - Migration: nothing to change; a bookmark or link to the old hosted site no longer resolves - open the documentation from a checkout of the tag, as described above.
- **`docs/llms-full.md` in the package stands on its own:** a link to another page points at that page's heading in the same file, a link to a place on the site that the file does not hold keeps only its text, and ADR-0032 is linked at this version's tag.
  - Migration: nothing to change; look at any tool that read `docs/llms-full.md` and followed its links to the site, which now find the heading in the same file.

## 0.41.0 – A safe CSV, and the table under happy-dom and Jest (Oct. 2026)

### Fixed

- **A `Table` renders under happy-dom.** Every read of the head's first row tolerates a head without rows.
- **Jest loads the package.** The development flag read `import.meta`, which a CommonJS test runner cannot parse; it is `process.env.NODE_ENV` now, and development warnings fire in a Vite dev server as documented.

### Changed

- **The CSV writes text that starts like a formula with a leading apostrophe.** A cell beginning with `=`, `+`, `-` or `@` - a name, a comment someone typed - was written raw and ran as a formula when the file was opened in a spreadsheet. Numbers, booleans and the clipboard text (`selectionAsText`, Ctrl+C) stay as they were.
- **The table's private custom properties carry its name** (`--_table-…`). They were unprefixed and could collide with another package's on the same element; CSS that set one of them by hand, though they were never public, sets the new name.

## 0.40.4 – A larger font keeps its rows (Oct. 2026)

### Fixed

- **Rows, heads and group headers grow with the reader's font size.** Their line was a fixed 19 px while the type is in `rem`: at a browser font size of 200 %, a group header's text left its row. The line is now 19 px at the default size and grows above it, rounded to whole pixels; virtualised rows follow, since their pitch is measured from the head.

## 0.40.3 – No change of its own (Oct. 2026)

Released with the other five packages under their one number. No change of its
own.

## 0.40.2 – No change of its own (Oct. 2026)

Released with the other five packages under their one number. No change of its
own.

## 0.40.1 – A sticky header row keeps its line (Oct. 2026)

### Fixed

- **A sticky header row keeps its line while the rows scroll.** With `stickyHeader`, the line under the header row belonged to the table's collapsed grid and scrolled away with the rows, which then ran out right under the column names with nothing between. The header row now draws the line itself; at rest the table looks as before.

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

Needs `@umriss-ui/core` 0.37; the peer range is `^0.37.0`. No change of its
own.

## 0.36.0 – The tip for a cut value lies above the toasts in a dialog (Oct. 2026)

Needs `@umriss-ui/core` 0.36; the peer range is `^0.36.0`.

### Changed

- **The tip that shows the whole of a cut value lies above the toasts inside a modal dialog,** as core's tooltip does: there it stands in the top layer, where the browser has the Popover API. Outside a dialog nothing changes.

## 0.35.0 – React 19 is the floor, and a table that holds at two hundred thousand rows (Oct. 2026)

Needs `@umriss-ui/core` 0.35; the peer range is `^0.35.0`.

### Fixed

- **A table with an aggregate no longer throws above roughly 125,000 rows.** A minimum, a maximum or a range, and the decimals of a footer's sum or average, passed every row's value as an argument of one call, which the engine refuses with a `RangeError`.

### Changed

- **React 19 is required.** The peers `react` and `react-dom` are `>=19`; `0.34.0` is the last version that serves React 18.

- **A column's `value`, `sortValue` and `groupValue` and the `rowKey` are compared by their source text.** A caller who writes them in the call hands the table a new function on every render; the table now takes a function with the same text for the same function, so nothing is filtered, sorted or keyed again. The limit: a function that reads an outer variable which has changed counts as unchanged, and the table keeps showing the old values. Give such a function a new text, or carry the variable in the row data. A bound or native function is compared by identity, and the `preFilter` is not compared this way at all: it may read the caller's state as before.

- **The package ships ES2022 syntax.** An application that serves older browsers transpiles it itself.

### Otherwise

- **Scrolling, paging, folding and re-rendering no longer grow with the rows.** The model is computed in stages, each held while what it reads is unchanged; an aggregate is computed once for a set of rows; a scroll inside the virtual window renders nothing. At 200,000 rows a scroll step takes 3.7 ms where it took 135 ms, a re-render of the caller with nothing changed 1.5 ms (308), a page turned 6.2 ms (312), a group folded 2.4 ms (902), a column hidden 2.8 ms (486). A sort reads each row's value once and takes 151 ms (488). The figures and how they were taken stand in the package's capability record.

---

## 0.34.0 – The alarm list leaves, and a view is set (Oct. 2026)

From this version all five packages carry one number and are released
together. Needs `@umriss-ui/core` 0.34; the peer range is `^0.34.0`.

### Fixed

- **A new row in a tree that is a grid has as many cells as the head.** With `tree`, grid mode, `onRowAdd` and a `RowDetail`, the placeholder row for a new row counted the expander column the tree leaves out, and stood one cell too wide.

- **A tree is never cut into pages.** Where the body computed its rows anew - a column that registers after the hook has run - a tree with a `Pagination` part could be paged; the hook never paged a tree, and the two now agree.

### Changed

- **`AlarmList`, `alarmModel` and every other export of the alarm model are removed.** An application shows its alerts in a `Table`; the scenario "Work through the alerts" does.

- **`footer` on a column and `filter` in the hook's options are gone.** They were the old names of `aggregate` and `preFilter`, deprecated since the rename. A column with `footer="sum"` is `aggregate="sum"`, `useTable(rows, { filter })` is `useTable(rows, { preFilter })`; the old names are no longer read, so they do nothing, and the type `FooterFor` is no longer exported.

- **`initialView` is read once, and `t.setView(view)` goes to another view later.** A different `initialView` on a later render used to be applied when its content differed, and a view the table had reported itself, handed back within a second, was told apart by the clock; now it is ignored, as React ignores a changed `defaultValue`. A caller who kept the reported view in state and handed it back (`useState` plus `onViewChange: setView` plus `initialView: view`) writes `const t = useTable(rows, { initialView })` and calls `t.setView(kept)` where it restored; two tables kept in step use `onViewChange: (v) => other.setView(v)` in both directions. `setView` is not reported through `onViewChange`, which reports what the reader did, and a view with the content already shown changes nothing.

---

## 0.16.0 – Rows are copied, and the CSV follows the language (Oct. 2026)

Needs `@umriss-ui/core` 0.33; the peer range moves to `^0.33.0`.

### Added

- **The unit tests run against React 18.3.1 and 19 in CI**, and the table is rendered to a string with no `window` in a test (`tests-unit/ssr.test.tsx`).

- **A snooze's reason is shown in the tip and spoken.** `<AlarmList>` passes the reason `snooze()` stored (trimmed, none when blank) to `availabilitySnoozed`: "Snoozed until 14:00 by M. Weber: valve being replaced". The badge stays one word. Needs `@umriss-ui/core` with the third argument.
- **Rows that change every second were tested, and what holds is stated in the README**: sort, selection by key, an open Row draft, the Active cell, the scroll position and the virtual window across ticks (`tests-unit/rowsThatKeepArriving.test.tsx`). No fault was found, so no ticket follows; grouping, tree rows and real scroll and focus in a browser are not proved.

- **Ctrl or Cmd with C copies the selected rows, or - in grid mode with no selection - the Active cell.** The rows come in the visible columns under a header line, tab-separated, with the export's values and the formats' decimal mark; a screen reader hears "3 rows copied", "Cell copied" or "Could not copy" through core's one voice (`announce`) and not a region of the table's own. What was copied flashes once in an accent tint (held without the fade under reduced motion, the system's selection colours under forced colours). Marked text and a focused field keep the browser's own copy; in an open cell editor with nothing marked in it the key copies the value that stands in the field. `selectionAsText()` on the table hands the same text to a button of your own. Needs `@umriss-ui/core` with `announce`, `copiedRows`, `copiedCell` and `copyFailed`.

### Changed

- **The CSV follows the language in use (ADR-0061).** With the English defaults the export now has commas between fields, a decimal point and `yes`/`no`; `asCsv()` without a provider returns that text. A German application - wording and formats from `@umriss-ui/core/wording/de` - gets the file it got before, byte for byte. German wording with English formats gets German words with comma and point: take both halves (ADR-0024). The separator is a semicolon wherever the formats' decimal mark is a comma.
- **Every entry begins with `"use client";`.** The built file `dist/table.js` starts with the directive, then the stylesheet import, so a bundler that splits server from client code takes each as client code. The directive is written to the built entries only; the sources are unchanged.

- **Every export is a client component.** A hook called in a Server Component now fails with React's message about a client reference, not one about `useState`.

### Fixed

- **A sticking group line is no longer covered by the pinned cells of the rows it passes.** With a pinned column and a scrolled body, the line's pinned part - its label, the fold, the checkbox - was painted over by the data rows' pinned cells, and only the part right of the pinned block showed. The line's pinned cells, and a span group's pinned cell, stand one level above them.

---

## 0.15.0 – A reason when snoozing (Oct. 2026)

Needs `@umriss-ui/core` 0.32; the peer range moves to `^0.32.0`.

### Added

- **`<AlarmList snoozeReason="optional" | "required" />`.** "Snooze" opens a small
  panel instead of the menu: the durations (the first chosen), a field for the
  reason and a button that reports. `onSnooze(ids, until, reason)` gets the
  reason trimmed, `undefined` when it is optional and left empty; with
  `"required"` the button waits for text. Escape and a click outside close the
  panel without reporting. Without the prop nothing changes. `snooze(alarm,
  until, by, reason?)` stores the reason on the alarm's `snooze` record
  (`Snooze.reason`); the list does not show it. Needs `@umriss-ui/core` wording
  `snoozeDuration` and `snoozeReason`.

---

## 0.14.0 – Snoozing offered, and a search that takes its line (Oct. 2026)

Needs `@umriss-ui/core` 0.31; the peer range moves to `^0.31.0`.

### Added

- **`<AlarmList onSnooze snoozeDurations onUnsnooze />`.** The list offers
  snoozing as a reported intent, beside "Acknowledge" and on the same ticked
  alarms: `onSnooze(ids, until)` after the operator chose one of
  `snoozeDurations` (milliseconds, no default list), `onUnsnooze(ids)` for the
  snoozed ones. The list changes nothing; the application calls `snooze()` or
  `unsnooze()` on its own data, or refuses. Each action appears only with its
  handler. Needs `@umriss-ui/core` with the four new snooze wordings.

- **`<Search grow />`.** The search takes the rest of its line in the table
  toolbar; the parts after it - column menu, export - stand at the end of the
  line. Without `grow` the search stays its natural width.

---

## 0.13.6 – Core 0.30.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.30; the peer range moves to `^0.30.0`. Nothing else changes for a caller.

---

## 0.13.5 – Core 0.29.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.29; the peer range moves to `^0.29.0`. Nothing else changes for a caller.

---

## 0.13.4 – Core 0.28.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.28; the peer range moves to `^0.28.0`. Nothing else changes for a caller.

---

## 0.13.3 – Core 0.27.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.27; the peer range moves to `^0.27.0`. Nothing else changes for a caller.

---

## 0.13.2 – Core 0.26.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.26; the peer range moves to `^0.26.0`. Nothing else changes for a caller.

---

## 0.13.1 – A head that holds its width (Oct. 2026)

### Changed

- **A column with a `width` is that wide, whatever its label says.** Chromium
  and Safari let a long label widen the column past its width; now the label
  ends in an ellipsis, and the tip that completes a cut value shows it whole -
  under the pointer after the tooltip's delay, at once when the keyboard
  reaches the sort button. A column without a width grows with its label, as
  before. "Fit to content" counts the whole label.
- **A width too narrow for the head's sort arrow, rank and filter is raised to
  them**, and a warning in development names the column once.

### Fixed

- **The sort arrow is never cut.** In Firefox a 75 px column with a long label
  cut its arrow at the edge, and a sorted column read as unsorted. The
  rank and the filter's funnel stay as well. The page Width and pinning shows
  it in "A label wider than its column".

---

## 0.13.0 – The table holds its view, and server mode (Oct. 2026)

Released together with `@umriss-ui/charts` and `@umriss-ui/schedule`, which
break in the same release (ADR-0047). A view handed in applies whenever its
content changes, every change of it is reported in every mode, and manual mode
is called what it is: server mode, reporting the **Request** - the five parts
that decide the rows - and nothing else. The old names are removed, not
deprecated.

### Changed

**Moving over.** Every name that went, and what stands in its place:

| Was | Is |
|---|---|
| `useTable(rows, { manual: true, rowCount, onViewChange })` | `useTable(rows, { server: true, rowCount, onRequest })` |
| `ManualView` (the whole view, the five parts always present) | `TableRequest` - search, conditions, sort, page and page size, and nothing else |
| `onViewChange(view: ManualView)` in manual mode | `onRequest(request: TableRequest)`; `onViewChange` is the general report of every mode now (see Added) |
| `t.manual`, `TableSnapshot.manual`, `TableRef.manual` | `t.server`, `TableSnapshot.server`, `TableRef.server` |
| a `key` to start a table again from another view | the view handed in as `initialView` - a `key` still restarts |

- **Manual mode is server mode.** The option, the snapshot's flag, the type
  of its report and the report itself are renamed as above; what the mode
  does is unchanged. The DEV warnings say so and their ids read
  `server-prefilter`, `server-virtual`, `server-grouping`,
  `server-groupable`, `server-groupable-column` and `server-filter-options`.
- **The request is the five parts and nothing else.** `ManualView` carried
  the whole view, widths, order and pins included, though it was reported
  only when one of the five changed; `TableRequest` is exactly search,
  conditions, sort, page and page size, each present at its default too. It
  is still reported once when the table first stands and once per change.
- **`initialView` applies whenever its content differs from the last one
  handed in**, no longer on the first render only. The same view again
  changes nothing - a view written in the call is compared by its content,
  not its identity; what a new one leaves out goes back to its default,
  conditions, grouping, folds, pins and branches included; leaving it out
  keeps the table's own. A table that was handed a changing `initialView`
  and ignored it now goes to it. **A known limit:** a view handed in that
  equals one the table reported less than a second ago, and that has not
  come back yet, is taken for the table's own report coming back late and is
  not applied - so that tables kept in step do not jump back. An application
  that restores a just-reported view within that second sees no change.

### Added

- **`onViewChange(view)` in every mode**: every change of the view, once,
  always the whole view - the one to keep, or to hand another table as its
  `initialView`; not the view the table starts with. In server mode it hears
  what `onRequest` does not: a width, an order, a pin, a fold, a hidden
  column.
- **The demo**: the page 'Manual mode' is 'Server mode' at `/server-mode/`;
  the old address lands there. The 'View' example keeps the reported view
  and hands it back, without a `key`.

---

## 0.12.0 – Every export explained, and actions that may scroll (Oct. 2026)

The package explains itself where it is used: every export carries a comment,
every default a `@default` tag, every type it names can be imported, and the
demo lists all of it in an API index (ADR-0044). `RowActions` may leave its
column in the flow. Needs `@umriss-ui/core` 0.25; the peer range moves to
`^0.25.0`.

### Added

- **`RowActions` takes `pin`**: `pin={false}` leaves the actions column in the
  flow instead of sticking at the end of the row, for a place the application
  finds too narrow for a pinned block - it measures the place and decides. A
  column pinned to the end still takes the actions with it, and an open Row
  draft's Save still sticks. The default, `true`, is the behaviour so far.
- **Every type a props table or a signature names can be imported**:
  `Present`, `Absent`, `Pin`, `ToolbarSize`, `FormatFor`, `FilterFor`,
  `GroupFor`, `FooterFor`, `AggregateFor` and `Presentation` are new public
  types, for annotating one's own variables and wrappers with what a column or
  a toolbar part accepts. So are the types a page's table headers and type
  definitions name: `ColumnBase`, `FieldColumn`, `ValuePaths`, `GroupByBase`,
  `VerdictBase`, `Displayable`, `IsDisplayable`, `DatePeriod` and `RowGroup`;
  and those a hook's or a function's signature names: `ModelColumn` - what
  `alarmModel` and `ALARM_COLUMNS` read of a column, so far an unexported
  `Column` in the `.d.ts` -, `TableInput`, `TreeInput`, `GroupLevel`,
  `AggregateColumn`, `AggregateKind`, `OwnAggregate`, `Computed`,
  `NumberField`, `AlarmBase` and `AlarmAvailability`. Type exports only;
  nothing else changes.
- **Every export carries a comment**: what a component, a hook, a function or a
  type is for, and for a hook or a function `@param` and `@returns` where its
  type alone does not say it. The editor shows it on hover, from the package's
  `.d.ts`. Nothing else changes.
- **A prop's default stands in a `@default` tag** where its comment used to say
  it in words: the editor shows it on hover, and the props table in its Default
  column. Nothing else changes.
- **The demo has an API index**: `/table/api/`, the last entry of the sidebar,
  lists every export of `@umriss-ui/table`, grouped as components, hooks,
  functions, constants and types, alphabetical - each value with its comment
  and its declaration, each type with a link to its table or its definition,
  and the pages that use it. A hook or a function a page names, in its text or
  its import line, leads to its entry. `docs/llms-full.md` ends with the same
  index, in place of the appendix "The rest of the API". The library is
  unchanged.
- **`docs/llms-full.md` defines every type a props table names**: a type
  without a table of its own (`TableRef`, `Pin`, core's `Limit`) stands under
  "Types on this page" of each page that names it, with its comment and its
  members or its declaration.
- **Every page says its keys**: First table has a Keyboard section of its
  own (Enter and Space on a sortable header, Escape on a cut value's tip), and
  every other page whose examples take Tab links the keys that apply there -
  First table's, ColumnMenu's, RowActions', and those of core's Input, Select,
  Popover, Checkbox, Button and the other controls a part is built from.
  First table, Column, Formats, Row appearance, RowActions, Toolbar and
  AlarmList gain a section Accessibility: the table's name and row header,
  `aria-sort`, `aria-busy`, the toolbar's count of matches, the alarm list's
  one live number, and the label a presentation's component needs. In the
  demo, the Markdown twins and `docs/llms-full.md`; the table is unchanged.
- **Every prop of a props table is shown, or named as an exception**: new
  examples for stripes across a wide table (`striped`), a selection held by
  the application (`selection` from `useTableSelection`), an own filter that
  offers the values that occur (`values`) and the toolbar's parts outside a
  toolbar (`size`, the pager's `of`). The five props left without an example
  are pass-throughs, a deprecated alias and a twin of a prop shown on a
  sibling type; the demo's list says so for each. The table is unchanged.

### Fixed

- **`docs/llms-full.md` names the peer in its install line**:
  `npm install @umriss-ui/table @umriss-ui/core`, read from the manifest. It
  had named the table alone, and an install after it lacked core.

---

## 0.11.2 – Core 0.24.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.24; the peer range moves to `^0.24.0`. Nothing else changes for a caller.

---

## 0.11.1 – Core 0.23.0 (Oct. 2026)

Needs `@umriss-ui/core` 0.23; the peer range moves to `^0.23.0`. Nothing else changes for a caller.

---

## 0.11.0 – Rows that hold still (Oct. 2026)

A row's height never follows what it shows (ADR-0042). Needs `@umriss-ui/core`
0.22 for `--u-delay-stale`; the peer range moves to `^0.22.0`.

### Changed

- **Every line of the table is one row pitch.** The head, a row, a group
  header, a placeholder and the footer are 36 px at the regular density, 27 px
  at the compact one under a mouse and 35 px under a finger - in Chromium,
  Firefox and WebKit alike. A row with a checkbox, a fold or a badge is no
  longer taller than one without; a row was 36.5 px before, rounded three ways.
- **A value stays on one line.** Nothing in a cell wraps; text ends in an
  ellipsis, and a tip shows a cut value whole under the pointer, or at once on
  the Active cell. A component that does not fit - a row of badges, one of the
  application's own - is cut at the column's edge, and one taller than a row
  at the row's, which a warning in development names. The page Formats shows
  it in "Fit what does not fit". A column without a width grows with its values up to
  `min(20rem, 60vw)`; a column with a width is exactly that wide. A cell's
  content now stands in a box inside the cell: a test that finds a cell by its
  text takes `closest("td, th")`.
- **Controls in the table are small.** The table is a `ControlSizeProvider`
  at `sm`, so a `Button`, `Select` or editor in a cell fits the row.
- **A page holds its height.** With a `Pagination`, a page keeps the most
  rows it has shown, up to `pageSize`: a short last page, a search or a filter
  that leaves a few rows, and an empty result end in a filler of the rows they
  lack - the empty result with its message at the top; a table that never had
  more rows stays as it is. A grouped page is `pageSize` lines, the group
  headers it repeats counted (one page may now end a line earlier than
  before); the first load shows a page of placeholders.
- **`loading` over rows keeps them.** The rows stay, dim after 200 ms and take
  no pointer until `loading` is false; placeholders stand only where there are
  no rows. An application that wants placeholders on every request hands in
  no rows while it loads.

### Removed

- **`virtual.rowHeight`.** The window counts in the pitch the table measures
  from its head. `virtual: { rowHeight: 37 }` becomes `virtual: true`;
  `virtual: { rowHeight: 37, overscan: 8 }` becomes `virtual: { overscan: 8 }`.

## 0.10.0 – A toolbar that sizes its controls (Oct. 2026)

Needs `@umriss-ui/core` 0.21, whose fields hold still and take a place's size;
the peer range moves to `^0.21.0`.

### Changed

- **`Toolbar` sets the size of the controls a caller puts into it.** It is a
  `ControlSizeProvider` at its `size`: a `Select`, `MultiSelect` or `Button` of
  one's own stands at `sm` beside the search without a word, at `md` in
  `Toolbar size="md"`, and keeps its own `size` if it says one.
- **No part of the toolbar is given a width any more.** A field from
  `@umriss-ui/core` is its natural width there by itself and never what it
  shows: the search is no longer 160 px, the page-size select of `Pagination`
  is as wide as its longest size instead of 64 px, and a multiselect no longer
  grows with its chips.
- **Demo:** the Toolbar controls and Filter examples lost their widths in
  `style` and their `size="sm"`.

---

## 0.9.0 – Row filters, and one size for the toolbar (Oct. 2026)

Needs `@umriss-ui/core` 0.20, whose `MultiSelect` and `Combobox` take the
toolbar's sizes; the peer range moves to `^0.20.0`.

### Added

- **Row filters: `rowFilter({ id, label, matches, describe? })`** - a condition
  the application defines over the whole row, by a field no column shows or by
  several at once ("overdue" = past its window and not delivered). Defined
  once, outside the component, and named in **`rowFilters`** on `useTable`.
  - **`t.setFilter(filter, condition)`** sets it from any control of the
    application's own, **`t.conditionOf(filter)`** reads it back - both typed
    by `matches`' second parameter; `null` lifts it.
  - Its condition is a condition like a column's: "43 of 1,204" counts it,
    "Reset" lifts it, a change goes back to page one, `t.view.conditions`
    carries it under its id (and `initialView` restores it), manual mode
    reports it to the server. Row filters and column filters combine with AND.
  - With `describe` it stands in the toolbar as a chip "label: text" whose cross
    lifts it; without, the application's control shows it. A table with row
    filters puts up a toolbar of its own where none is placed.
- **`Toolbar` takes `size`**, `"sm"` (the default) or `"md"`, and every part
  the table puts into it follows: `Search`, `ColumnMenu`, `Export`, "Reset",
  the bulk actions and "New row". `Search`, `ColumnMenu` and `Export` each take
  their own **`size`** as well, which wins.
- **Demo:** the page **Toolbar controls**, and on the Filter page a field no
  column shows, rows from a request, and a question over several fields.

### Changed

- **In a table toolbar every part is as wide as its content**, unless it says
  its own width. A `Select` or `Combobox` from `@umriss-ui/core` - 100 % wide
  anywhere - took a line of its own there. The search keeps its width.

### Fixed

- **A pre-filter over rows written in the call no longer loops.** Rows that
  are a new array on every render (`data ?? []`, `data.map(...)`) together with
  `preFilter` ended in "Too many re-renders".
- **The ratio and "Reset" no longer stand over the search in Safari.** The
  right part of the toolbar left the flow while the ratio was empty through a
  `:has(:empty)` rule Safari did not ask again when the ratio got its text.

---

## 0.8.0 – Tree rows (Oct. 2026)

Needs `@umriss-ui/core` 0.19: it filters through the tree model's new match
and reads the tree rows' wording; the peer range moves to `^0.19.0`.

### Added

- **Tree rows: `childRows`** on `useTable` names the children of a row; the
  rows passed in are the roots. Every row with children gets a fold in the
  first column that opens the next level beneath it, indented - as uneven as
  the application's hierarchy is. The figures of every level are the
  application's; the table sums nothing for a branch.
  - Every level **sorts** on its own; a child never leaves its parent.
  - A **search or a condition** shows a match with the rows above it - **path
    rows**, muted and said to be one - without writing the open branches.
    "43 of 1,204" counts matches and rows on every level; `filtered` and
    "select all" hold the matches on every level.
  - The **footer** sums the roots only, since a parent holds its children, and
    says so ("Top level only").
  - The **export** writes every row of the filtered tree, open or not, with a
    first column "Level", 1 for a root.
  - **`defaultBranches`** - keys, or how many levels stand open; the open
    branches stand in the view as **`branches`**. The snapshot has
    `branches`, `toggleBranch`, `unfoldAllBranches` and `foldAllBranches`;
    the `ColumnMenu` offers "Unfold all" and "Fold all".
  - The fold has the group fold's keys: → opens, ← closes or goes to the
    parent's fold, Alt with either acts on the siblings too. A tree is a
    `treegrid` in both modes; in grid mode the arrows keep walking the cells.
  - A **branch reads by weight** - medium across its row, a leaf regular - and
    a root after the first carries a group header's stronger line above it.
  - A row's **`RowDetail`** opens with the row's own fold - one chevron per
    row; a tree has no expander column. The detail hangs from the fold on a
    rail, without a box, and a table inside it drops its frame. A branch's
    fold opens its detail and then its children, as one state: its detail is
    open whenever the branch is - by default, by a view, by "Unfold all".
  - Not with grouping or pagination (each passed over with a warning in
    development), not in manual mode (a compile error).

### Changed

- **A `RowDetail` that comes to nothing** - `null`, `undefined` or `false` for
  a row - **gives that row no expander and no detail line**. It had an
  expander that opened an empty line.

---

## 0.7.5 – Core 0.18.0 (Sep. 2026)

Needs `@umriss-ui/core` 0.18; the peer range moves to `^0.18.0`. Nothing else changes for a caller.

---

## 0.7.4 – Core 0.17.0 (Sep. 2026)

Needs `@umriss-ui/core` 0.17; the peer range moves to `^0.17.0`.

### Changed

- **A row's actions menu opens from an `IconButton`**: a 26px square in place
  of an oblong, with its name ("Actions for …") as a tooltip.

---

## 0.7.3 – Room on a phone (Sep. 2026)

Needs `@umriss-ui/core` 0.16; the peer range moves to `^0.16.0`.

### Changed

- **Pinned blocks take at most half of the width a table shows.** On a
  narrower table the end block, then the start block scrolls with the rest,
  and sticks again once there is room: on a phone a Row draft's actions
  column or both blocks of a wide table left nothing between them to scroll.
  The pin itself, in the column menu and the view, stays.
- **An actions column that holds nothing at rest** - a Row draft's buttons,
  no Delete, no row action - sticks only while a draft is open.
- **Row actions stick at the end** as a block of their own, as a grid's
  Row draft buttons already did: a table a little too wide for a phone cut
  the last button ("Forwa").
- **A short value without a space stays on one line**: an id, a date or a
  string a column's `children` returns, such as `FP-1004223`, `2026-03-16`
  or `06:00–08:00`, no longer breaks at its hyphen or dash.
- **A table that scrolls sideways fades out at the edge where more columns
  lie** (and no pinned block stands), so a value cut there reads as one that
  scrolls on.
- **A span's value is cut at 35 % of the window** instead of 45 %, below
  its 18rem: on a phone it took 60 % of the table.

### Fixed

- **The pagination bar wraps the page and its two steps as one**; on a phone
  "Next" stood alone on a line beneath "Back".
- **The empty body's message stays in view** in a table wider than its
  scroll area, instead of being centred across the full width and cut.
- **`AlarmList`'s alarm column keeps 10rem**: on a phone it was the width of
  its longest word, and every name wrapped over five lines. Its duration
  holds one line: "3 hrs 18" no longer stands over "min".

---

## 0.7.2 – Room in a dense row (Sep. 2026)

Needs `@umriss-ui/core` 0.15: a compact table reads its new
`--u-control-height-xs`; the peer range moves to `^0.15.0`.

### Changed

- **A compact table's controls are a step smaller**: at `density="compact"`
  a Row draft's fields and buttons, its row actions and a cell's editor are
  18px tall instead of 26px, which filled a compact row edge to edge. Under a
  coarse pointer (touch) they keep 26px.
- **A cell editor keeps its cell's side padding** instead of 4px, in both
  densities: a field no longer stands against the frame or against its
  neighbour's field.
- **A row with actions stands as tall as a row of text.** The actions cell
  and, in a compact table, the selection and expander cells trim their
  vertical padding.
- **The toolbar's search is 160px wide** in the toolbar, instead of taking a
  line of its own on a phone.

### Fixed

- **A narrow table's toolbar wraps its parts** - by the table's width, not
  by the window's: beside a sidebar the search, the buttons and the grouping
  tag ran out of the frame and over one another. An empty ratio no longer
  leaves an empty line beneath them.
- **Save and Discard, and a delete's question, stand 8px apart**; at 4px
  the filled button and the quiet one beside it read as one piece.
- **A compact head's sort button** no longer reaches past the head.

---

## 0.7.1 – Found by search (Sep. 2026)

### Fixed

- **The package's description and keywords say what it is in the words a
  search uses**, and the demo it links to addresses every page by a path
  (`…/table/<page>/`) instead of a hash, with the page's text readable before
  the demo starts. Old `#/<page>` links still land. Nothing in the package's
  code changed.

---

## 0.7.0 – Rows edited on purpose (Sep. 2026)

Needs `@umriss-ui/core` 0.14: it reads the new row wording keys; the peer
range moves to `^0.14.0`. All of it applies to a table in grid mode
(`<Table grid>`), as editing did (ADR-0036).

### Added

- **`editMode="row"`** opens every cell of a row that edits at once, as one
  **Row draft**, and reports nothing until the row is saved on purpose - by
  its Save button or Enter; Discard or Escape drops it. **`onRowSave`**
  receives `{ rowKey, changes, row }` with only the columns that changed; a
  row saved unchanged reports nothing. A row with a draft is left only by
  saving or discarding it: a click into another row is refused with "Save or
  discard this row first". On Save every open cell runs its `validate`, and
  the row stays open until all pass. `editMode="cell"` stays the default.
- **`onRowAdd`** puts up a "New row" button - in the table toolbar, or
  beneath the table where none stands. It opens an empty Row draft above the
  rows, whatever the sort, filter or page; **`newRow`** gives the values it
  starts with. Saved, it is reported whole as `{ values }` by column id and
  appears when the rows passed in carry it. Both edit modes.
- **`onRowDelete`** puts a Delete button on every row; pressed, it asks
  "Delete?" inside its row, and only the confirmation reports
  `{ rowKey, row }`. Both edit modes.
- The types **`RowSave`**, **`RowAdd`** and **`RowDelete`**.

### Changed

- **A click on a cell that edits opens its editor.** It only made the cell
  active; Enter, F2 or typing opened it. A select opens with its list shown,
  a day with its calendar. The arrow keys and Tab still walk without editing.
- **A cell that edits says so under the pointer**: a text cursor over a text
  or a number, a pointer over a select, a day or an editor of one's own, and
  a field's edge on hover. Nothing marks it at rest.
- **A click outside the table ends an edit of one cell** as a click on
  another cell does: reported where it validates, left open with its message
  where not; the focus stays where the click put it. A click in the panel the
  editor opened - a day's calendar - is inside. A Row draft stays open.
- **The actions column stands pinned at the end** in a grid with
  `editMode="row"`, `onRowAdd` or `onRowDelete`, and holds the width of its
  widest buttons from the start, so a draft or a delete's question shifts no
  column. A row keeps its height while its draft is open.

---

## 0.6.2 – Averages without float noise (Sep. 2026)

### Changed

- **A sum and an average in a column without a `format` are written to the
  digits their values carry.** They were written to full precision, which
  is right for a measurement and wrong for a computed value: three estimates
  of 18, 12 and 10 hours averaged to `13.3333333333`. A sum now keeps the
  decimals of its most precise value, an average one more - whole hours
  average to tenths, `13.3`. The count is fixed, so that the totals of a
  column stand aligned on the point (`12.0` beside `13.3`); a sum of `0.5`
  and `0.5` reads `1.0` where it read `1`. In the footer and in every group
  header alike. A column with a `format` writes its aggregates in that format
  as before; `min`, `max` and `range` are values that went in and are written
  as they are.

---

## 0.6.1 – Core 0.13.0 (Sep. 2026)

Needs `@umriss-ui/core` 0.13; the peer range moves to `^0.13.0`. Nothing else changes for a caller.

---

## 0.6.0 – Tooltips and a column menu that opens by its button (Sep. 2026)

Needs `@umriss-ui/core` 0.12: it reads the new tooltip wording keys; the peer range moves to `^0.12.0`.

### Added

- **Tooltips on the icon keys.** The column menu's move and pin keys and a
  column's filter key show what they do on hover and focus: "Move forward",
  "Pin to start", "Unpin", "Filter". The keys' accessible names are
  unchanged.

### Changed

- **The column menu opens at its button's start edge.** The toolbar puts its
  parts at its start, and the panel grew away from them over the page. It
  still flips to the end edge where there is no room. A condition in the
  toolbar opens its filter the same way; the filter key in a header keeps the
  end edge, where it stands.

### Fixed

- **The column menu of a wide table no longer stretches across the window.**
  The grouping choices stood in one line and set the panel's width; they now
  wrap within the column list.

---

## 0.5.0 – Alarms without a plant (Sep. 2026)

Needs `@umriss-ui/core` 0.11: it reads the renamed alarm wording keys; the peer range moves to `^0.11.0`.

### Changed

- **The alarm names no longer assume a plant** (ADR-0035). One hard cut before
  1.0, with no deprecated aliases: rename as below and the compiler finds the
  rest. The concepts are ISA-18.2's as before; `docs/standards.md` maps each
  ISA term to the name here. The string values change with the names, and so
  do `data-lifecycle` and `data-availability` in the DOM.

  | Before | Now |
  |---|---|
  | `"standing-unacknowledged"`, `"standing-acknowledged"` | `"active-unacknowledged"`, `"active-acknowledged"` |
  | `"cleared-unacknowledged"`, `"cleared-acknowledged"` | `"resolved-unacknowledged"`, `"resolved-acknowledged"` |
  | `Transition` `"cleared"` | `"resolved"` |
  | `Alarm.cleared` (the moment) | `Alarm.resolved` |
  | `isStanding` | `isActive` |
  | `AlarmProjection.standingUnacknowledged` | `AlarmProjection.activeUnacknowledged` |
  | `Availability` `"shelved"` | `"snoozed"` |
  | `Availability` `"suppressed-by-design"` | `"suppressed"` |
  | `Availability` `"out-of-service"` | `"disabled"` |
  | `shelve(alarm, until, by)`, `unshelve(alarm)` | `snooze(alarm, until, by)`, `unsnooze(alarm)` |
  | `takeOutOfService(alarm)`, `returnToService(alarm)` | `disable(alarm)`, `enable(alarm)` |
  | the type `Shelf`, the field `Alarm.shelf` | the type `Snooze`, the field `Alarm.snooze` |
  | `isHiddenFromOperation` | `isHidden` |
  | `AlarmProjection.hiddenFromOperation` | `AlarmProjection.hiddenAlarms` |
  | `ReturnBand.direction` `"obere"`, `"untere"` | `"upper"`, `"lower"` |

  `"in-service"` and `acknowledge` keep their names. `<AlarmList>` reads the
  renamed wording keys, so its words change with them: "Active" and
  "Resolved" for the lifecycle, "Snoozed", "Suppressed" and "Disabled" for
  the availability, "Hidden: 3" for the count.

---

## 0.4.0 – Grid, server, pinning, availability (Sep. 2026)

Needs `@umriss-ui/core` 0.10: it reads the new wording keys and `--u-shadow-sticky`; the peer range moves to `^0.10.0`.

### Added

- **Manual mode, for data the browser does not hold**: `useTable(page, {
  manual: true, rowCount, onViewChange })`. The rows are the page a server
  answered and `rowCount` its filtered set; the table searches, filters,
  sorts and pages nothing of its own. `onViewChange(view)` receives a
  `ManualView` - search, conditions, sort, page and page size, always
  present - once when the table first stands and once per change of those
  five (a width or a hidden column fetches nothing). `loading` then lays as
  many placeholders as the page had rows over it, in its rows' height and its
  columns' widths, with `aria-busy`. A list filter offers what
  `filterOptions(column)` names (with a warning in development where it
  names nothing). Keys selected on another page stay selected, and a bulk
  action receives every selected row the table has seen; "select all" selects
  the page and says so ("Select all on this page"). The export writes the
  page, and its button says so ("Export page"). There is no grouping, no
  footer, no pre-filter and no virtualisation in manual mode - each would be
  the page's and not the server's; a grouping asked for is passed over with
  a warning in development. `TableSnapshot` gains `rowCount` and `manual`.
  Without `manual` nothing changes.
- **Grid mode, on request** (ADR-0034): `<Table grid>` makes the table
  `role="grid"` (`treegrid` when grouped) and one tab stop with an **Active
  cell** - the arrows walk the cells of the head, the rows, group headers,
  folded spans, details and the footer; Home and End go to the row's ends,
  Ctrl+Home and Ctrl+End to the table's, PageUp and PageDown by the rows in
  view. A cell's own controls leave the tab order and are reached with Enter
  or F2 and left with Escape. The Active cell holds on to its row and its
  column: it follows a sort, stands where a filtered row stood, and walks to
  rows a virtual window has not rendered. Without `grid` nothing changes.
- **Editing in place**: `edit` on a column - `"text"`, `"number"`,
  `"select"` (over `editOptions`, or the values that occur), `"date"`, or an
  editor of one's own receiving `CellEditorProps` - gives it the core field
  for its value. Enter, F2 or typing starts an edit, Enter commits, Escape
  cancels, Tab commits and moves on to the next cell that edits; a picked day
  commits at once. `validate(value, row)` keeps a draft that does not pass
  open, its message beneath the field. The table applies nothing:
  `onCellEdit({ rowKey, columnId, value, row })` on `<Table>` reports, and the
  cell shows the value once the rows carry it. New types `CellEdit`,
  `CellEditorProps`, `EditFor`, `EditOptions`.
- **The Windows contrast mode** (`forced-colors: active`, forced-colors 03).
  A selected row keeps its selection as lines in the system's selection colour
  and a focused virtual row its ring as lines in the text colour, both drawn
  inside the cells, where the sticky cells cannot paint over them; the frame,
  the panels and every focus ring keep an outline where the box-shadow stood,
  and a group's share bar a system colour. Nothing changes outside forced
  colours.
- **`docs/llms-full.md`**, the package's documentation as one Markdown file for
  a coding agent, in the npm package and pinned to its version: every demo page
  with its import line, its examples' source, its props tables and why it is
  built as it is, and the declaration of every other export. The same text
  stands online as <https://romanhaendler.github.io/umriss-ui/table/llms-full.txt>,
  with an index of the pages beside it (`llms.txt`).
- **Availability, the second field beside the lifecycle** (ISA-18.2's special
  states): `availability?: "in-service" | "snoozed" | "suppressed" |
  "disabled"` on `Alarm`, never merged into the four lifecycle values.
  Without a statement an alarm is in service, so existing alarms read as
  before. A shelved alarm carries `snooze: { until, by }` - and cannot be
  written without it.
- **Four pure transitions**, one alarm in and one out, performed by the
  application: `snooze(alarm, until, by)`, `unsnooze`, `disable`,
  `enable`. One that does not apply returns the same object. A shelf
  never overwrites out of service or suppressed by design, and taking out of
  service never overwrites suppressed by design - the plant's logic owns it.
- **`availabilityAt(alarm, asOf)`**: a shelf that has reached its end is in
  service again at the as-of time - by the model's clock, not by a timer.
  `AlarmRow.availability` carries that value.
- **`isHidden`, `AVAILABILITIES`, the types `Availability` and
  `Snooze`**, and on the projection **`hiddenAlarms`**: how many of the
  filtered set are hidden. The model still removes nothing.
- **An `availability` column** in `alarmColumns` / `ALARM_COLUMNS` (its label
  from `wording.columnAvailability`), valued by rank like the priority.
- **`<AlarmList>` shows what is hidden from operation**: the row stays,
  drawn neutrally - no edge, the priority a word without its colour, the type
  muted - with its availability as a word before its lifecycle ("Shelved until
  11:10 by M. Keller"). The bar counts them ("Hidden from operation: 3").
- **`hiddenOnly` and `onHiddenOnlyChange` on `<AlarmList>`**: with the
  handler the count becomes a switch for the view; the application filters
  with the table's own `filter` and `isHidden`. The switch stays
  while the view is on, even at zero.
- **Any column can be pinned**: `pin="start"` or `pin="end"` on a `Column` or
  a `VerdictColumn` keeps it in view while the table scrolls sideways, in a
  block before or after every other column. The selection and the expander
  stick with the start block (and a group span with them), the row actions
  with the end block; a group header's label and aggregates stick in their
  blocks, and virtual rows pin like any other. A shadow on a block's inner
  edge shows only while content lies under it.
- **`t.pinned` and `t.setPin(column, "start" | "end" | null)`**, and
  **`pinned` in the view**: the user's choice, whole, once it deviates from
  what the columns declare (`{}` when every declared pin was undone). A view
  handed in as `initialView` restores it.
- **The column menu pins**: two keys per column, "Pin to start" and "Pin to
  end"; the key of the side a column is pinned to stands in the accent and
  reads "Unpin". The focus stays on the key that was pressed while the entry
  moves to its block.

### Changed

- **`stickyRowHeader` is `pin="start"` on the row header.** It looks as
  before; the difference is that the row header can now be unpinned (with
  `setPin`) and share its block with other pinned columns. The sticky offsets
  are measured from the head row instead of assumed from the 34 px of a
  control cell, so a control cell that grows no longer slides under the row
  header.
- **In the column menu a column moves only inside its block** (start, the
  unpinned ones, end). Before, only the sticky row header was held in place.

- **`DEFAULT_ORDER` begins with availability**: in service above hidden, then
  priority, acknowledgement and time as before. Only alarms with an
  availability of their own move.
- **`activeUnacknowledged` counts only alarms in service.** The live figure
  calls somebody over; it must not call them to a shelved alarm.
- **A done alarm's row (`keepDone`) is muted as it always claimed to be.**
  Its colour stood on the row, and the table's cells set their own; it now
  stands on the cells.
- **Final polish of pinning, grid mode and the alarm list** (table-column-pinning
  03, table-grid-mode 05, alarm-standards 05):
  - The shadow of a pinned block and of a stuck group header comes from core's
    `--u-shadow-sticky`: dark as a shadow in the dark theme, no longer a glow.
  - A group header draws its top line inside its cells in every table, as a
    table with pinned columns already did - one drawing, one look.
  - In grid mode the open editor lies over its cell at the cell's size, and
    the message of a draft that does not validate hangs beneath it in a
    popover (core `Popover`); nothing in the table shifts while editing.
  - The scroll area carries a `scroll-padding` of the sticky head's height and
    the pinned blocks' widths, so a cell the keys walk to is scrolled clear of
    them; a pinned cell's own scroll target is shifted out of that padding, so
    focusing it does not scroll the table back.
  - Space in a grid with selection selects or deselects the Active cell's row,
    from any of its cells (as AG Grid and MUI do); without selection it does
    nothing - it no longer starts a text edit either.
  - In a grid with an editable column every cell that does not edit carries
    `aria-readonly="true"`.
  - `AlarmList` shows the availability as a small neutral badge before the
    lifecycle state; until when and by whom stand in its tooltip and are
    spoken with it. The state keeps to one line. A shelf that ends on another
    day than the as-of time shows its date beside the time. The "Hidden from
    operation" switch's label is in the live figure's size.
- **`Alarm` is a type, no longer an interface** - the union with the shelf
  needs it. `Partial<Alarm>` spread into an `Alarm` no longer compiles; name
  the fields you mean (`Pick<Alarm, "resolved" | "acknowledgedAt">`).

### Fixed

- **A table's rounded corner stays whole** under a sticky head or pinned
  cells: the scroll area carries the frame's radius and clips to it.
- **A group header whose first column carries an aggregate keeps its
  aggregates under their columns.** Grouped by one level, its label stood in a
  cell over no column, which a browser counts as one, and every aggregate
  stood a column too far right. The label now takes the first column's place
  in the header; its sum stays in the footer.

---

## 0.3.3 – Depth work on the table (Sep. 2026)

Needs `@umriss-ui/core` 0.9: it reads `--u-tracking-figures`; the peer range moves to `^0.9.0`.

### Changed

- **Every head reads the same way: label, arrow, funnel.** A numeric head
  mirrored that order, so its arrow and funnel stood before the label - and
  its funnel beside the funnel of the column before. The group now keeps the
  order in every column and stands flush right in a numeric one, ending where
  the figures end.
- **A selected row carries core's `--u-color-accent-subtle`**, a step deeper
  under the pointer. Before, only the checkbox said a row was selected.
- **The head follows `density="compact"`.** Its padding shrank with the rows'
  and it stood half again as tall as a row below it.
- **The head is 1 to 3 px lower in every table**: the sort key sits at the top
  of its cell instead of on the baseline of its label.

### Fixed

- **A numeric head's label stands on the line of its neighbours'**; it stood
  1.13 px higher.
- **A focused virtual row shows its ring all round.** The sticky selection and
  row-header cells painted over it; the cells now draw it themselves.
- **A loading placeholder stands where its value will**: right in a numeric
  column.

---

## 0.3.2 – Core 0.8.0: the canon of states (Sep. 2026)

Needs `@umriss-ui/core` 0.8: it reads core's pressed surfaces and motion tokens; the peer range moves to `^0.8.0`.

### Changed

- **Pressed and disabled follow core's canon of interaction states.** The
  filter key, the fold and the row expander, the column menu's move keys and
  the grouping options sink while pressed. A disabled move key or grouping
  option dims to half opacity with the not-allowed cursor; the move key was
  dimmed twice (opacity and muted type), the grouping option only repainted.

- **The sort arrow turns as a path.** Its half turn ran on the 120 ms of a
  hover; it now reads core's `--u-transition-path` (140 ms), like the fold
  chevrons beside it. Hover and colour changes run on core's own curve since
  `--u-transition` carries it.
- **The glyphs keep core's one stroke width** (1.4 per 10 units): the sort
  arrow, the sortable indicator, the column reordering's arrows and the group
  fold are a shade lighter, the fold drawn in the nominal box. The row
  expander is core's `AngleGlyph`. The sort arrow and indicator are now
  `aria-hidden` themselves, not only through their container.

---

## 0.3.1 – The focus survives a fold (Sep. 2026)

### Fixed

- **The focus survives a fold.** When a fold hides the element that holds the
  focus - a row's checkbox, a cell, a row action, the fold of an inner group -
  the focus goes to the fold of the nearest group that still stands for it: its
  folded line or its header. Before, it fell to the page whenever it was not on
  the fold that was pressed. This holds for `toggleFold`, `foldAll`, the tag
  menu's "Fold all" and Alt-click or Alt+arrow on a sibling's fold; a focus
  outside the folded group stays where it is.

### Changed

- **Danger as type reads core's `--u-color-danger-text`**: the verdict glyph
  and excess of `VerdictColumn` and the lost freshness of `AlarmList` - lighter
  in the dark theme, 4.5:1 on every surface. Needs `@umriss-ui/core` 0.7.

---

## 0.3.0 – Grouping (Sep. 2026)

### Added

- **Grouping.** `defaultGrouping` on `useTable` groups by up to three columns or
  group keys, the outermost first; without it, the user groups from the column
  menu's new "Grouping" section. The outermost level is a group header with the
  value, the count and every aggregate under its column; the innermost of several
  levels is a span - the grouping column first, its value once beside its rows
  (ADR-0029). Groups fold (one by one, all siblings with Alt, everything from the
  grouping's tag in the table toolbar), select as a whole across pages, page as
  lines with their headers repeated as "continued", virtualise with sticky
  headers, and make the table a `treegrid` for assistive technology.
- **`<GroupBy>`**, a group key: a value to group by that is no column - no cell,
  no export, no entry among the columns.
- **`groupValue`** beside `sortValue` and `exportValue`, **`group="day" | "week" |
  "month" | "year"`** for points in time, **`groupable`** on a column and on the
  table.
- **`aggregate`** on a column: `sum`, `avg`, `min`, `max`, `range`, `count`,
  `distinct`, or a function of one's own whose result runs through the column's
  presentation - in the footer over the filtered set, in a group's header over
  its rows, always from the rows and never from other aggregates.
  `aggregate="worst"` on `VerdictColumn`. `share` switches off the share bar
  under the first sum of a group header.
- **The view** carries `grouping` and `folded`; the snapshot carries `grouping`,
  `setGrouping`, `folded`, `toggleFold`, `foldAll` and `unfoldAll`.

### Changed

- **Every table can be grouped by its users** where a `ColumnMenu` stands: the
  menu gains the "Grouping" section. `groupable={false}` on the table takes it
  away.
- **`footer` is called `aggregate` now.** The old name keeps working for this
  minor version and says so once in development; it goes with the next one.
- **A point-in-time aggregate follows its column's alignment**, and a range
  within one year names the year once.
- Needs `@umriss-ui/core` 0.6 for the grouping's wording.

---

## 0.2.4 – Core 0.5.0 (Sep. 2026)

### Changed

- **The table takes `@umriss-ui/core` 0.5.** Nothing in the table changed; the
  peer range moves to `^0.5.0`, so that it installs beside
  `@umriss-ui/calculation`, which needs core's new wording.

---

## 0.2.3 – Core 0.4.0 (Sep. 2026)

### Changed

- **The table takes `@umriss-ui/core` 0.4.** Nothing in the table changed; the
  peer range moves to `^0.4.0`, whose focus is a crisp two-pixel accent edge
  (see core's changelog) - the table's rows and cells show it.

---

## 0.2.2 – Phones, touch and a review (Sep. 2026)

### Fixed

- **A table no longer widens the page.** A cell's hidden "No value" for the
  screen reader was positioned against the page rather than the scroll area and
  pushed it wider — on a phone the page zoomed out to 758 px. The scroll area
  now holds it.
- **Toolbar and pagination bar wrap on narrow screens** instead of running out
  of the frame.
- **The width grip can be hit with a finger**: on a coarse pointer it is 16 px
  wide and faintly visible, since there is no hover to reveal it.
- **"Fit to content" fits a widened column back down.** A double click on the
  grip (or Alt+Home) measured the cells at the width they had, and a cell is
  never narrower than that — a column dragged wide only ever grew. It now
  measures without that width.
- **A virtualised table counts its rows fully for a screen reader**: the header
  row carries `aria-rowindex="1"`, and a footer row counts towards
  `aria-rowcount` and says where it stands.
- **A loading table says so**: `aria-busy` while `loading` is set.
- **The alarm list's table has a name**, the list's heading ("Alarms").
- **Export keeps its download address alive for a moment** instead of revoking
  it straight after the click — some browsers (Safari among them) fetch it only
  afterwards and got no file.
- The doc comments of `Search` and `Export` named the German defaults; they name
  the English ones now.

---

## 0.2.1 – The README catches up (Sep. 2026)

Nothing in the code changed. The README that shipped with `0.2.0` still called
the table a release candidate under the tag `next`; that paragraph is gone. The
peer range on `@umriss-ui/core` is `^0.3.1`, the core released beside it.

---

## 0.2.0 – The first release (Sep. 2026)

No longer a release candidate: the tag `next` is gone and
`pnpm add @umriss-ui/table @umriss-ui/core` is the whole install line.

**Nothing in the package changed for it.** The source of `0.2.0` is the source
of `0.2.0-rc.1`, line for line. What moved is outside it: `@umriss-ui/core`
released `0.3.0`, and the candidate on the registry peers on `^0.2.0` — so an
application taking both would have been told they do not fit. They do; the
range was simply older than the core beside it. Released together with
`@umriss-ui/core` 0.3.0, `@umriss-ui/charts` 0.3.0 and `@umriss-ui/schedule`
0.1.0, and peering on `^0.3.0`.

---

## 0.2.0-rc.1 – Styles that load themselves, and touch nothing else (Sep. 2026)

Delivery report for `.scratch/styles-without-side-effects/spec.md`, the table's
share (ADR-0021). It takes `@umriss-ui/core` `0.2.0` as its peer: the table's
styles read the tokens that `@umriss-ui/core` now loads by itself.

### Changed

- **No stylesheet imports any more.** `dist/table.js` imports its own
  stylesheet, and `@umriss-ui/core` imports core's. `@umriss-ui/table/styles.css`
  stays exported and is optional.
- **Cascade layers, own elements only.** The table's rules lie in
  `umriss.base` and `umriss.components` and select only its own elements. The
  frame, toolbar, pagination and alarm list carry their text context; sort
  button, filter button and focusable header cell carry the focus ring; the
  scroll containers their scrollbars.
- **Light and dark follow the application's `color-scheme`**, through core's
  tokens.

---

## 0.2.0-rc.0 – One language, one scope

Delivery report for `.scratch/english-and-umriss-ui/spec.md`, the table's share.

- **The package is called `@umriss-ui/table`**, and it takes
  **`@umriss-ui/core`** as its peer — the package that was `@umriss/ui` and now
  lies at `packages/core`. The npm scope moved from `@umriss/*` to
  `@umriss-ui/*`, the org actually secured for this library. Nothing was ever
  published under the old names — all three returned 404 from the registry — so
  there is no alias and no deprecation window, and the version number stays where
  it is. An import line changes from `@umriss/table` to `@umriss-ui/table` and
  from `@umriss/ui` to `@umriss-ui/core`; nothing else about the call changes.
- **Every identifier and every document is English** (ADR-0018, which supersedes
  ADR-0015). The hook is `useTable`, the model `tableModel`, the companion
  `useCompanion`, the alarm model `alarmModel`; `src/kern/` is `src/model/` —
  not `core/`, which would name both the package and this layer, one grep with
  two answers. The long prose headers that carry the design reasoning were
  translated, not shortened.
- **The library ships two wordings, English by default** (ADR-0019). The table
  reads its texts out of the wording of `@umriss-ui/core`, as it always did, so
  its labels are now English by default: the column menu, the search, the export,
  the row actions, the empty state, the conditions in the table toolbar and the
  ratio "43 of 1.204". The German that used to be the default is unchanged and
  ships as the subpath `@umriss-ui/core/wording/de`; one `UmrissProvider` with
  it switches both packages back at once.
- **The formats are still `de-DE`**, so the default renders English words around
  German digits — "43 of 1.204", a date as "17.03.2026". A locale is not a
  language, and changing it is its own decision with its own pass over the
  baselines; ADR-0019 records this rather than hiding it. An application that
  wants otherwise passes `formats` to the `UmrissProvider`, and the table's tests
  prove the cells use it rather than formatters of their own.
- The licence is MIT, and a `LICENSE` file ships in the package.

---

### Changed — the values, not only the names

- **The alarm lifecycle.** `LifecycleState` is `"active-unacknowledged"`,
  `"active-acknowledged"`, `"resolved-unacknowledged"`,
  `"resolved-acknowledged"`; `Transition` is `"raised"`, `"acknowledged"`,
  `"resolved"`; `Priority` is `"high"`, `"medium"`, `"low"`. In the DOM,
  `data-zustand` is `data-lifecycle` and `data-prioritaet` is `data-priority`.
- **The limit model's wire format** follows `@umriss-ui/core` and
  `@umriss-ui/charts`: `data-urteil` is `data-verdict`, and `VerdictColumn`
  reads `assessment.verdict` and `assessment.excess`.
- **Freshness** is `"fresh" | "stale" | "lost"`, and the `freshness` prop of
  `AlarmList` takes `{ stale, lost }` instead of `{ alt, abgerissen }`.
  `data-aktualitaet` is `data-freshness`.
- **The `virtual` prop is `{ rowHeight, overscan }`**, not
  `{ zeilenHoehe, puffer }`.

### Fixed

- **Virtualisation never measured a real row.** `useVirtual` in
  `@umriss-ui/core` looked for `[data-zeile]`, which the table does not write —
  its rows carry `data-row`. The measured row height therefore stayed at the
  `rowHeight` passed as a starting point, and the filler rows that hold the
  scrollbar at the right length were sized against it. Two visual tests had been
  failing on this.

## 0.2.0-rc.0 – Column filters that do not shift the table

Delivery report for `.scratch/table-filters/spec.md`.

### Added

- **`columnFilter({ matches, Input, describe })`**: a filter an application
  writes itself — its check, its panel, the text of its condition. It is bound to
  a value type, not to a row kind; the compiler accepts it at a column only if
  that column's value fits. The table shows it, counts it and resets it like any
  other. `matches` is never called for an absent value, and an absent value
  satisfies no condition of its own. The list filter is built with the same
  interface.
- **`filter="range"`**: two bounds on a column, both inclusive, each may stay
  open. Over a number two number fields that take effect while typing — if "from"
  lies behind "to" they are invalid and the condition stays the last valid one —
  and over an instant the range picker. The bounds of an instant are calendar days
  in local time: "to 30.09." includes the whole of 30.09. An absent value never
  fits. The compiler allows `"range"` only on numbers and instants.
- **`t.filter` and `t.setFilter(column, condition | null)`**: read and set
  conditions from outside, for instance out of a tile "3 blocked". Typing happens
  at the field of the row — a list of its values, and for numbers and instants a
  range as well; an id that is no field name takes any condition. A condition
  that does not fit the kind of the filter is passed over with a warning in
  development. A change resets to page one.
- **`conditions` in the view**: `initialView` sets them for the first render,
  without the unfiltered table flashing up; `t.view` reads them back. A condition
  for an unknown column falls out.

### Changed

- **`filterWerte` and `setFilterWerte` are `t.filter` and `t.setFilter`.** The
  condition of a list filter is the chosen values themselves, an absent one as
  `null` — no longer the keys `"wert:…"`.
- **Conditions stand in the table toolbar**, no longer in a row of their own
  between the toolbar and the header. On the left, behind whatever is placed in
  it, stands one tag per condition — a click opens the panel of its filter, the
  cross lifts it — and on the right the ratio "43 of 1.204" in a status a screen
  reader announces, and "Reset". A table with a search or a column filter has a
  table toolbar even where none is placed: it then carries only the conditions,
  the ratio and "Reset"; the number of the selection and its bulk actions belong
  to a toolbar somebody put there. A `Toolbar` standing behind the table with `of`
  registers only after the first frame (`ToolbarProps`).
- **The search no longer appears as a condition.** It still counts, and "Reset"
  empties it.
- **`filter="list"` only on values with a text form.** On an array or an object
  the compiler rejects it; at runtime no filter appeared there even before.
- **The application's filter is called `preFilter`** and is what its name says:
  it determines which rows the table has at all. It never appears as a condition,
  "Reset" leaves it standing, and it never belongs to the view. The ratio "43 of
  1.204" counts only the rows it admits, the list filter offers only their
  values, and a table it leaves empty shows `empty` instead of "Nothing matches
  the search and filters". `filter` remains as the deprecated name for one minor
  version.
- **A change of the pre-filter no longer resets the page.** The page stays
  standing and is clamped to those that exist. Whoever wants to start at page one
  after a change calls `t.setPage(1)`. A pre-filter determines the rows of the
  table; whoever reset on every change of the admitted rows reset on every data
  refresh.

### Fixed

- **The table moved down on the first keystroke** (D1): the strip of active
  filters came into being with the first condition as a row of its own above the
  header and disappeared again when emptied. A browser check now holds that the
  header stays put while searching, filtering and resetting.
- **The search stood there twice** (D2): in its field and as a condition
  "Suche: …" beside it.
- **A condition outlived its column** (D6): when a filtered column left the JSX,
  its choice stayed in the state, went on counting as a restriction in the empty
  state, and took effect again when the column came back. The condition now goes
  with the column. A hidden column is still there and keeps its own.
- **A filter written in the call made the table crash** (D4): `filter: (z) => …`
  yielded "Too many re-renders" on the first render, because a change of its
  identity reset the page while still rendering. The documentation demanded only
  `useCallback`. `preFilter` may stand in the call.
- **The list filter offered values the application's filter excludes** (D5) —
  under a filter by plant, the values of the other plants.
- **Figures and the empty state counted excluded rows** (D3): the ratio named all
  rows, and where the application's filter alone left the table empty it offered
  "reset everything" — which left the table empty.

### Removed

- **The view as search parameters.** `alsSuchparameter`, `ausSuchparametern`,
  `AusSuchparameternOptionen`, `t.suchparameter` and the text form of
  `initialeAnsicht` have gone. The table writes no part of its state into the
  address: what the URLs of an application contain the application decides. What
  remains is the view as an object — `initialView` on the first render, `t.view`
  to read it back — which an application can keep wherever it likes. Whoever
  wants to go on using the address writes the few fields of `TableView` into it
  themselves.

---

## 0.1.0 – A table, declared the way it reads (never published)

Delivery report for `.scratch/umriss-table/spec.md`, tickets 01–13 (ADR-0016,
ADR-0017). The package depends on `@umriss-ui/core` as a peer and imports only
its public entry; it has no runtime dependencies.

`@umriss-ui/core` has no table any more (ticket 14, `@umriss-ui/core` 0.9.0).
Model, export, view, selection and the alarm model stand only here; their
behaviour tests run against this package's demo
(`.scratch/table-demo/spec.md`).

### Fixed before publication

- **The sticky row header sticks where it belongs**, even when every column has a
  `width` and the table is wider than their sum. Until then the table layout
  distributed the excess over the selection and expander cells as well; they grew
  wider than the 34 px the sticky offsets are computed from, and when scrolling
  sideways the row header slid over the expander. Found by the demo's browser
  suite — jsdom knows no layout.
- **The label of a condition in the filter strip** ("Suche", "Status") stands in
  the secondary type rather than the muted one. On the surface of the tag the
  muted type held 4.5:1 in neither theme (3.09:1 light, 3.74:1 dark). Found by
  the demo's accessibility check, which saw a table with a condition at rest for
  the first time.

### Added

- **`useTable(rows, options)`** derives the row kind from the rows and gives out
  the parts that need it: `Table`, `Column`, `VerdictColumn`, `RowDetail`,
  `RowActions`, `Action`. With them the state — filtered and visible rows,
  search, sort levels, page, hidden columns, order, widths, expanded rows, list
  filters, selection —, the view as an object (`view`) and as text
  (`suchparameter`) and `asCsv()`. Options: `rowKey`, `pageSize`, `defaultSort`,
  `filter`, `initialView` (also as text out of the address bar), `virtual`,
  `selection`.
- **A column is an element** with exactly one value — a field name or a function
  with an `id` — and optionally its presentation as `children(value, row)`.
  `children` is not called for an absent value; without `children` the type of
  the value decides text, alignment, sorting and export. `format` chooses a
  standard presentation (`"prozent"`, `"anzahl"`, `{ decimals }`, `"datum"`,
  `"zeit"`, `"datumZeit"`), `footer` sums or averages over the filtered set,
  `rowHeader` names the row, `filter="list"` offers the values that occur,
  `sortValue` and `exportValue` sort and write a value that has no order of its
  own. The compiler rejects a mistyped field name, `footer` on text, a date format
  on a number, and a missing renderer for an array.
- **The table renders its rows itself**: hiding and reordering act on header,
  body and footer at once. Props: `selectable`, `stickyHeader`,
  `stickyRowHeader`, `striped`, `density`, `maxHeight`, `empty`, `loading`,
  `rowProps`, `ariaLabel`.
- **`column<P>(…)`** — a column bound to a property instead of to a row kind, to
  be spread into `Column`.
- **Unbound parts** `Toolbar` (with the bulk actions of the selection), `Search`,
  `ColumnMenu` (show, hide, arrange), `Export` (download or `onExport`),
  `Pagination`; placed inside the table or with `of={t}`.
- **`VerdictColumn`** — a numeric value against a `LimitSet`, with a character, a
  word and the excess; sorted by severity or with `sortBy="value"`.
- **`AlarmList`** and **`alarmModel`**, taken over from `@umriss-ui/core` and
  expressed in the same interface. The props are English here: `view`,
  `selection`, `onAcknowledge`, `asOf`, `freshness`.
- `alsSuchparameter`, `ausSuchparametern`, `useTableSelection` and their types.

### Worth knowing

- **A table pages only when a `Pagination` stands.** Without one it shows the
  whole filtered set; `pageSize` applies as soon as there is a bar.
- The table renders in the browser. Server-side rendering is not foreseen.
- A `Column` out of a different `useTable` call can be placed into a table
  without the compiler objecting — JSX does not check children against their
  parents. In development the table warns.
