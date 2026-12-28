# From 0.56 to 1.0

What a caller changes on the way from `0.56.0` to `1.0.0`, assembled from the packages' changelogs: every entry
under "Changed" of `0.57.0` to `0.65.0` with its migration line. Whoever comes from an older version reads the
changelogs up to `0.56.0` first.

**The way.** Move to `0.65.0`. There every renamed prop, value, type, field,
export and token still works under its old name and warns once in development, naming the new one. Work
through the warnings until none is left; an application that runs on `0.65.0` without a warning runs on
`1.0.0`, which removes the old names and changes nothing else. The seven packages move together under one
number, so they are raised together.

**Where the warnings are.** In development only: a production build says nothing. Several appear only when the
old name is used, not when the page loads: a menu item's tone when the menu opens, `onClear` when the cross is
pressed, `t.asCsv()`, `t.foldAll()` and `catalogue()` when they are called. So click through the application
once on the development server, with the console open, before calling it clean. A renamed type (`Key`, `Side`,
`Align`, `Direction`, `GroupByBase`, `GroupByComponent`, `OwnAggregate`) warns nowhere and still compiles on
`0.65.0`: search for it.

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

### In 0.64.0

- **`Select` whose value matches no option shows an empty field,** no longer its first option. Nothing is posted and `required` blocks the form; an uncontrolled `defaultValue` shows once its option arrives.
  - Migration: Give the first option's value where it was meant to show.
- **`Select`, `Combobox` and `MultiSelect` say "No options" for a list without options,** and "No matches" only after a search. A given `emptyText` stands for both, as before.
  - Migration: Nothing, unless a test reads the old text.
- **`NumberInput` reads a number as it was typed, whichever separator,** or keeps the text and marks it. With both "." and "," the last is the decimal sign; a single one that cannot group is the decimal sign in every language; otherwise the language decides. The group signs the field wrote itself only group. With `decimals={0}` a fraction is marked, not run together.
  - Migration: "1234,5" typed in English is now 1234.5, no longer 12345. A text that is no number reports `null` while typed and stays, marked; it no longer snaps back.
- **A narrow `NumberInput` hides its steppers** where its number would not stand beside them.
  - Migration: Nothing; the arrow keys step as before.
- **`TimeInput` leaves an erased part empty** and reports nothing while the focus is inside. Left with every part empty it reports `null`, with only some empty the old time comes back.
  - Migration: `onValueChange` may now be called with `null` when the reader empties the field.
- **A time or a colour that is none marks the field** ("24:00", "14:75") and is not reported; it was clamped or thrown away. A typed date that is refused shows its reason under the field.
  - Migration: Nothing; a paste that was clamped before now leaves the value as it was.
- **`FileInput` with `multiple` adds a further choice or drop to the files it has;** the same file stands once. Without `multiple` a choice replaces the file, as before.
  - Migration: Where a new choice is to replace the list, set `value` to the new files.
- **A `Combobox` left with an option's label typed in full takes that option,** case and accents aside where only one matches.
  - Migration: Nothing; text that names no whole label is dropped as before.
- **`Textarea`: `rows` and `maxRows` count lines of text,** with the padding on top; at `sm` the text starts 12 px in.
  - Migration: Give one row less where the old height is wanted.
- **`Slider` and `RangeSlider` are as tall as the other fields** (32 px, 26 at `sm`). A narrow one keeps its track and writes the readout below; marks beyond `min` and `max` are left out, and labels at the ends read inwards. Under a finger the line takes the nearer thumb.
  - Migration: A layout that counted on the 20 px height gets 12 px more per slider.
- **`ColorPicker`'s panel is sized in rem,** and its R, G and B fields have no steppers.
  - Migration: Nothing; typing and the arrow keys stay.
- **`loading` no longer widens a `Button`:** the spinner takes the icon's place or lies over the label, which stays the button's name but is not visible.
  - Migration: A text to be read while loading belongs beside the button.
- **A `Button` is never wider than its place,** and a long label ends in an ellipsis.
  - Migration: `max-width: none` for a button that should run out of its place. Text beside an icon now stands in a span of its own.
- **A `Popover`, and everything built on it, follows its anchor and its content** when they move or grow, and calls `onOpenChange(false, "clipped")` when the anchor leaves the page. A `max-width` in its `className` applies, and a `Menu` is at most 280 px wide.
  - Migration: Hand the new element to `anchorRef` where the anchor is replaced while the popover stays open; set a `max-width` where a wider menu is wanted.
- **A popup takes its anchor's `color-scheme`** (ADR-0021).
  - Migration: Set `color-scheme` in the popup's `className` to override it.
- **Escape with a tooltip standing takes the tooltip only.**
  - Migration: A test that closes a dialog by Escape while a tooltip shows presses it twice.
- **`Modal` and `Drawer` enter and leave by transitions,** no longer by keyframe animations, so that one opened again while it closes does not flash.
  - Migration: CSS of your own that overrode their `animation` overrides `transition`.
- **A `LanguageProvider` or `UmrissProvider` inside another changes only what it names;** what it left out went back to English and to the defaults.
  - Migration: Pass `DEFAULT_WORDING` and `DEFAULT_FORMATS` to return to English inside another language.
- **Counts of 1,000 and more are grouped in every sentence** ("3,333", German "3.333"). Wording functions with a count take it as written as an optional last argument, `formatted`; `formatDuration` takes `options.count`.
  - Migration: An entry of your own writes `formatted ?? count` to group; without the change it keeps writing the raw number.
- **The English and the German wording were read through.** A date bound reads as a rule ("Must be between X and Y"), the colour panel's contrast "Enough" or "Too low", range panels say "date range", messages about a file, a number or a date name what is wrong, and counts of one stand in the singular. German says "anzeigen", "ausblenden" and "ausgewählt" throughout.
  - Migration: Tests that look for the old words need the new ones.
- **The key of a collapsible `Card` is named "Hide …" or "Show …" with the card's title** and ends at the content's edge.
  - Migration: A test finds it by the new name.
- **A `Link` without `size` is as large as the text around it,** and underlined inside a `p`, a `Text` or an `Alert`.
  - Migration: Give `size` where it is to differ from its text.
- **`Meter` with a value that is not finite draws an empty track and "—"** and says "No value", instead of 0 %, 100 % or "NaN%".
  - Migration: Pass 0 where nought is meant.
- **`Stat`'s edge lies outside its box like a `Card`'s,** and a middle dot parts the freshness word from its age.
  - Migration: A style that set the tile's `border-color` sets its `box-shadow`.
- **`Avatar` shows two initials at most.** Emoji and flags stay whole, leading punctuation is skipped.
  - Migration: Nothing.
- **The neutral ground of `Badge` and `Tag` is a translucent tint of the text colour,** so that it stands on any ground.
  - Migration: Nothing, unless `--u-color-surface-sunken` was used to restyle it.
- **The words of a `Tab` and the content of a `TabPanel` stand 4 px in,** as a `Breadcrumb`'s do.
  - Migration: Drop a padding of your own that made up for the ring.
- **A `Splitter` is layout-contained:** `position: fixed` inside a pane is placed against the splitter, no longer the window.
  - Migration: Portal a full-screen view or a fixed bar out of the pane.
- **`Breadcrumb` folds its first level as well** where the place is too narrow for the current page.
  - Migration: Nothing.
- **Labels, hints, `RadioGroup`, `Card` and `Stat` keep their own alignment in a centred parent.**
  - Migration: Centre them with a `className` where that was wanted.
- **`--u-font-mono` names SF Mono and Menlo before Cascadia Mono,** so that Chromium on macOS no longer sets figures in Courier where Geist Mono is not loaded.
  - Migration: An application that loads Geist Mono loads its weights 400, 500 and 600.

### In 0.65.0

- **A read-only field looks read-only:** `Input`, `Textarea`, `NumberInput`, `TimeInput` and `Combobox` stand on a quiet ground with a weak edge, their text at full strength. Steppers and the chevron, which would do nothing, are gone.
  - Migration: Nothing; a style of your own for read-only fields may now be superfluous.
- **A `Popover` closes on a Tab past its last control,** and on a Shift+Tab before its first, and the focus goes on from its trigger.
  - Migration: Pass `closeOnTabOut={false}` to a panel that has to stay open.
- **`Checkbox` in a small place has the small label.**
  - Migration: Pass `size="md"` where the larger label is meant.
- **`ConfirmDialog` has the role `alertdialog`,** so that a screen reader announces the question with its sentence.
  - Migration: A test that finds it with `getByRole("dialog")` looks for `"alertdialog"`.
- **`Checkbox`, `Switch`, `Slider`, `RangeSlider` and `FileInput` no longer take `readOnly` in TypeScript.** The browser ignores it on them, and so did they.
  - Migration: Drop the prop, or use `disabled` where the control must not change; a controlled box without a handler takes `onCheckedChange` or `defaultChecked`.
- **`compareText` of the formats orders the numbers inside a text by their value:** "item 9" before "item 10".
  - Migration: Compare with `Intl.Collator` where the digit-by-digit order is meant.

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

### In 0.64.0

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

### In 0.65.0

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

### In 0.64.0

- **A hover or a click names only what the x axis shows,** no reading beyond a zoomed or panned edge or a fixed domain. A bar or box cut by the edge is named under the pointer.
  - Migration: Widen the `domain` where `onSelect` is to receive such readings.
- **Panning stops at the end of the axis' domain and data** instead of running into an empty plot.
  - Migration: Widen the x axis' `domain` to let readers pan further; `setView` still reaches any span.
- **A tooltip with more series than the chart is high keeps the rows nearest the pointer** and counts the rest in a last line.
  - Migration: A `ChartsWording` written out in full gains `moreRows`.
- **Values are written as finely as their axis:** where it steps finer than 0.01, tooltip, data table and summary take its places plus one. A value too small for plain decimals reads "5·10⁻⁹", no longer "5E-9", and zero reads "0".
  - Migration: Give the series or its y axis a `format` or `tickFormat` to keep another precision.
- **Daily data is written as dates,** "26 Mar 2026" instead of "26 Mar 00:00", in tooltip, data table and announcements.
  - Migration: Tests that look for the old text need the new one.
- **Numeric axes may end at other round values and show more ticks;** a bar below zero gets the headroom a bar above gets, and beside bars, boxes or cells the x domain is widened only where a mark would be cut.
  - Migration: Fix `domain` or `tickCount` where an axis has to stay as it was.
- **A category name is not cut to fewer than four characters** or into two equal names; fewer names are written instead. Rows are cut in their middle where their ends would read alike.
  - Migration: Nothing; the whole names stay in the tooltip and the data table.
- **The marked points of a `ControlChart` without `violationName` are called "Outside the limits"** in legend and tooltip, not "Series n".
  - Migration: Pass `violationName` to keep another name. A `ChartsWording` written out in full gains `violations`.
- **A `Matrix` writes its labels dark or white by the cell,** in the theme's text or surface colour where one reads at 4.5 : 1. With `encoding="marks"` and under forced colours a gradient is hatched by density.
  - Migration: Nothing.
- **The data table's caption names the first and the last row.** `tableCaption` receives that stretch; `seriesList`, `moreRows` and `outlierList` get their counts formatted as a further argument.
  - Migration: Nothing, unless a test reads the caption.
- **Over bars, limit lines and courses have a rim of the ground's colour;** of states closer than a pixel the one coloured as alarm or warning shows, else the longest.
  - Migration: Nothing.
- **The wording was read through:** the zoom help says that 0 shows everything again; in German "In Ordnung", "anzeigen" and "ausblenden". Console warnings name the way out.
  - Migration: Tests that look for the old words need the new ones. A `ChartsWording` written out in full gains `seriesWithoutName`.
- **Escape takes a pointer's tooltip although the plot is not focused.**
  - Migration: A dialog around a chart with an open tooltip closes on the second Escape.
- **A visible span without any point shows the `empty` message.**
  - Migration: Nothing.

### In 0.65.0

- **New series colours,** each with a light and a dark value, told apart with normal vision and under deuteranopia, protanopia and tritanopia; a test computes it. The first stays blue.
  - Migration: To keep the old ones, set `--u-chart-1` to `--u-chart-6` to `#2563eb`, `#db2777`, `#059669`, `#d97706`, `light-dark(#7c3aed, #8b5cf6)` and `#0891b2`.
- **Control limits are darker** than the axis, still neutral and solid.
  - Migration: Nothing; pictures of control charts change.
- **"No data" takes core's secondary text colour** where core is loaded.
  - Migration: Nothing.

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

### In 0.64.0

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

### In 0.65.0

- **A printed schedule has every lane,** over as many sheets as it takes, the time axis on each and no lane parted by a sheet's end. Only the lanes in view were printed before.
  - Migration: Nothing; a long plan takes more sheets.
- **A tap on a bar shows its tooltip;** a tap elsewhere or a scroll takes it away.
  - Migration: Nothing.
- **The whole head of a group folds it,** not the chevron alone.
  - Migration: Inside a group's label, use a button for an element with a click of its own; any other click there folds the group too.
- **Loading before the first work stands a placeholder bar in each lane** instead of dimming an empty plan, and "No data" is a small, quiet line.
  - Migration: Nothing.

## `@umriss-ui/calculation`

### In 0.57.0

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### In 0.62.0

- **Float remainders are taken off every derived number:** `0.3 − 0.1 − 0.2` is 0 and divides as zero, and `0.1 + 0.2` stands on a bound of 0.3 instead of beyond it. Limits, targets and verdicts of such values change.
  - Migration: Nothing; a verdict that changes was raised by the remainder.

### In 0.64.0

- **A folded line's formula is left out below 4rem of room,** and on a narrow surface a level too deep to be indented draws no line.
  - Migration: Nothing.
- **A target reads "above the target of 85%",** no longer "above target 85 %", and missing values are listed as "A, B and C".
  - Migration: Tests that look for the old words need the new ones.
- **A number of 10^15 or more is written with an exponent.**
  - Migration: Nothing.

### In 0.65.0

- **A line that misses its target on the side its limits guard shows no "OK",** neither as a badge nor in its sentence. Between two limits, and with a limit broken, the verdict stands as before.
  - Migration: Nothing; a test that finds `data-verdict="ok"` on such a line finds none.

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

### In 0.64.0

- **Escape in the editing mode ends a drag, a menu or an untouched draft only.** A draft with changes, or with steps to redo, stays, and the key does not reach a dialog around the dashboard.
  - Migration: Call `cancel()` of `useDashboard` where Escape was to discard a changed draft; the reader presses Cancel.
- **A cut widget title is named by a tooltip** instead of unfolding over the content; the first long press shows it.
  - Migration: Nothing.
- **On paper a widget is as tall as its content,** and one longer than a sheet breaks.
  - Migration: Content that was meant to be cut in print needs a print rule of its own.
- **In the editing mode a title keeps eight characters:** the size's word gives way first, then "Locked" becomes a padlock named by it.
  - Migration: Nothing; screenshots of the editing mode change.
- **The size entries of a widget's menu carry the menu's own tick** and read "Small, ¼ of the width".
  - Migration: Remove a tick or dot you draw yourself inside a `menuitemradio` or `menuitemcheckbox` entry.

## `@umriss-ui/alarms`

### In 0.57.0

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### In 0.58.0

- **`freshness` on `AlarmList` and `AlarmBanner` is `ages`.**
  - Migration: Pass `ages`; `freshness` works for this minor with a warning and is removed in 1.0.0.
- **`alarmModel`, `AlarmProjection`, `alarmColumns`, `ALARM_COLUMNS` and `DEFAULT_ORDER` are experimental.**
  - Migration: Nothing now; they may change in a minor.

### In 0.64.0

- **Under a filter the list's number is that of the whole list and says that it is filtered,** and the empty text names the filter. The projection carries `unfiltered`.
  - Migration: A test that reads the number inside the live region finds it beside the region now.
- **After an acknowledgement from the banner, Enter and Space do nothing for 500 ms,** so that the alarm that moved up is not taken unseen. The second click of a double click and a held key acknowledge nothing either.
  - Migration: Nothing, unless a test presses the key twice at once.
- **Counts read "3 active unacknowledged alarms"** in the list, the banner and under a filter.
  - Migration: A test that reads the old sentence takes the new one.
- **"Raised" shows the time alone on the as-of day,** and durations count days.
  - Migration: A test that reads the date in the column expects the time.
- **In a pane too low for them the list keeps its head and three whole rows,** and what holds it scrolls.
  - Migration: Give a pane that must not scroll room for three rows, the bar and the pager, or pass `maxHeight`.
- **The state column takes the width of its longest state,** the actions of list and banner stand together at the end of their line, and the pale phase of a flashing priority mark is half as strong, its number readable.
  - Migration: Nothing; screenshots of both change.

### In 0.65.0

- **"No alarms" is one small, quiet line,** as in table, charts and schedule.
  - Migration: Nothing.
- **The bulk acknowledgement asks in an `alertdialog`.**
  - Migration: A test that finds the question with `getByRole("dialog")` looks for `"alertdialog"`.

## What looks different

Nothing warns for these, and no code changes; they are named so that a screenshot test is not a surprise.

- **`AlarmBanner` draws its border** (since `0.57.0`): it read a token that did not exist. The banner is two pixels
  taller, and what stands below it sits two pixels lower.
- **Spacing grows with the root font size** (since `0.58.0`): at a 16px root nothing moves; at another root the
  space scale, the icons, the buttons' paddings and the widths of modal, drawer and toast follow the text.
- **Nearly every component moved by a pixel or two** (since `0.64.0`): text stands on its line's middle, frames and
  rings are drawn whole, `Slider` is as tall as the other fields, words that did not fit wrap or end in an ellipsis,
  and printed pages are laid out anew. Renew the pictures after looking at them.
- **Charts draw six new series colours, and read-only fields a quiet ground** (since `0.65.0`); control limits are
  darker, and "nothing here" is one small line everywhere.
