/* The outline of the demo of @umriss-ui/table - in one place.

   It is data, not markup: sidebar, overview, jump palette, page head, props
   tables and the screenshot suite all read from it.

   One page per feature. The table is ONE component with two dozen things to
   say, which is the schedule's case and not core's (CONTEXT.md, **Page**): a
   page per component gave `Table` nineteen examples and `Column` twelve, and a
   reader who came for grid mode read past sorting, density and a server to
   reach it.

   A feature that is a part imported by name - `Search`, `ColumnMenu`,
   `Export`, `Pagination`, `Toolbar`, `RowDetail`, `RowActions` -
   keeps that name as its page name, and its address stays what it was. `First
   table` stands at `/first-table/`, and the props of the hook stand there in
   full: that is where a reader looks up what `useTable` takes.

   The rubrics sort by what the reader is about to do - build columns, find
   rows, work in cells - not by how a part is built.

   What is NOT here: the examples. They come from the files under
   `demo/examples/` and from nothing else. */


import { addresses, apiIndexRubric } from "@umriss-ui/demo/outline";
import type { Moved, Rubric } from "@umriss-ui/demo/outline";

export type { Rubric, Page } from "@umriss-ui/demo/outline";

/** A control of @umriss-ui/core that a table part is built from: its keys
    apply where the part stands (`keysOf`). */
const core = (name: string) => ({ name, page: `@umriss-ui/core#${name.toLowerCase()}` });

export const OUTLINE: readonly Rubric[] = [
  {
    id: "getting-started",
    name: "Getting started",
    sentence: "What an application sets up once, before its first table.",
    pages: [
      {
        id: "installation",
        name: "Installation",
        sentence: "Two packages, no stylesheet to import, and one hook that turns an array of rows into a table.",
        about: [
          "The command brings the core package along, a peer dependency: the table reads its provider, its formats and its wording (ADR-0016). React 19 or newer is a peer as well and stays the application's own.",
          "There is no stylesheet to import. The table loads its own, and the core package loads the tokens it reads; both lie in cascade layers, so the application's CSS wins. `@umriss-ui/table/styles.css` stays exported for setups that link stylesheets by hand.",
          "Under a finger the toolbar, pagination and row actions are 26 px; `@umriss-ui/core/touch-scale.css` makes them 44 px, in any import order – see core's Installation.",
          "A table is read by default: a native table, where every control is one Tab away and a screen reader keeps its table keys. Grid mode makes it one Tab stop whose cells the arrow keys walk, and it is the mode for editing. Switch it on only where people work in the cells (ADR-0034).",
        ],
        keysOf: ["first-table"],
        types: [],
        exports: ["useTable"],
        installs: true,
      },
      {
        id: "first-table",
        name: "First table",
        sentence: "Rows of records to scan, sort, search and select (also called a data table or data grid). Reach for it when people compare many records by the same fields; from a few rows to a million on a server.",
        about: [
          "`useTable` takes the rows and hands back the `Table` and the `Column` that belong to them, so a column can only name a field the row has. The rows are one object per row in an array; anything else (an object of columns, an Arrow table, a typed array) is read as no rows, shows the empty state and warns once in development, and `Array.from` makes rows of an Arrow table or a typed array. The parts that touch no row, such as `Toolbar` or `Search`, are ordinary imports.",
          "Every option of the hook and every prop of the table stands in the tables below; each feature has a page of its own in the sidebar.",
        ],
        alternatives: [
          { when: "Measured values read against their limits", use: "verdictcolumn" },
          { when: "Three or four key figures side by side", use: "`Stat` from @umriss-ui/core" },
        ],
        limits: [
          "No cell range selection and no built-in undo: an edit is reported, never applied, and the application owns the rows; undo is a recipe over the reported edits (ADR-0032).",
          "No pivot: compute the pivoted rows and map one computed column per key from the data, as in [a matrix with row and column totals](#/aggregate) (ADR-0032).",
        ],
        keys: [
          { key: "Enter / Space", action: "On a sortable header: sorts by the column, in its `firstSort` direction (ascending unless the column says `\"desc\"`); pressed again, the other way." },
          { key: "Escape", action: "Closes the tip that shows a cut value whole, and nothing else: a dialog or a panel the table stands in takes the next one." },
        ],
        accessibility: [
          "A native `table`, named by `aria-label`: without it a screen reader announces a table with no name, so pass one, the more so where a page holds two. The `rowHeader` column's cells are row headers, so a reader names the row as it moves along it, and the row's checkbox, expander and actions are named after it too.",
          "A sortable header holds a button, and its cell carries `aria-sort`, so the reader says which column orders the rows and in which direction. While `loading` is set the table is `aria-busy`.",
          "A value cut short at the edge of its cell shows whole in a tip, under the pointer and on keyboard focus alike; the pointer can move onto the tip and rest there. A cut column name is a tab stop where nothing else makes it one. The cell's text is the whole value all along, so a reader never meets the cut.",
        ],
        types: ["TableProps", "TableOptions", "TableSnapshot"],
        exports: ["useTable"],
      },
      {
        id: "provider",
        name: "Provider",
        sentence: "Set the table's wording, formats and density once for the whole application, at the core package's `UmrissProvider`.",
        about: [
          "The table has no provider of its own: it reads the one of @umriss-ui/core (ADR-0016). German wording ships as `@umriss-ui/core/wording/de` (ADR-0019). Import it from there: `import { UmrissProvider } from \"@umriss-ui/core\"`.",
        ],
        keysOf: ["first-table", core("Input"), "columnmenu", core("Button"), core("DatePicker")],
        types: [],
        exports: [],
      },
    ],
  },
  {
    id: "columns",
    name: "Columns",
    sentence: "What a column reads, how it shows it, and how wide it stands.",
    pages: [
      {
        id: "column",
        name: "Column",
        sentence: "One value per row, read from a field or computed. Everything the table does with a column (sort, search, export, total) works on that value, never on what the cell shows.",
        about: [
          "Without a presentation the value type decides: text on the left, numbers right-aligned with tabular figures, points in time as date and time, truth values as a word.",
          "A computed value needs an `id`. One column is the row header: it names the row, cannot be hidden, and the row's checkbox and actions are read out with it.",
          "A computed `value` (like `sortValue`, `groupValue` and `rowKey`) may be written inline: a new function with the same source text counts as the same one, and nothing is recomputed. A closure that reads an outer variable which has changed reads as unchanged; carry the variable in the row data, or give the column a `key` that changes with it. Development warns once per column.",
          "A value sorts by its kind, and a string sorts as text: numbers given as strings are converted in the rows or given `sortValue={Number}`.",
          "A point in time is a `Date` in the row; an epoch number or an ISO string is converted there. A date format on a column that holds no `Date` shows the value raw, and in development the table says so once.",
        ],
        alternatives: [
          { when: "Restricting a column to some of its values", use: "filter" },
          { when: "A group key that should not be a column", use: "grouping" },
          { when: "A measured value read against a limit set", use: "verdictcolumn" },
        ],
        keysOf: ["first-table", "columnmenu", "rowactions", core("Checkbox")],
        accessibility: [
          "The `label` is the column header's text, and so what a screen reader says for every cell under it. The `rowHeader` column's cells are row headers: a reader names the row by them, and the row's checkbox and actions are named after them – “Select INC-1048”, “Open: INC-1048”. Without one, each of those says only its own word.",
        ],
        types: ["FieldColumn", "ColumnBase", "ValuePaths"],
        exports: ["useTable"],
      },
      {
        id: "formats",
        name: "Formats",
        sentence: "How a value looks in its cell: a standard format, a presentation of its own, an absent value and a long one.",
        about: [
          "A format or a presentation changes what the cell shows and nothing else: sorting, search, export and totals keep working on the value.",
          "`null`, `undefined` and `NaN` are an absent value: a muted dash, last in either sort direction, counted in no total. The presentation is never called for it; `absent` puts something else in the dash's place.",
        ],
        keysOf: ["first-table"],
        accessibility: [
          "A screen reader reads what the cell shows, not the value behind it: a format is read as formatted, and the absent value's dash is spoken as “No value”.",
          "A presentation that draws a component brings that component's role along – a `Meter` is a meter – and names it per row: give it a label that says the row, “Error budget used, Checkout”, or every cell of the column sounds alike.",
        ],
        types: [],
        exports: ["useTable"],
      },
      {
        id: "conditional-formatting",
        name: "Conditional formatting",
        sentence: "A cell drawn by its value: a bar, a colour scale, an icon or a verdict against a limit, each made of the library's components. Reach for it when a value should stand out by its size or by where it sits against a limit.",
        about: [
          "A rule set would be a second way to present a cell beside `children` (ADR-0017), so a presentation is written in its column, where the value and its row arrive typed. A class hook is not offered either: colours come from the tokens (ADR-0045), and a `color-mix` over them gives a scale.",
          "The colour is never the only sign. Each column says the value as well, in a word or a number, so a reader who cannot tell the colours apart reads the same thing.",
        ],
        alternatives: [{ when: "A measured value read against its limits, as ok, warning or alarm", use: "verdictcolumn" }],
        keysOf: ["first-table"],
        accessibility: [
          "A `Meter` in a cell is a `meter` with its value and the `label` it was given, “Utilisation, Checkout” for one, so a screen reader says what the bar measures and how much, row by row. Give each its own label: a bar named only by its column says the same words in every row.",
          "The colour is never the only sign: the bar, the icon or the verdict stands beside the value as a number or a word, so the cell reads the same to a reader who cannot see the colours.",
        ],
        types: [],
        exports: ["useTable"],
      },
      {
        id: "width-and-pinning",
        name: "Width and pinning",
        sentence: "How wide a column stands (resize it by drag or key), which columns stay in view while the table scrolls sideways (frozen or sticky columns), and a header that stays while it scrolls down.",
        keys: [
          { key: "Alt + → / Alt + ←", action: "On a resizable header: wider or narrower. Alt + Shift + → and Alt + Shift + ← take larger steps." },
          { key: "Alt + Home", action: "On a resizable header: fits the width to the content." },
        ],
        types: [],
        exports: ["useTable"],
      },
      {
        id: "presets",
        name: "Presets",
        sentence: "A column written once and used in many tables: as a preset spread into a column, or as a component that brings its own presentation.",
        keysOf: ["first-table"],
        types: [],
        exports: ["column"],
      },
    ],
  },
  {
    id: "finding-rows",
    name: "Finding rows",
    sentence: "How a user gets from many rows to the ones that matter.",
    pages: [
      {
        id: "sorting",
        name: "Sorting",
        sentence: "Order the rows by a column, and by further columns where the first ties. Reach for a sort order of your own where the value is an object.",
        keys: [
          { key: "Shift + click", action: "On a header: adds the column as a further sort level." },
        ],
        limits: [
          "In [server mode](#/server-mode) the table sorts nothing itself; the sort goes to the server in the request.",
        ],
        types: [],
        exports: ["useTable"],
      },
      {
        id: "search",
        name: "Search",
        sentence: "A text field that narrows the table to the rows containing what the user types (also called a quick filter or global filter). Put it in the toolbar, or anywhere on the page.",
        about: [
          "It searches the columns whose value is text, and it searches the value, not its presentation; `searchable` on a column adds or removes one. A search term goes back to page one and counts as a restriction – the toolbar shows the matches and “Reset” – but it is not listed as a condition, since the field already shows it.",
        ],
        alternatives: [{ when: "Restrict one column to some of its values or to a range", use: "filter" }],
        keysOf: ["first-table", core("Input")],
        limits: ["In [server mode](#/server-mode) the table searches nothing itself; the term goes to the server in the request."],
        types: ["SearchProps"],
        exports: ["Search"],
      },
      {
        id: "filter",
        name: "Filter",
        sentence: "Narrow a column to some of its values: those that occur, a range between two bounds, or a condition the application defines. Reach for it when people look for records by a field rather than by free text.",
        about: [
          "Every condition stands in the table toolbar with the count of matches, a cross to lift it and “Reset” for all. A click on a condition opens its filter again.",
          "An absent value matches no condition. The list filter offers only values the pre-filter admits, so it never gives away rows a user may not see.",
        ],
        alternatives: [
          { when: "Free text across the columns", use: "search" },
          { when: "Rows a user may not see at all, invisibly", use: "pre-filter" },
        ],
        keysOf: ["first-table", core("Popover"), core("Checkbox"), core("Input"), core("MultiSelect"), core("Select"), core("Button")],
        limits: [
          "In [server mode](#/server-mode) a list filter offers what the application names; the table cannot count values it does not hold.",
        ],
        types: ["ColumnFilter", "FilterInputProps", "RowFilter"],
        exports: ["columnFilter", "rowFilter"],
      },
      {
        id: "pre-filter",
        name: "Pre-filter",
        sentence: "Decide which rows a table has at all – by permission, by site, by tenant. The user never sees it, cannot lift it, and it is not part of the view.",
        alternatives: [
          { when: "A restriction the user sees and can lift", use: "filter" },
        ],
        keysOf: ["first-table", core("Input"), core("Select"), core("Button")],
        types: [],
        exports: ["useTable"],
      },
    ],
  },
  {
    id: "grouping",
    name: "Grouping",
    sentence: "What rows have in common, read at a glance: groups on up to three levels, and what their values come to.",
    pages: [
      {
        id: "grouping",
        name: "Grouping",
        sentence: "Gather rows that share a value under one header with their count and totals (also called row grouping). Reach for it when the question is per customer, per team or per month rather than per record.",
        about: [
          "The outer levels become header rows that carry every total under its column; the innermost of several levels stands as a span beside its rows. The form follows the level, never the data (ADR-0029).",
          "Grouping comes after search and filters: a group holds what they leave, and its totals are taken from its rows, never from the groups inside it.",
          "Grouping is on for every table: the user groups from the column menu, up to three levels, and the table toolbar names the grouping.",
        ],
        alternatives: [
          { when: "Only the totals of the whole list", use: "aggregate" },
        ],
        keys: [
          { key: "→ / ←", action: "On a fold: unfolds or folds its group." },
          { key: "Alt + → / Alt + ←", action: "On a fold: unfolds or folds the group and all its siblings." },
        ],
        limits: [
          "No pivot and no more than three levels (ADR-0032).",
          "No bar to drag headers onto: grouping is chosen in the column menu.",
          "In [server mode](#/server-mode) the server groups: the request carries `grouping`, the answer `groups`, and a page counts lines.",
        ],
        types: ["GroupKeyBase"],
        exports: ["useTable"],
      },
      {
        id: "tree-rows",
        name: "Tree rows",
        sentence: "Rows that hold rows: a hierarchy of any number of levels whose every level carries the same figures (also called tree data). Reach for it to drill down an organisation, regions and places or cost centres – levels the application holds, uneven as they are.",
        about: [
          "`childRows` names the children of a row; the rows passed in are the roots. Every row with children gets a fold in the first column, and the next level stands beneath it, indented.",
          "The figures of a row are the application's: the table sums nothing for a branch. The footer sums the top level only, since a parent already holds its children.",
          "Every level sorts on its own, and a child never leaves its parent. A search or a filter shows a match with the rows above it, muted, and leaves the open branches as they were.",
          "The export writes every row of the filtered tree, open or not, with its level first.",
          "A branch whose children are not loaded yet is a `null` from `childRows`: it gets a fold like any branch, and opening it calls `onBranchOpen(key, row)`. Load the children and pass new rows in; a promise returned puts a loading line under the branch while it is pending, and a rejection shows its message there with Try again. The table fetches nothing itself. A branch open in a view or in `defaultBranches` calls it on the first render. Search, sort, selection and export see an unloaded branch without rows, and open all leaves it shut.",
        ],
        alternatives: [
          { when: "Rows that share a value – a customer, a month", use: "grouping" },
          { when: "A hierarchy without figures", use: "`TreeView` from @umriss-ui/core" },
          { when: "Records of another kind beneath the bottom level", use: "rowdetail" },
        ],
        keys: [
          { key: "→ / ←", action: "On a fold: opens or closes its branch; ← on a closed one goes to the parent's fold." },
          { key: "Alt + → / Alt + ←", action: "On a fold: opens or closes the branch and all its siblings." },
        ],
        accessibility: [
          "A branch that was opened and waits for its rows says so in a polite region, “Loading rows under North”, and “Rows under North loaded” when they are there; opening a branch that has its rows is told by the fold's own state.",
        ],
        limits: [
          "Not with grouping or pagination: both would build or cut levels a second way. A large tree uses virtualisation.",
          "Not in [server mode](#/server-mode).",
          "One column set for every level; a level without a value shows it as absent.",
        ],
        types: [],
        exports: ["useTable"],
      },
      {
        id: "aggregate",
        name: "Aggregate",
        sentence: "What a column's values come to: a sum, an average, the extremes, a count. It stands in the footer over the filtered rows and in each group header over the group's rows.",
        about: [
          "An aggregate is always computed from rows: a group's average is over its rows, not over the averages of the groups inside it. Absent values do not count.",
          "A rate or a weighted average is the application's to say, with an aggregate of its own; `aggregateLabel` names that function in the footer, while a built-in kind keeps its own word.",
        ],
        alternatives: [
          { when: "A key figure outside the table", use: "`Stat` from @umriss-ui/core" },
        ],
        keysOf: ["first-table", core("Input")],
        limits: [
          "In [server mode](#/server-mode) the footer shows the sums the server hands in as `totals`, and nothing without them: a sum over one page would misstate the server's set.",
        ],
        types: ["AggregateOptions"],
        exports: ["useTable"],
      },
    ],
  },
  {
    id: "rows",
    name: "Rows",
    sentence: "What a row carries besides its values: a tick, a look, a detail and actions.",
    pages: [
      {
        id: "selection",
        name: "Selection",
        sentence: "Tick rows to act on them together (also called row selection or multi-select).",
        about: [
          "“Select all” selects what search and filters leave, on every page.",
        ],
        alternatives: [
          { when: "Actions that act on the ticked rows", use: "rowactions" },
        ],
        keysOf: ["first-table", core("Checkbox"), core("Input")],
        keys: [
          { key: "Shift + click, Shift + Space", action: "On a row's checkbox: ticks the rows from the one toggled last to this one, or clears them when this row is ticked." },
          { key: "Enter", action: "On the row header of a row with an address (`rowHref`): follow the link. In grid mode the first Enter on the cell moves to the link, the second follows it; on a branch of a tree the first Enter reaches the fold, and Tab the link. F2 edits the cell where it can be edited." },
          { key: "Ctrl / Cmd + click", action: "Anywhere in a row with an address, outside its controls: open its page in a new tab, as the middle button does." },
        ],
        limits: [
          "In [server mode](#/server-mode) “select all” selects the page, and with the page ticked the table offers all that match: a state that a bulk action receives as `{ request, except }`, since the table holds no rows for it.",
        ],
        types: [],
        exports: ["useTable"],
      },
      {
        id: "row-appearance",
        name: "Row appearance",
        sentence: "How rows look: dense or regular, marked by their state, and what stands while rows load, fail or do not exist.",
        about: [
          "A row's mark is the application's stylesheet at work; say the same in a word in a column too, so the colour is never the only sign.",
        ],
        keysOf: ["first-table", core("Input"), core("Button")],
        accessibility: [
          "While `loading` is set the table is `aria-busy`: a screen reader waits for the rows instead of reading the placeholders. Rows that stand while new ones load stay readable.",
          "What stands in `empty` is the application's, and it is read where it stands. A failed load that must be heard on arrival goes there as core's `Alert` with `tone=\"danger\"`, which announces itself. That nothing matches a search or a filter the table says itself.",
        ],
        types: [],
        exports: ["useTable"],
      },
      {
        id: "rowdetail",
        name: "RowDetail",
        sentence: "More about a row, opened beneath it on demand (also called an expandable or master-detail row). Reach for it when a row needs facts, notes or a small table of its own that would crowd the columns.",
        about: [
          "The table puts an expander at the start of each row, named after the row – “Expand FP-1004210”. Several rows can be open at once, and a row stays open by its key: a search or a filter that hides it for a moment does not close it.",
          "The detail spans all visible columns. Its function is called while the table renders, so a detail that needs a hook – a table of its own – goes into a component.",
        ],
        keys: [
          { key: "Enter", action: "On an expander: open or close the row's detail." },
          { key: "Space", action: "On an expander: open or close the row's detail." },
        ],
        types: ["RowDetailProps"],
        exports: ["useTable"],
      },
      {
        id: "rowactions",
        name: "RowActions",
        sentence: "Buttons at the end of each row for what the user does to that row – open, approve, reject. Mark one as a bulk action and it also acts on every ticked row at once.",
        about: [
          "Up to two actions stand in the row as buttons; from three on, all of them move into one menu per row, so the column keeps its width and no action changes place when another is added. Each is read out with the row's name – “Open: INV-26-0318”.",
          "The buttons are always visible: quiet in the secondary colour at rest, in the accent while the pointer is over the row or the focus inside it.",
          "A `bulk` action always receives a list – one row when pressed at the row, the selection within the filtered set when pressed in the toolbar. One function, and three rows are one confirmation, not three.",
        ],
        keys: [
          { key: "Enter / Space", action: "On an action: run it. On the row's menu button: open the menu." },
          { key: "↓ / ↑", action: "In the menu: the next or previous entry, wrapping around." },
          { key: "Home / End", action: "In the menu: the first or last entry." },
          { key: "Escape", action: "Close the menu; the focus returns to its button." },
          { key: "Tab", action: "Close the menu and move on." },
        ],
        accessibility: [
          "Each action is a button named after itself and the row – “Open: INV-26-0318” – so a reader that lists the buttons tells the rows apart. From three actions on, the row's menu button is named “Actions: INV-26-0318”. The row's name is its `rowHeader` cell.",
          "What an action does is the application's to say: a result that should be heard – a row approved, a row gone – goes to a status region or core's `useToast`.",
        ],
        types: ["RowActionsProps", "ActionProps"],
        exports: ["useTable"],
      },
    ],
  },
  {
    id: "around-the-table",
    name: "Around the table",
    sentence: "The bar above the table, what it holds, and the view a table can hand back.",
    pages: [
      {
        id: "toolbar",
        name: "Toolbar",
        sentence: "The bar above the table that holds its search, column menu and export, shows how many rows match, and carries the bulk actions while rows are ticked (also called a table header bar).",
        about: [
          "It stands above the table wherever it stands in the JSX. On the left go the parts you put into it, then the conditions of the column filters; on the right the count of matches and “Reset” while something restricts, and the selection with its bulk actions while rows are ticked.",
          "A table with a search or a column filter puts up a toolbar of its own when none stands. Outside the table, pass `of` to the toolbar and to each part in it, and place it before the table – after it, it registers only after the first paint.",
        ],
        keysOf: ["first-table", core("Input"), "columnmenu", "rowactions", core("Button"), core("Checkbox")],
        accessibility: [
          "The count of matches is a status region. It stays empty while nothing restricts the rows, and a screen reader hears “3 of 12” when a search or a filter narrows them, and the new count on every change after.",
          "The parts the table puts in name themselves: the search field “Search table” unless its `aria-label` says otherwise, “Columns”, “Export”. A control of your own in the bar needs a label of its own, as anywhere.",
        ],
        types: ["ToolbarProps"],
        exports: ["Toolbar"],
      },
      {
        id: "toolbar-controls",
        name: "Toolbar controls",
        sentence: "Put controls of your own into the toolbar – a multiselect, a select, a combobox – and let them stand level with the table's: one size for the whole bar, and a row filter behind each control.",
        about: [
          "`Toolbar` takes `size`, `sm` or `md`, and the parts the table puts into it follow: search, column menu, export, “Reset” and the bulk actions. A part says its own size with its own `size`. A control from @umriss-ui/core that you put in takes the toolbar's size as well, without a word – the toolbar is a `ControlSizeProvider`, as @umriss-ui/core's Sizes page shows – and keeps its own `size` if it says one.",
          "No widths to set: a field from @umriss-ui/core is its natural width in the bar – a count of characters of its type, or its `chars` – and never what it shows, so choosing in a multiselect moves nothing beside it.",
          "A control of your own restricts the table through a [row filter](#/filter): it sets the condition with `t.setFilter(filter, condition)` and reads it with `t.conditionOf(filter)`, so “Reset”, the count of matches and the view include it.",
        ],
        alternatives: [{ when: "A filter on a column the table offers itself, in its header", use: "filter" }],
        keysOf: ["first-table", core("Input"), "columnmenu", core("Select"), core("MultiSelect"), core("Combobox"), core("Button")],
        types: ["ToolbarProps", "RowFilter"],
        exports: ["Toolbar", "rowFilter"],
      },
      {
        id: "columnmenu",
        name: "ColumnMenu",
        sentence: "A menu in which the user shows, hides, reorders and pins the table's columns and picks a grouping (also called a column chooser). Offer it where the table has more columns than everyone needs.",
        about: [
          "Every change applies to header, body and footer together. The row header cannot be hidden. A column moves only within its block – pinned at the start, unpinned, pinned at the end – and after a move the focus stays on the button that was pressed. With a mouse, a pen or a finger an entry is dragged by its grip at the start of its line; the move buttons are the keyboard's route.",
          "Where the table can be grouped, the menu offers its groupable columns too, up to three levels ([Grouping](#/grouping)).",
        ],
        keys: [
          { key: "Enter / Space", action: "On “Columns”: open or close the menu. Inside: tick a column, move it or pin it." },
          { key: "Tab", action: "Move through the columns' boxes and buttons." },
          { key: "Escape", action: "Close the menu; the focus returns to “Columns”. While an entry is dragged, cancel the drag only." },
        ],
        types: ["ColumnMenuProps"],
        exports: ["ColumnMenu"],
      },
      {
        id: "export",
        name: "Export",
        sentence: "A button that writes the rows the user sees into a CSV file for a spreadsheet (also called download or export to Excel). Hand the application the text instead where it wants the clipboard or a file of its own.",
        about: [
          "It writes the filtered set across all pages, in the visible columns, in the order and sorting on screen – and the values, not their presentation: numbers with the decimal mark of the formats, yes and no from the wording, a column of days as its day (2026-03-17), any other point in time as an ISO timestamp, an absent value as an empty field. The separator follows the mark – a comma, or a semicolon where the mark is a comma – and a byte order mark tells the spreadsheet it is UTF-8. English gets commas and a point; the German wording and formats from `@umriss-ui/core/wording/de` get semicolons and a decimal comma, and German wording with English formats gets German words with comma and point – take both halves (ADR-0061).",
          "A verdict column exports its value, not the verdict. In [server mode](#/server-mode) the table holds one page of the server's, so it exports that page, and the button says so; with `exportRows` it asks the application for every match and writes those. The same text is `t.exportAs(csv)`, without a button. `format={xlsx}` from `@umriss-ui/table/xlsx` writes an Excel workbook instead – numbers, dates and booleans as what they are, the table's column widths, dates as the wall clock of the formats' time zone – and `label` lets two buttons stand side by side; `onExport` then gets the bytes. In a shell with no browser download – Electron, Tauri – `onExport` is the way to a file: it gets the content and the application writes it. A sheet over 1,048,576 rows throws a `RangeError`, and a text over 32,767 characters is cut.",
          "**Print.** A printed table is its rows: the toolbar, search, the pager's controls, selection and expander column, chevrons, row actions and width grips are left off, the rows print without a scroll box and are not broken across two sheets, and the head repeats on every sheet. The columns give up their widths and their cells wrap, so that every column is on the sheet; the totals stand once, after the last row. A paged or fitted table prints the page it shows; a [virtualised](#/virtualisation) one prints the rows it has rendered; both say which rows those are. To print every row, show every row (no `pageSize`, no virtualisation) before printing.",
          "Ctrl or Cmd with C copies the selected rows – the visible columns under a header line, tab-separated, with the same values and the formats' decimal mark – and in a grid with no selection the Active cell. What was copied flashes once in an accent tint (shown without the fade under reduced motion), and a screen reader is told how many rows were copied, or that the copy failed. Marked text and a focused field keep the browser's own copy; in an open cell editor with nothing marked the key copies the value that stands in the field. `t.selectionAsText()` is the same text for a button of your own, as in “Copy the selection”.",
        ],
        keysOf: ["first-table", core("Input"), core("Button")],
        limits: ["Two formats: CSV, and the Excel workbook from `@umriss-ui/table/xlsx` – one sheet with a bold, frozen head, the columns' widths and a bold totals line, no other styling, no formulas, no group rows, no compression; no PDF; the browser's print is the print layout (see Print above)."],
        types: ["ExportProps"],
        exports: ["Export"],
      },
      {
        id: "view",
        name: "View",
        sentence: "What the user did to the table – search, conditions, sort, hidden columns, widths, page – as one value to keep and hand back.",
        about: [
          "The table remembers nothing, not in the address and not in any storage. Everything stands in `t.view`, and `onViewChange` reports every change of it; keep it where the application keeps things. `initialView` is read once; `t.setView(view)` goes to another view later and is not reported through `onViewChange`, so two tables stay in step by `onViewChange: (v) => other.setView(v)` in both directions.",
          "A view survives JSON: stored with `JSON.stringify` and handed back to `initialView` or `setView`, it filters the same rows, and `t.view` holds `Date`s again. Read back as a `Date` is a string in the form `toISOString` writes – as a bound of a range condition on any column, and as a value of a list condition on a column of points in time. Any other string, a day-only `\"2026-03-17\"` among them, stays text.",
        ],
        keysOf: ["first-table", core("Input"), "columnmenu", core("Button"), core("Popover")],
        types: [],
        exports: ["useTable"],
      },
    ],
  },
  {
    id: "many-rows",
    name: "Many rows",
    sentence: "Tables of thousands of rows, in the browser or on a server.",
    pages: [
      {
        id: "pagination",
        name: "Pagination",
        sentence: "The bar under the table that splits long results into pages, with the page size to choose (also called a pager). The table pages only where one stands; without it every filtered row is shown.",
        about: [
          "`pageSize` on the hook sets the rows per page, `pageSizes` the choices. A search, a filter, a new sort or a new page size go back to page one, and a page that no longer exists after a filter becomes the last one. A virtualised table does not page, and the bar is not drawn.",
        ],
        alternatives: [{ when: "Thousands of rows the user scrolls through without pages", use: "virtualisation" }],
        keysOf: ["first-table", core("Input"), core("Select"), core("Button")],
        accessibility: [
          "The bar is a navigation landmark named “Pagination”. After a step a polite region says the rows now shown, “11–20 of 70”; a new page size, a search or a filter does not speak there.",
        ],
        limits: ["In [server mode](#/server-mode) the page goes to the server in the request, and `rowCount` decides how many pages there are."],
        types: ["PaginationProps"],
        exports: ["Pagination"],
      },
      {
        id: "virtualisation",
        name: "Virtualisation",
        sentence: "Thousands of rows the user scrolls through without pages: only the rows in view are rendered, and everything else still reaches every row.",
        keys: [
          { key: "↑ ↓ Home End", action: "On a row: moves to the next, previous, first or last row, rendered or not." },
        ],
        limits: [
          "Paging and virtualisation do not combine; one table does one or the other.",
          "No loading more rows while scrolling: a table on a server pages ([Server mode](#/server-mode)).",
        ],
        types: [],
        exports: ["useTable"],
      },
      {
        id: "benchmark",
        name: "Benchmark",
        sentence: "Up to two hundred thousand rows, measured in this browser rather than claimed: the first render, a scroll step, a sort, a keystroke, a page, a fold, a hidden column and a re-render of the caller.",
        about: ["The figures come from the clock around each change, with nothing added to the table. The reference figures in `packages/table/docs/capabilities.md` come from here."],
        keysOf: ["first-table", "virtualisation", core("Button")],
        types: [],
        exports: ["useTable"],
      },
      {
        id: "server-mode",
        name: "Server mode",
        sentence: "A table over rows a server holds: the application hands in one page and the server's count, and the table reports what to fetch next (also called server-side paging, sorting and filtering).",
        about: [
          "`onRequest` reports the request whenever what decides the rows changes – search, conditions, sort, page, page size, grouping, folded groups – complete, defaults included, since a server has no default of the table's.",
          "`answers` names the request the rows answer: while it is not the table's current request the table is loading, so a late answer is never shown as current. Without it the rows are taken as current.",
          "`error` shows the application's message in place of the rows, with “Try again”; `totals` fill the footer over every match; `groups` name the group lines of the page, with counts and totals over every match; `exportRows` writes every match. What to cap, what to sum and when to clear `error` stay the application's.",
        ],
        alternatives: [
          { when: "Thousands of rows that are all in the browser", use: "virtualisation" },
        ],
        accessibility: [
          "The table announces nothing about a request itself; a line of your own, in a polite live region (`<output aria-live=\"polite\">`), is what says that an answer arrived, as the example's toolbar does for the folds it released.",
        ],
        keysOf: ["first-table", core("Input"), "columnmenu", core("Select"), core("Button"), core("Checkbox")],
        limits: [
          "The table sorts, filters, groups and pages nothing itself. Groups come from the server as `groups`, one line per group the page shows, and a page counts lines. Fold all and unfold all act on the groups of the page the table holds, and exporting every match is `exportRows`.",
          "The footer shows only `totals` the application hands in.",
          "Without `exportRows` the export acts on the page the table holds, and the export button says so.",
          "A list filter offers what `filterOptions` names; the table cannot count values it does not hold.",
          "No loading more rows while scrolling: paging and virtualisation do not combine.",
        ],
        types: [],
        exports: ["useTable"],
      },
    ],
  },
  {
    id: "editing",
    name: "Editing",
    sentence: "Working in the cells instead of reading them.",
    pages: [
      {
        id: "grid-mode",
        name: "Grid mode",
        sentence: "Make the table one Tab stop whose cells the arrow keys walk, as in a spreadsheet. It is the mode for editing; keep it off for tables that are only read.",
        about: [
          "A table is read by default: a native table, where every control is one Tab away and a screen reader keeps its table keys. Grid mode changes that on request only (ADR-0034).",
        ],
        keys: [
          { key: "Tab", action: "Enters and leaves the grid, which is one stop." },
          { key: "← → ↑ ↓", action: "Moves the active cell." },
          { key: "Home / End", action: "The first or last cell of the row." },
          { key: "Ctrl + Home / Ctrl + End", action: "The first cell of the head, the last cell of the footer." },
          { key: "Page Up / Page Down", action: "Moves by the rows in view." },
          { key: "Click", action: "Opens the editor of a cell that edits, the caret where the click was; a select shows its list, a day its calendar." },
          { key: "Enter / F2", action: "Starts an edit, or reaches the cell's own controls." },
          { key: "Delete / Backspace", action: "Empties a cell that edits and reports it; a `validate` that refuses the empty value opens the editor with its message, and a select that offers neither `null` nor an empty text just opens." },
          { key: "Escape", action: "Cancels an edit, or goes back from a control to its cell." },
          { key: "Ctrl / Cmd + C", action: "Copies the selected rows, or the active cell; its cell flashes. In an open editor with nothing marked it copies the field's value." },
          { key: "Space", action: "Selects the row of the active cell." },
          { key: "Shift + Space", action: "Selects the rows from the one toggled last to the row of the active cell." },
        ],
        types: [],
        exports: ["useTable"],
      },
      {
        id: "edits",
        name: "Edits",
        sentence: "Let people change a value in its cell. The table reports each edit, and the application writes it into its rows.",
        about: [
          "An edit is reported, never applied: the application owns the rows. A date edits with `\"date\"`, or `\"dateTime\"` when it carries a time of day; a yes or no with `\"boolean\"`. `validate` keeps the editor open with its message until the draft passes.",
          "By default each cell is reported as it is left (`onCellEdit`) – for another cell, or by a click outside the table. `editMode=\"row\"` opens a whole row as one draft and reports it only when it is saved (`onRowSave`); a row with a draft is left only by saving or discarding it (ADR-0036).",
          "`onRowAdd` puts up “New row” – in the toolbar, or beneath the table without one – and `onRowDelete` a Delete that asks inside its row. Both work in either mode.",
          "Undo and redo are not built in. The undo and redo example keeps the history of the reported edits in the application and writes the replaced value back on Ctrl+Z – about twenty lines, and the recipe of the README.",
        ],
        keys: [
          { key: "Tab (while editing)", action: "Commits the edit and moves to the next cell that edits; in a row draft, walks its fields and buttons." },
          { key: "Enter / Shift + Enter (while editing)", action: "Commits the edit and goes one row down, or up, in the same column; on the last row, or the first, it stays." },
          { key: "Enter (row draft)", action: "Saves the row." },
          { key: "Escape (row draft)", action: "Discards the row's changes." },
        ],
        limits: [
          "No cell range selection and no built-in undo: the history of the reported edits is the application's (ADR-0032).",
        ],
        types: [],
        exports: ["useTable"],
      },
    ],
  },
  {
    id: "limits-and-alarms",
    name: "Limits and alarms",
    sentence: "A reading, read against its limits.",
    pages: [
      {
        id: "verdictcolumn",
        name: "VerdictColumn",
        sentence: "A column that judges each value against limits – ok, warning, alarm or unknown – and shows by how much it is out (also called a threshold or status column). Use it wherever a number has a line it must not cross, one line for the column or one per row.",
        about: [
          "A missing value reads “No value”: the fourth verdict, unknown, not a blank cell. Each verdict carries a shape and a word as well as a colour, and a value past a limit shows its excess, signed, beside it.",
          "It sorts by the verdict's weight – ok, unknown, warning, alarm – so values far out on either side meet at one end; `sortBy=\"value\"` sorts by the number. It exports the value, not the verdict. The limit set is the one @umriss-ui/core and @umriss-ui/charts read (ADR-0006).",
          "`limits` and `format` may be functions of the row, for a table of different measures. A row whose `limits` gives `undefined` has no rule: its value stands alone, it sorts last by verdict and `aggregate=\"worst\"` leaves it out.",
        ],
        alternatives: [
          { when: "A single reading in a tile or a bar", use: "`Meter` from @umriss-ui/core" },
        ],
        keysOf: ["first-table"],
        limits: [
          "No list filter: four verdicts are sorted, not filtered.",
          "It does not judge whether a value is stale; a stale value keeps its verdict (ADR-0010).",
        ],
        types: ["VerdictBase"],
        exports: ["useTable"],
      },
    ],
  },
  apiIndexRubric("@umriss-ui/table"),
];

/* Old page ids and the page each lands on now - an old link still lands. A page
   address names a feature, not its package, and Server mode is the name ADR-0047 gives. */
export const MOVED: Moved = { table: "first-table", "manual-mode": "server-mode" };

/* The addresses follow from the outline; their format is known to the shell
   (`@umriss-ui/demo`, `outline.ts`) and to nobody else. */
export const ADDRESSES = addresses(OUTLINE, MOVED);
export const { ALL_PAGES, placeOf, addressOf, fromPlace } = ADDRESSES;
