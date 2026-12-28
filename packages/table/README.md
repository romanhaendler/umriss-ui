# @umriss-ui/table

A React data table for data-dense applications, declared the way it reads: columns are JSX elements, typed
against the rows they came from. The hook binds the row kind once and hands back
the `Table` and the `Column` that belong to it, so a column can only name a
field the row actually has.

Filtering, sorting, grouping, tree rows, aggregates, paging, selection, row
detail, row actions, column widths and virtualisation are in the model, not in the markup —
and the model is a pure module with tests of its own.

## Install

```bash
pnpm add @umriss-ui/table @umriss-ui/core
```

`@umriss-ui/core` is a **peer dependency** (ADR-0016): the table reads its
provider, its formats and its wording, and enters it by the public entry only.
React 19 or newer as a peer as well. TypeScript 5.4 or newer (the declarations use `NoInfer`).

The package ships ES2022 syntax; an application that serves older browsers
transpiles it itself.

Every entry begins with `"use client"`, the directive a framework
with Server Components reads to treat a module as client code. A table is declared by its hook,
`useTable`, so the declaration lives in a Client Component file: a Server Component renders that
file and hands it the rows, with its `rowKey` and columns kept there. On a server, and until the
page has hydrated, a date or time is empty, because only the browser knows the reader's zone
([ADR-0067](https://github.com/romanhaendler/umriss-ui/blob/main/docs/adr/0067-a-server-component-hands-umriss-its-data-and-writes-only-a-calculation.md)). No test runs inside such a framework: the
table is rendered to a string in a test.

## The smallest table that runs

```tsx
import { useTable } from "@umriss-ui/table";

interface Order {
  number: string;
  customer: string;
  quantity: number;
}

const ORDERS: Order[] = [
  { number: "A-2041", customer: "Brandt Metalworks", quantity: 120 },
  { number: "A-2042", customer: "Keller & Sons", quantity: 48 },
  { number: "A-2043", customer: "Northworks", quantity: 1250 },
];

export function Orders() {
  const { Table, Column } = useTable(ORDERS, { rowKey: (o) => o.number });

  return (
    <Table aria-label="Orders">
      <Column value="number" label="Order" rowHeader />
      <Column value="customer" label="Customer" />
      <Column value="quantity" label="Quantity" />
    </Table>
  );
}
```

What the columns do not say is decided by the value: text on the left, a number
right-aligned in the provider's notation and sortable; `align` sets a column's side by hand – start, centre or end. `rowHeader` makes the
order number the name of the row — for a screen reader, and for the sticky
column.

The table is a composite (ADR-0068): `ref`, `className`, `style`, `id` and `data-*` reach its outer frame, a `<div>`, and `aria-label`, `aria-labelledby` and `aria-describedby` reach the `<table>`, so give the name there. `Toolbar`, `Pagination`, `Export` and `ColumnMenu` take the attributes and the `ref` of the element they render; `Search` is an `Input` and takes its props.

A table wider than its place scrolls in its own frame, never the page; in a
narrow place – a phone, beside a sidebar – the toolbar and the paging bar wrap
instead of running out of it.

`maxHeight` bounds the scroll area to the height of its rows, and a `virtual`
table needs a bound to render only its window. A parent of definite height – a
dashboard widget's body, a pane, a grid cell – fills the table with no prop: the
frame is exactly as tall as the parent, whether it holds no row, five or a
hundred; the toolbar stays on top, the pager at the bottom edge, the rows scroll
between them. With a pager a page holds as many whole lines as fit – twelve
lines of room over a hundred rows is twelve rows, none cut, “1-12 of 100” –
and the surface under the last row is blank only on a short last page, under the
few rows a search leaves, and under the empty message; `pageSize` is the page in
flow and the start value before the first measurement. The table asks its
parent only for the height of its held page – never for the rows it shows – so
beside a taller chart in a stretched grid row it fills the row, and the row
shrinks back when the chart does. A wrapper between the two passes the height on
with `height: 100%`. Where the parent has no definite height, or with
`maxHeight`, the table is as tall as its rows; `maxHeight` is also the way out of
filling. `framed` on what `useTable` returns says whether the table fills its
parent. A Card of fixed height smaller than the table's held page needs
`min-height: 0` on its body to shrink it; a stretched Card and a dashboard
widget that hold the table alone need nothing. Whatever shares that body with the
table – a note, a button – runs over the Card's edge, because the table takes
the whole height: make the body a flex column (`<CardBody style={{ display:
"flex", flexDirection: "column" }}>`) and the table fills what the rest leaves,
or put both into one plain `<div>` and the table is as tall as its rows.

## Grouped, in one option

```tsx
const { Table, Column } = useTable(orders, {
  rowKey: (o) => o.number,
  defaultGrouping: ["line", "customer"],
});

<Table aria-label="Orders by line and customer">
  <Column value="customer" label="Customer" />
  <Column value="number" label="Order" rowHeader />
  <Column value="line" label="Line" />
  <Column value="quantity" label="Quantity" aggregate="sum" />
</Table>;
```

Each line gets a group header with its count and its sum under the Quantity
column; the customers stand beside their orders as a span (ADR-0029). Without
`defaultGrouping` the user groups from the column menu; `groupable={false}` on the
`Table` beside it fixes the grouping, with no tag and no choice. `aggregate` takes `sum`,
`avg`, `min`, `max`, `range`, `count`, `distinct` or a function of your own, and
is the footer over the filtered set as well. The table does not coerce: a string in a
numeric column or aggregate is left out of the figures and warns once in development –
put `Number` in the rows, or give the column `sortValue={Number}`.

## Undo and redo, in the application

The table reports an edit and applies none (ADR-0032), so the history is the
application's. Keep each reported edit with the value it replaced, and write
that value back on Ctrl+Z:

```tsx
interface Step { rowKey: string; columnId: string; before: unknown; after: unknown }

const [tasks, setTasks] = useState(TASKS);
const [undo, setUndo] = useState<Step[]>([]);
const [redo, setRedo] = useState<Step[]>([]);
const { Table, Column } = useTable(tasks, { rowKey: (t) => t.id });

const set = (rowKey: string, columnId: string, value: unknown) =>
  setTasks((all) => all.map((t) => (t.id === rowKey ? { ...t, [columnId]: value } : t)));

const onCellEdit = (edit: CellEdit<Task>) => {
  const before = (edit.row as unknown as Record<string, unknown>)[edit.columnId];
  set(edit.rowKey, edit.columnId, edit.value);
  setUndo((steps) => [...steps, { rowKey: edit.rowKey, columnId: edit.columnId, before, after: edit.value }]);
  setRedo([]);
};

const undoLast = () => {
  const step = undo.at(-1);
  if (!step) return;
  setUndo(undo.slice(0, -1));
  setRedo([...redo, step]);
  set(step.rowKey, step.columnId, step.before);
};

const redoLast = () => {
  const step = redo.at(-1);
  if (!step) return;
  setRedo(redo.slice(0, -1));
  setUndo([...undo, step]);
  set(step.rowKey, step.columnId, step.after);
};

useEffect(() => {
  const onKey = (event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z") return;
    const target = event.target as Element;
    if (!target.closest('[role="grid"]') || target.closest("input, textarea, select")) return;
    event.preventDefault();
    if (event.shiftKey) redoLast();
    else undoLast();
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
});

<Table grid aria-label="Tasks" onCellEdit={onCellEdit}>
  {/* columns, with edit="number" and so on */}
</Table>;
```

Ctrl+Shift+Z (Cmd on a Mac) is the redo. The keys of an open editor stay the field's,
so Ctrl+Z there undoes the typing. A new edit clears the redo history. The
recipe is the example “Undo and redo over the reported edits”, with two buttons beside the table.

## Three kinds of state the application can hold

The table keeps its own state and lets the application hold three parts of it, each
in a way of its own. They are not unified, and 1.0 keeps them as they stand.

| State | Hand it in | Hear it | Move it later |
| --- | --- | --- | --- |
| The view: sort, search, filters, page, widths, order, grouping | `initialView`, read once, as React reads `defaultValue` | `onViewChange(view)`, the whole view, for every change the reader makes | `t.setView(view)` |
| The selection | `selection`, the object `useTableSelection` returns | `onSelectionChange(keys, all)` | the object's own `toggle`, `set` and `clear` |
| The current row | `currentRow`, controlled only, with no start value | `onCurrentRowChange(key, row)` | the application sets `currentRow` |

Page, sort and search have no controlled form of their own: `t.setPage`, `t.toggleSort`
and `t.setSearch` change them, and they travel inside the view. `defaultSort`,
`defaultGrouping` and `defaultBranches` are not start values: they are the baseline
that `t.view` leaves out, so a view that equals it stays empty.

## A row that leads somewhere, or one the screen follows

- **`rowHref`** when the row has a page of its own:
  `<Table rowHref={(o) => `/orders/${o.id}`}>`. The row header holds a real link,
  so the address can be copied and opened in a new tab; a click anywhere else in
  the row follows it. A client-side router comes in through `renderRowLink`.
- **`currentRow` and `onCurrentRowChange`** when views on one screen follow a row
  and there is no address to go to.

## Styles

Nothing to import. `dist/table.js` loads its own stylesheet, and
`@umriss-ui/core` — which the table imports — loads core's, with the tokens the
table's styles read. Both touch nothing but their own elements and lie in the
layers `umriss.tokens`, `umriss.base` and `umriss.components`, so an
application's CSS wins and every token can be overridden; light and dark follow
the application's `color-scheme`; fonts are the application's (Geist
recommended). The details stand in the README of `@umriss-ui/core`, under
**Styles**. `@umriss-ui/table/styles.css` stays exported for setups that link
stylesheets by hand. Under a finger the toolbar, pagination and row actions are
26 px; `@umriss-ui/core/touch-scale.css` makes them 44 px, in any import order
(core's README, **Touch**).

## What it can do

* **Columns by composition** (ADR-0017): a value from a field or computed, its
  presentation, defaults per value type, absent values, aggregates, a row header.
* **Grouping** (ADR-0029): by a column or by a value that is none, up to three
  levels, switched on with one option or chosen by the user in the column menu.
  The outer level is a group header carrying every aggregate under its column;
  the innermost of several is a span beside its rows. Groups fold into a
  summary, select as a whole, page and virtualise.
* **Tree rows**: `childRows` turns the rows into the roots of a hierarchy of
  any number of levels, uneven as the application holds it – an organisation,
  regions and places, cost centres. Every level sorts on its own, a search
  shows a match with the rows above it, the footer sums the top level, the
  export writes the level, and a leaf's detail opens from its own fold.
* **Restricting a column**: the values that occur, two bounds, text operators
  (`filter="text"`: contains, starts with, is empty ... up to two terms joined
  by AND or OR; a server request carries `{ join, terms: [{ operator, value }] }`
  under the column's id), or a filter the application writes itself — plus conditions set from outside and read back.
  A view survives JSON: the dates of a stored condition come back as `Date`s.
* **Restricting by the whole row**: a row filter asks any question of a row
  (“overdue” = past its window and not delivered) through a control of the
  application's own, and counts, resets and travels in the view like any
  other condition.
* **Rows that hold still** (ADR-0042): every line – head, row, group header,
  placeholder, footer – is one row pitch tall in every browser, a value stays
  on its line and shows whole in a tip, and a page keeps its height over a
  short last page, a search, a filter, a grouping and a reload.
* **Around the table**: toolbar, search, column menu, export, paging — each
  usable inside the table toolbar or anywhere else on the page with `of`, and
  one `size` for the whole bar that a control of your own can match. Where a
  narrow toolbar has no room for a selection's count and bulk actions, they take
  the place of the table's own tools; with a control of the application's in it
  they take a second line instead.
* **Columns that fill the frame**: `flex` on a column takes a share of the width
  the others leave (with `minWidth` as its floor); a width dragged by hand ends
  the flex of that column and stands in the view. A drag holds the other columns
  at their drawn widths too, except the last `flex` column to its right, which
  takes up the room. “Fit all columns” in the column menu, or
  `autoSizeColumns()`, sets every column but the last `flex` one to its content.
* **A header over columns**: `ColumnGroup` wraps `Column`s and puts its `label` in a
  second head row over them (`scope="colgroup"`, spanning the visible columns, gone
  with the last one). Columns hide, resize and pin one by one; reordering never
  takes a column out of its group; a group split by pinning shows its label over
  each part. Exports keep one header row and write “Q1 · Jan”.
* **A time zone named in the formats** (core's Time zone): the dates, the day
  groups and the date filter follow it, and the head of a `"date"`, `"time"` or
  `"dateTime"` column names it, in muted text, where the reader's own is another.
* **Export and copy follow the language** (ADR-0061): the CSV takes its decimal
  mark from the formats, yes/no from the wording and its separator from the
  mark – English gets commas and a point, `@umriss-ui/core/wording/de`
  semicolons and a decimal comma. A column of days is written as `YYYY-MM-DD`, any other
  point in time as ISO text with its offset. Under a named time zone the day is
  the zone's, and a day is a date at the zone's midnight; the ISO text stays
  the instant, the same for every reader. Ctrl or Cmd with C copies the selected rows as tab-separated
  text (in grid mode with no selection, the Active cell), says so in a live
  region, and `selectionAsText()` hands the same text to a button of your own.
* **An Excel file** (ADR-0073): `import { xlsx } from "@umriss-ui/table/xlsx"` and
  `<Export format={xlsx} />` write one sheet – a header line, numbers, dates,
  booleans and text as what they are, and the table's column widths – the rows
  and columns of the CSV, dates as the wall clock of the formats' time zone (the reader's local time without one).
  The head is bold and stays while the rows scroll; where a column has an
  `aggregate`, a bold line under the rows holds the totals, as values (in server
  mode only with `exportRows`, over every match). A whole number of twelve
  digits and more is written in full, one beyond fifteen as text. No other
  styling, no formulas, no group rows, no compression (a file is about the size of its XML,
  so 100,000 rows of ten columns are tens of megabytes). A sheet over 1,048,576
  rows or 16,384 columns throws a `RangeError`; a text over 32,767 characters is
  cut. A text stays a text: `=1+1` opens as those characters, a leading zero
  stays. `label` lets a CSV and an Excel button stand side by side, `onExport`
  gets the bytes (`Uint8Array`), and `snapshot.exportAs(xlsx)` hands them to
  code. An application that never imports the subpath does not bundle the
  writer (about 4 kB gzipped). To read the file back, open it in a spreadsheet
  or unzip it: it is a ZIP of XML parts.
* **On a row**: a detail row that stays open across a change of filter, row
  actions that stay quiet until the row is meant, and a bulk action that always
  receives a list.
* **For monitoring**: `VerdictColumn` reads a measured value against a
  limit set. The library generates no alarms.
* **A million rows on a server**: in server mode (`server: true`, `rowCount`)
  the rows are one page a server answered; the table reports the request –
  search, conditions, sort, page, page size, grouping and folded groups –
  through `onRequest` once per
  change and keeps the previous page, dimmed, while the next is on its way.
  Typing in `Search` is reported after a pause of 300 ms without a keystroke
  (the field and `t.search` take each letter at once); Enter, an emptied field,
  `setSearch` and any other change of the request report at once.
  `Export` writes the page; with `exportRows(request)` it writes every match
  instead, in the table's own columns. The application caps and refuses: the
  table asks for what the request names, and a rejection's message shows beside
  the button. `answers` names the request the rows answer, so a late answer
  leaves the table loading and is never shown as current; `error` shows the
  application's message in place of the rows, with “Try again”; with a full page
  ticked the table offers all that match, and a bulk action then receives
  `{ request, except }` instead of rows (the one type a caller may have to
  answer); `totals` fill the footer over every match. What stays the
  application's: the cap on an export, the sums and the clearing of `error`.
  **Groups from the server** (ADR-0082): `request.grouping` (column ids,
  outermost first) and `request.folded` (the paths of the folded groups; a
  group's path is `groupPath(values)`) ask for them, and the answer names the
  lines it computed over every match as `groups`, beside `rows`: per group on
  the page its `path` (the values from the outermost level to its own), `count`
  (the rows below it over every match), `totals` (by column id, as the footer's)
  and `at` (the index in `rows` before which its line stands). A page counts
  lines – headers and rows – so `rowCount` counts lines while grouped, and a
  page that begins inside a group names that group again with `continued: true`,
  its repeated header taking its room from the page. A folded group comes
  without its rows; the innermost of several levels stands on its first row (a
  folded one is a line of its own). A `groups` that is missing or does not fit
  the grouping warns in development and shows the rows ungrouped; pass `answers`
  so that the old groups are not drawn under a new grouping. The table computes
  nothing over the rows: no share bar. A group's box chooses the group as a
  state, and a bulk action receives `{ request, except, group }` with the
  group's path, its rows ticked and an unticked one an exception; ticking a row
  outside it, the page or all that match ends it. While grouped
  `matchCount` says how many rows match – “select all that match” and the
  counts read it, and without it none is offered. Fold all, unfold all and
  Alt-click act on the groups of the page the table holds, the folds of other
  pages stay; the export asks `exportRows` with the grouping and writes what
  comes back, which the application orders by the groups.
* **Twenty thousand rows** where it has to be: virtualisation, sticky parts,
  columns pinned to either side and column widths that survive a view being
  restored.
* **A selection the application hears** (`onSelectionChange`): `useTable`
  calls it with the selected keys after each change – a tick, “select all”, a
  shift-click range, a clear, `selection.toggle()` – from an effect, never at
  mount or during render, so `onSelectionChange: setKeys` cannot loop. It works
  with the table's own selection, with one handed in as `selection`, and in
  server mode (there, under “all that match”, `selection.allMatching` and
  `selection.except` tell the rest).
  It gets the selected rows a reader sees – the toolbar's count, `selection.count`
  and the rows a bulk action takes – and, as a second argument, every key held,
  those a search or a condition hides included (they stay selected and come back
  with the search). A server clears the selection at a new search or condition on
  purpose: it can be “all N that match”, which belongs to its query, and a new query
  voids it.
* **Rows that change every second** (`tests-unit/rowsThatKeepArriving.test.tsx`):
  `rows` may be a new array each second – values move, a row appears, one goes.
  The sort stays and the rows stand in its order; a row keeps its place in the
  markup by its `rowKey`; the selection holds by key (the count follows the rows
  there are: a key whose row is gone leaves the set and is not ticked again if
  the row returns; an application that holds the selection outside, with
  `useTableSelection`, stores `allMatching` and `except` with the keys – in
  server mode a change of search or conditions clears them through `clear()`);
  an open Row draft stays open with what was typed and shows its
  other fields as they were when it opened, and closes only when its row is gone
  from `rows`; the Active cell stays on its row by key when a re-sort moves it,
  and where its row is gone the cell now at its index takes over; the scroll
  position and a `virtual` window stay on the same rows.
* **A grid, on request** (ADR-0034, ADR-0036): `<Table grid>` is one tab stop
  whose Active cell the arrows walk, and a column with `edit` is edited in
  place from the first click – with the core field for its value, a `validate`
  that keeps a wrong draft open, and `onCellEdit` reporting what the
  application applies. `editMode="row"` edits a whole row as one draft, saved
  on purpose (`onRowSave`); `onRowAdd` and `onRowDelete` add and delete rows
  by the table's own buttons. Without `grid` the table stays a native table.

The speeds in [`docs/capabilities.md`](https://github.com/romanhaendler/umriss-ui/blob/main/packages/table/docs/capabilities.md#performance-reference-run) are a production build's. `vite dev` runs the same work about ten times slower (a 100,000-row sort takes 3.5 s there against 0.33 s in production), so judge the table in a production build.

## More

* The demo, in a checkout: `pnpm dev:table` (port 4175). It is the documentation — one page per
  feature, each with running examples and their source, and the props tables
  generated from `src/` where a page documents a type, each prop linked to the
  examples that show it. Every export is listed in [API.md](https://github.com/romanhaendler/umriss-ui/blob/main/packages/table/API.md), one search finds
  across all seven packages, and the header switches the examples to German.
* [`CHANGELOG.md`](CHANGELOG.md) — what changes for a caller.
* **For a coding agent**: `docs/llms-full.md` inside the installed package —
  the demo as one Markdown file, pinned to the installed version: every page
  with its examples' source, its props tables and why it is built as it is,
  and an index of every export with its comment and its declaration. The running documentation of a version is opened as [the repository README describes](https://github.com/romanhaendler/umriss-ui#see-it-running): check out the tag `<package>-v<version>`, then `pnpm start`.
* [`../../docs/design-language.md`](https://github.com/romanhaendler/umriss-ui/blob/main/docs/design-language.md) — the design
  language all seven packages share.
* [`../core/README.md`](https://github.com/romanhaendler/umriss-ui/blob/main/packages/core/README.md) — the component library underneath.

## Testing

Tested under Vitest 5 and Jest 30 on jsdom. The runner lines and the setup file are in
[`@umriss-ui/core`'s Testing section](https://github.com/romanhaendler/umriss-ui/blob/main/packages/core/README.md#testing); `check:dist` runs a test of the
installed table (a column sorted) with exactly those files.

## Licence

MIT — see [`LICENSE`](LICENSE).
