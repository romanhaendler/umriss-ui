# From 0.56 to 1.0

What a caller changes on the way from `0.56.0` to `1.0.0`, assembled from the packages' changelogs: every entry
under "Changed" of `0.57.0` to `0.61.0` with its migration line. Whoever comes from an older version reads the
changelogs up to `0.56.0` first.

**The way.** Move to `0.61.0`. There every renamed prop, value, type, field,
export and token still works under its old name and warns once in development, naming the new one. Work
through the warnings until none is left; an application that runs on `0.61.0` without a warning runs on
`1.0.0`, which removes the old names and changes nothing else. The seven packages move together under one
number, so they are raised together.

**Where the warnings are.** In development only: a production build says nothing. Several appear only when the
old name is used, not when the page loads: a menu item's tone when the menu opens, `onClear` when the cross is
pressed, `t.asCsv()`, `t.foldAll()` and `catalogue()` when they are called. So click through the application
once on the development server, with the console open, before calling it clean. A renamed type (`Key`, `Side`,
`Align`, `Direction`, `GroupByBase`, `GroupByComponent`, `OwnAggregate`) warns nowhere and still compiles on
`0.61.0`: search for it.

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

## `@umriss-ui/calculation`

### In 0.57.0

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

## `@umriss-ui/dashboard`

### In 0.57.0

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### In 0.58.0

- **`catalogue()` in `useDashboard`'s return is `openCatalogue()`.**
  - Migration: Call `openCatalogue()`; `catalogue()` works for this minor with a warning and is removed in 1.0.0. The prop `catalogue` of `Dashboard` stays.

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
