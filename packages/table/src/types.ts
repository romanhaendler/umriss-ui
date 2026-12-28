/* The types of the interface.

   The typing is the product here (ADR-0017): a column is typed against the rows
   of the hook it came from, and `tests-unit/types.test-d.tsx` records what must
   compile and what must not. */

import type { HTMLAttributes, ReactNode } from "react";
import type { Formats, LimitSet, NumberOptions, RefProp, Wording } from "@umriss-ui/core";
import type { TableRequest, TableView } from "./model/view";
import type { SortDirection, SortLevel } from "./model/tableModel";
import type { TableSelection } from "./model/useTableSelection";
import type { ColumnFilter } from "./columnFilter";
import type { RowFilter } from "./rowFilter";
import type { DateFormat, ExportCell } from "./values";
import type { DatePeriod } from "./model/grouping";
import type { Pin } from "./model/pinning";

/** How a number column is written: `"percent"`, `"count"`, or Intl's number
    options plus `decimals`; the same shape as core's `NumberFormat`. */
export type NumberFormat = "percent" | "count" | NumberOptions;

/* --- Values --------------------------------------------------------------- */

/** What `rowKey` returns: `1` and `"1"` are different keys. */
export type RowKey = string | number;

/** A value that is not there: `null` or `undefined`. */
export type Absent = null | undefined;
/** The value without the absence - that is what `children` gets. */
export type Present<W> = Exclude<W, Absent>;
/** What can appear as text without `children`. */
export type Displayable = string | number | boolean | Date;

/** What a column accepts as `format`: a number format for numbers, a date
    format for points in time, nothing for every other value. */
export type FormatFor<W> = [Present<W>] extends [number]
  ? NumberFormat
  : [Present<W>] extends [Date]
    ? DateFormat
    : never;

/** An aggregate of your own: the values present and the rows of the group -
    or of the filtered set, in the footer. Its result runs through the column's
    presentation; `undefined` means there is none. */
export type AggregateFunction<W, Z> = (values: readonly Present<NoInfer<W>>[], rows: readonly Z[]) => Present<NoInfer<W>> | undefined;

/** What a column accepts as `aggregate`: sums and averages for numbers, the
    extremes for numbers and points in time, the range for points in time,
    counts for every value with a text form - or a function of your own. */
export type AggregateFor<W, Z> =
  | ([Present<W>] extends [number] ? "sum" | "avg" | "min" | "max" : never)
  | ([Present<W>] extends [Date] ? "min" | "max" | "range" : never)
  | (IsDisplayable<W> extends true ? "count" | "distinct" : never)
  | AggregateFunction<W, Z>;

/** What a column's values come to - the props a column carries for it. */
export interface AggregateOptions<W, Z> {
  /** What the column's values come to: in the footer over the filtered set,
      in a group's header over its rows. `"sum"`, `"avg"` for numbers; `"min"`,
      `"max"` for numbers and points in time; `"range"` for points in time;
      `"count"`, `"distinct"` for every value with a text form - or a function
      of your own. Always from the values, never from other aggregates; absent
      values count towards nothing; a string is not coerced - it is left out and
      warns once in development. */
  aggregate?: AggregateFor<W, Z>;
  /** The word for an `aggregate` function of your own: it stands before the
      value in the footer and is what a screen reader reads. A group header
      shows no word. A built-in kind keeps its own word, the wording's; a name
      beside it is ignored. */
  aggregateLabel?: string;
  /** The share bar in a group's header – the group's share of the filtered
      set's sum. It stands under the first column with a sum, one per header;
      `false` passes it on to the next. */
  share?: boolean;
}

/** What a column accepts as `filter`: `"list"` for every value with a text
    form, `"range"` for numbers and points in time, `"text"` for text, a filter
    from `columnFilter` only where its value type fits. */
export type FilterFor<W> =
  | (IsDisplayable<W> extends true ? "list" : never)
  | ([Present<W>] extends [string] ? "text" : never)
  | ([Present<W>] extends [number] ? "range" : [Present<W>] extends [Date] ? "range" : never)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the condition belongs to the filter; at the column only the value counts
  | ColumnFilter<Present<W>, any>;

/** What a column draws in a cell: the value present and its row. */
export type Presentation<W, Z> = (value: Present<W>, row: Z) => ReactNode;

/** `true` where the value present can appear as text without `children`
    (`Displayable`), `false` otherwise - what decides the filters and
    aggregates a column offers. */
export type IsDisplayable<W> = [Present<W>] extends [never]
  ? false
  : [Present<W>] extends [Displayable]
    ? true
    : false;

/** Without a text form `children` is required. */
type ChildrenFor<W, Z> = IsDisplayable<W> extends true
  ? {
      /** How the value appears: `(value, row)`. Never called for an absent
          value - `absent` says what stands there. Required where the value has
          no text form. */
      children?: Presentation<W, Z>;
    }
  : {
      /** How the value appears: `(value, row)`. Never called for an absent
          value - `absent` says what stands there. Required where the value has
          no text form. */
      children: Presentation<W, Z>;
    };

/** The field names of a row. */
export type Field<Z> = Extract<keyof Z, string>;

/** The field names whose value is a number or may be absent. */
export type NumberField<Z> = {
  [K in Field<Z>]: Z[K] extends number | Absent ? K : never;
}[Field<Z>];

/* --- Editing (grid mode) --------------------------------------------------- */

/** What a column accepts as `edit`: the core field for its value - `"text"`
    for text, `"number"` for numbers, `"date"` for points in time, `"select"`
    for text and numbers, `"dateTime"` for points in time with a time of day,
    `"boolean"` for a checkbox - or an editor of your own. A `"date"` over
    values that carry a time of day edits as `"dateTime"`. */
export type EditFor<W, Z> =
  | ([Present<W>] extends [string] ? "text" | "select" : never)
  | ([Present<W>] extends [number] ? "number" | "select" : never)
  | ([Present<W>] extends [Date] ? "date" | "dateTime" : never)
  | ([Present<W>] extends [boolean] ? "boolean" : never)
  | ((editor: CellEditorProps<W, Z>) => ReactNode);

/** What an editor of your own receives. The table holds the draft; Enter,
    Escape and Tab stay the table's, bubbling up from the field. */
export interface CellEditorProps<W, Z> {
  /** The draft - the cell's value until the field changes it. */
  value: W | null;
  /** Changes the draft. */
  onChange: (value: W | null) => void;
  /** Commits - the draft, or the value given. A picker commits on its pick. */
  commit: (value?: W | null) => void;
  row: Z;
  /** The draft did not validate: the field shows it; the message stands beneath. */
  invalid: boolean;
  /** The field's name: what is edited, for which row. The `FormField` around
      the editor already names a core field by it. */
  label: string;
}

/** The props a column carries for editing in grid mode (`<Table grid>`). */
export interface EditOptions<W, Z> {
  /** Edits the column's cells in place in grid mode: Enter, F2 or typing
      starts it; Enter commits and goes one row down (Shift+Enter: up), Tab
      commits and goes to the next cell that edits, Escape cancels. A click
      opens it with the caret where the click was; Delete or Backspace on the
      cell empties it - a select only where `null` or `""` is among its options, else it opens. The table applies
      nothing - the edit is reported through the table's `onCellEdit`. */
  edit?: EditFor<W, Z>;
  /** What `edit="select"` offers.
      @default the values that occur */
  editOptions?: readonly Present<W>[];
  /** Checks a draft before it is reported: a message keeps the editor open
      and stands beneath the field, as in a `FormField`; nothing lets it
      through. */
  validate?: (value: W | null, row: Z) => string | null | undefined;
}

/** An edit the user committed - reported, not applied. */
export interface CellEdit<Z, Key extends RowKey = string> {
  rowKey: Key;
  columnId: string;
  /** The editor's value: text for `"text"`, a number or null for
      `"number"`, a day or null for `"date"`, an instant or null for `"dateTime"`, a boolean
      for `"boolean"`, an option for `"select"`. */
  value: string | number | boolean | Date | null;
  row: Z;
}

/** A Row draft the user saved (ADR-0036) - reported, not applied. */
export interface RowSave<Z, Key extends RowKey = string> {
  rowKey: Key;
  /** The columns the draft changed, by column id, with their editors' values. */
  changes: Readonly<Record<string, string | number | boolean | Date | null>>;
  row: Z;
}

/** A new row the user saved: every column that edits, by column id. */
export interface RowAdd {
  values: Readonly<Record<string, string | number | boolean | Date | null>>;
}

/** A row the user asked to delete, and confirmed. */
export interface RowDelete<Z, Key extends RowKey = string> {
  rowKey: Key;
  row: Z;
}

/* --- Columns -------------------------------------------------------------- */

/** What every column takes, whatever its value: label, width, pinning and
    what the user may do with it. */
export interface ColumnBase {
  /** Names the column in its header, in the column menu and in the header row of the export. */
  label: string;
  /** This column names the row: row header cells, never hideable, the column
      `pin="start"` pins, and the name by which the row's selection, expander and
      actions are read out. At most one per table. */
  rowHeader?: boolean;
  /** Right-aligned with tabular figures. Before there is a value - while the first rows load - a column
      with a number `format`, `aggregate="sum"` or `"avg"`, `edit="number"` or `filter="range"` counts as
      numeric; any other numeric column of a table that loads needs `numeric`.
      @default decided by the first value present */
  numeric?: boolean;
  /** The side the whole column stands on - label with its tools, values, footer,
      aggregates and loading rows: flush at the start, centred, or flush at the end.
      It decides the side alone; `numeric` keeps deciding the figures.
      @default `"end"` for a numeric column, otherwise `"start"` */
  align?: "start" | "center" | "end";
  /** Initial width in pixels.
      @default the browser's */
  width?: number;
  /** A share of the width the other columns leave, so that the table fills its
      frame: two columns with `flex={1}` split it equally. A width, declared or
      dragged by hand, ends the flex of that column.
      @default none: the column is as wide as its content */
  flex?: number;
  /** The least width of a column with `flex`, in pixels: it shrinks to it
      before the table scrolls sideways, and its values end in an ellipsis there.
      @default the width of its label */
  minWidth?: number;
  /** Shows the drag grip on the header cell.
      @default false */
  resizable?: boolean;
  /** Keeps the column in view while the table scrolls sideways: in a block
      before every other column, or after them. The user can change it in the
      column menu; the view carries the change. Pinned blocks take at most
      half of the width the table shows: on a narrower one the end block, then
      the start block scrolls with the rest, and sticks again when there is room. */
  pin?: Pin;
  /** Whether the column can be sorted by.
      @default `true` when the value is text, a number, a point in time or a boolean */
  sortable?: boolean;
  /** The direction the column's first sort takes; the next one turns it.
      `"desc"` where the largest value is the one looked for.
      @default "asc" */
  firstSort?: SortDirection;
  /** Takes part in the search.
      @default `true` for text, `false` otherwise */
  searchable?: boolean;
  /** Can the table be grouped by this column?
      @default `true` when its value is text, a number, a point in time or a
      boolean, or it has a `groupValue` */
  groupable?: boolean;
}

/** What a column shows where its value is absent. */
interface AbsentContent<Z> {
  /** What stands in place of an absent value (`null`, `undefined`, `NaN`):
      a node, or a function of the row. Presentation only - the value stays
      absent in sort, filters, search, totals, groups, copy and export. Where
      it gives `null` or `undefined`, the muted dash stands.
      @default the muted dash */
  absent?: ReactNode | ((row: Z) => ReactNode);
}

/** How a value that does not sort or export itself does so after all. */
export interface ValuePaths<W> {
  /** What is sorted by, when not by the value itself. */
  sortValue?: (value: Present<W>) => string | number | Absent;
  /** What stands in the export, when not the value itself. */
  exportValue?: (value: Present<W>) => string | number | Absent;
  /** What is grouped by, when not the value itself - a group header of a number, say.
      Rows whose group value is absent form a group of their own, and so do those whose value is a blank text. */
  groupValue?: (value: Present<W>) => string | number | boolean | Date | Absent;
}

/** `group` on a point in time: its rows are grouped by day, ISO week, month or
    year. */
export type GroupFor<W> = [Present<W>] extends [Date] ? DatePeriod : never;

/** The props of a column over a field `K` of the row `Z`: what every column
    takes, and what the field's value decides - its format, filter, grouping,
    aggregate and editing. */
export type FieldColumn<Z, K extends Field<Z>> = ColumnBase &
  AbsentContent<Z> &
  ValuePaths<Z[K]> & {
    /** A field of the row. Supplies the column's `id` at the same time. */
    value: K;
    /** An id of your own instead of the field name – for two columns over the same field. */
    id?: string;
    /** A standard presentation by name: `"percent"`, `"count"` or
        `{ decimals }` for numbers, `"date"`, `"time"`, `"dateTime"`,
        `"timeWithSeconds"` or `"dateTimeWithSeconds"` for points in time. Alignment, sorting, export and footer stay with the value. */
    format?: FormatFor<Z[K]>;
    /** A filter in the column header: `"list"` offers the values that occur,
        `"range"` two bounds (numbers or points in time), `"text"` operators over
        a text, a filter from
        `columnFilter` asks whatever it asks itself. Its condition stands in the
        table toolbar. */
    filter?: FilterFor<Z[K]>;
    /** Groups points in time by `"day"`, `"week"`, `"month"` or `"year"`. */
    group?: GroupFor<Z[K]>;
  } & AggregateOptions<Z[K], Z> &
  EditOptions<Z[K], Z> &
  ChildrenFor<Z[K], Z>;

/** A computed column's props: its value is a function of the row, so it needs
    an `id`. */
export type Computed<Z, W> = ColumnBase &
  AbsentContent<Z> &
  ValuePaths<W> & {
    /** The id is required where the value is a function. */
    id: string;
    value: (row: Z) => W;
    /** The word for an `aggregate` function of your own: it stands before the
        value in the footer and is what a screen reader reads. A group header
        shows no word. A built-in kind keeps its own word, the wording's; a name
        beside it is ignored. */
    aggregateLabel?: string;
    /* The two names stand here without a condition on the value type, unlike on
       a field column: the value of a computed column is derived from `value`,
       and a condition over this W is not yet resolved when the overload is
       chosen - `filter="range"` would then leave the whole column untyped. A
       filter of your own is still checked against the value. */
    /** A filter in the column header: `"list"` offers the values that occur,
        `"range"` two bounds (meaningful only for numbers and points in time),
        `"text"` operators over a text, a filter from `columnFilter` asks
        whatever it asks itself. */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the condition belongs to the filter
    filter?: "list" | "range" | "text" | ColumnFilter<Present<W>, any>;
    /** Edits the column's cells in place in grid mode - see a field column's `edit`. */
    edit?: "text" | "number" | "select" | "date" | "dateTime" | "boolean" | ((editor: CellEditorProps<W, Z>) => ReactNode);
    /** What `edit="select"` offers.
      @default the values that occur */
    editOptions?: readonly Present<W>[];
    /** Checks a draft before it is reported; a message keeps the editor open. */
    validate?: (value: W | null, row: Z) => string | null | undefined;
  };

/* The overloads differ by REQUIRED properties, so that an unfitting
   one drops out before it fixes the parameters of `children`; the field column
   stands last, because TypeScript shows the message of the last one and a
   mistyped field name is the most frequent error. */
/** The `Column` of a table, typed at its row: a field column names a field in
    `value`, a computed column a function and an `id`. What it accepts as
    `aggregate`, `filter`, `format` and `edit` follows from the type of its
    value. */
export interface ColumnComponent<Z> {
  <W extends number | Absent>(
    props: Computed<Z, W> & {
      aggregate: "sum" | "avg" | "min" | "max" | "count" | "distinct";
      share?: boolean;
      format?: NumberFormat;
      children?: Presentation<W, Z>;
    },
  ): ReactNode;
  <W extends Date | Absent>(
    props: Computed<Z, W> & {
      aggregate: "min" | "max" | "range" | "count" | "distinct";
      format?: DateFormat;
      group?: DatePeriod;
      children?: Presentation<W, Z>;
    },
  ): ReactNode;
  <W extends Date | Absent>(
    props: Computed<Z, W> & {
      group: DatePeriod;
      aggregate?: "min" | "max" | "range" | "count" | "distinct";
      format?: DateFormat;
      children?: Presentation<W, Z>;
    },
  ): ReactNode;
  <W extends number | Absent>(
    props: Computed<Z, W> & { format: NumberFormat; aggregate?: AggregateFunction<W, Z>; share?: boolean; children?: Presentation<W, Z> },
  ): ReactNode;
  <W extends Date | Absent>(
    props: Computed<Z, W> & { format: DateFormat; group?: DatePeriod; aggregate?: AggregateFunction<W, Z>; children?: Presentation<W, Z> },
  ): ReactNode;
  <W>(
    props: Computed<Z, W> & {
      format?: never;
      aggregate?: AggregateFunction<W, Z>;
      children: Presentation<W, Z>;
    },
  ): ReactNode;
  <W extends Displayable | Absent>(
    props: Computed<Z, W> & { format?: never; aggregate?: "count" | "distinct" | AggregateFunction<W, Z>; children?: never },
  ): ReactNode;
  <K extends Field<Z>>(props: FieldColumn<Z, K>): ReactNode;
}

/* --- Group keys ----------------------------------------------------------- */

/** What every group key takes, whatever its value. */
export interface GroupKeyBase {
  /** Names the group key where a grouping is chosen, and in the grouping's tag in the table toolbar. */
  label: string;
}

/** A value the table can be grouped by without being a column: no cell, no
    export, no entry among the columns - only where a grouping is chosen. */
export interface GroupKeyComponent<Z> {
  <W extends string | number | boolean | Date | Absent>(
    props: GroupKeyBase & {
      /** The id is required where the value is a function. */
      id: string;
      value: (row: Z) => W;
      groupValue?: (value: Present<W>) => string | number | boolean | Date | Absent;
      group?: GroupFor<W>;
    },
  ): ReactNode;
  <K extends Field<Z>>(
    props: GroupKeyBase & {
      /** A field of the row; supplies the id at the same time. */
      value: K;
      id?: string;
      groupValue?: (value: Present<Z[K]>) => string | number | boolean | Date | Absent;
      group?: GroupFor<Z[K]>;
    },
  ): ReactNode;
}

/** @deprecated since 0.58 - use GroupKeyBase. */
export type GroupByBase = GroupKeyBase;

/** @deprecated since 0.58 - use GroupKeyComponent. */
export type GroupByComponent<Z> = GroupKeyComponent<Z>;

/** The properties of a column, as `column()` supplies them. */
export type ColumnPreset<P, K extends Field<P> = Field<P>> = FieldColumn<P, K>;

/* --- The verdict column --------------------------------------------------- */

/** What every verdict column takes, whether its value is a field or a
    function. */
export interface VerdictBase<Z = never> extends Pick<ColumnBase, "label" | "width" | "flex" | "minWidth" | "resizable" | "pin" | "firstSort"> {
  /** The limit set every value is read against, or a function of the row that
      gives the row's own. Where it gives `undefined` there is no rule: the value
      stands without a glyph and without a verdict, sorting by verdict puts the
      row last and `"worst"` leaves it out. A function is held like an inline
      `value`, by its source text: a closure over a changed outer variable reads
      as unchanged - carry the variable in the row, or give the column a `key`
      that changes with it. */
  limits: LimitSet | ((row: Z) => LimitSet | undefined);
  /** How the value and its excess are written, or a function of the row that
      gives the row's own. The excess takes its sign from the side of the
      limit, whatever `signDisplay` says.
      @default a plain number, also where the function gives `undefined` */
  format?: NumberFormat | ((row: Z) => NumberFormat | undefined);
  /** What the column sorts by: by the weight of the verdict (with equal
      weight the existing order stays) – or by the value.
      @default "verdict" */
  sortBy?: "verdict" | "value";
  /** The side the whole column stands on: flush at the start, centred, or flush at the end.
      @default "end" */
  align?: "start" | "center" | "end";
  /** A verdict column has no list filter: four verdicts are filtered through the sort. */
  filter?: never;
  /** `"worst"`: the worst verdict among the rows – in the footer and in a
      group's header. Among equal verdicts the reading farthest beyond its
      limit, in relation to the limit's size. */
  aggregate?: "worst";
  /** The word for the aggregate in the footer, read by a screen reader. */
  aggregateLabel?: string;
}

/** The `VerdictColumn` of a table, typed at its row: a numeric field, or a
    function with an `id`, whose value is read against `limits` and shown with
    its verdict. */
export interface VerdictColumnComponent<Z> {
  (props: VerdictBase<Z> & { id: string; value: (row: Z) => number | Absent }): ReactNode;
  <K extends NumberField<Z>>(props: VerdictBase<Z> & { value: K; id?: string }): ReactNode;
}

/* --- Row trimmings -------------------------------------------------------- */

/** The props of `RowDetail`: what an expanded row shows underneath it. */
export interface RowDetailProps<Z> {
  /** What stands underneath an expanded row. */
  children: (row: Z) => ReactNode;
}

/** The props of `RowActions`: the `Action`s of each row, in its menu. */
export interface RowActionsProps {
  /** The row's `Action`s. */
  children: ReactNode;
  /** Whether the actions column sticks at the end of the row while the table
      scrolls sideways. `false` leaves it in the flow, for a place too narrow
      for a pinned block - the application decides, by its own measure. A
      column pinned to the end takes the actions with it regardless.
      @default true */
  pinned?: boolean;
  /** The old name of `pinned`.
      @deprecated since 0.58 - use pinned. */
  pin?: boolean;
}

interface ActionBase<Z> {
  /** The label – text, because it is read out together with the row's name. */
  children: string;
  /** `"danger"` for an action that destroys something – that is how it appears in the menu and in the table toolbar. */
  tone?: "default" | "danger";
  /** Whether the action is unavailable for a row. It stays in the row's menu, announced as unavailable. A function is asked each row. @default false */
  disabled?: boolean | ((row: Z) => boolean);
  /** Whether the action is absent for a row. A function is asked each row; with `bulk` a row it hides is left out of the list. @default false */
  hidden?: boolean | ((row: Z) => boolean);
}

/** The props of `Action`: one action on a row, or with `bulk` on a list of
    rows - then it also stands in the table toolbar for the selection. */
export type ActionProps<Z, Key extends RowKey = string, S extends boolean = false> =
  | (ActionBase<Z> & {
      bulk?: false;
      /** Gets the row the action was triggered on. */
      onSelect: (row: Z) => void;
    })
  | (ActionBase<Z> & {
      /** Acts on a list: at the row on a list made from it, in the table
          toolbar on the selection within the filtered set. */
      bulk: true;
      /** With `bulk` a list: at the row one made from it, in the table toolbar the selection. */
      /* A method, not a property: a server table stays assignable where an
         automatic one is asked for (`of`). */
      onSelect(selected: S extends true ? Z[] | AllMatching<Key> : Z[]): void;
    });

/** What a server-mode bulk action receives, in the toolbar, while all that
    match are selected, or a group of them: the request they match and the keys unticked since.
    `Array.isArray` tells it from rows - the rows are typed as a mutable array
    so that it narrows both ways. */
export interface AllMatching<Key extends RowKey = string> {
  request: TableRequest;
  except: readonly Key[];
  /** Set when a group's box was ticked instead: the group's path (`groupPath`)
      under the request's grouping. The rows of that group that match are
      selected, less those in `except`. */
  group?: string;
}

/** What a row carries in classes and data attributes. */
export type RowAttributes = { className?: string } & {
  [data: `data-${string}`]: string | undefined;
};

/** What `renderRowLink` puts on the link it renders. */
export interface RowLinkProps {
  href: string;
  className: string;
  children: ReactNode;
}

/** The props of `Table`: how the table looks and behaves. Its state comes from
    `useTable`, its columns from the JSX inside it. */
export interface TableProps<Z, Key extends RowKey = string> extends Omit<HTMLAttributes<HTMLDivElement>, "children">, RefProp<HTMLDivElement> {
  /* `ref`, `className`, `style` and the rest reach the outer frame. The names
     (`aria-label`, `aria-labelledby`, `aria-describedby`) reach the <table>. */
  /** Adds the selection column. "All" means: the filtered set. */
  selectable?: boolean;
  /** Keeps the header row visible while scrolling. */
  stickyHeader?: boolean;
  /** Discreet zebra stripes. */
  striped?: boolean;
  /** How tightly the rows stand.
      @default the density of the `UmrissProvider`, else `"regular"` */
  density?: "regular" | "compact";
  /** Height of the scroll area, e.g. "480px". A virtualised table needs it. Without it the table
      takes the whole of a parent of definite height, a stretched Card's body included: beside
      other content there, make that parent a flex column, or wrap table and content in a `<div>`. */
  maxHeight?: string;
  /** What stands in the body when there are no rows. Empty because of a filter
      the table shows itself – with the way back. */
  empty?: ReactNode;
  /** Shows placeholder rows instead of the rows. */
  loading?: boolean;
  /** Classes and data attributes per row. */
  rowProps?: (row: Z) => RowAttributes;
  /** The key of the row the rest of the screen follows - the table marks it
      with `aria-current` and an accent bar, apart from the selection. The table
      keeps no copy: pass the key you hold, `null` for none. */
  currentRow?: Key | null;
  /** A primary click on a row, outside its controls - the checkbox, the
      expander, the actions and any button of yours in a cell - with the row's
      key and the row. Also called for the row already current, so that you
      decide whether a second click clears it. By the keyboard: in a native
      table the content of the row-header cell becomes a button (Enter and
      Space), so a control of your own in that cell would stand inside it; in
      grid mode Enter on a cell with nothing to edit or enter. Without a
      `rowHeader` column the keyboard cannot choose a row. */
  onCurrentRowChange?: (key: Key, row: Z) => void;
  /** The address of a row that has a page of its own. The content of its
      row-header cell becomes a link, and a click elsewhere in the row does what
      a click on that link does, with its modifier keys and the middle button.
      `undefined`: the row leads nowhere. An address other than http, https,
      mailto, tel or relative is dropped. Needs a `rowHeader` column in
      the row: hidden or grouped by, it leaves the rows plain. A row with an
      address does not report to `onCurrentRowChange`. */
  rowHref?: (row: Z) => string | undefined;
  /** Renders the link of `rowHref`, for a client-side router. Render one `<a>`
      with all of `props`, its `href` and `className` too. */
  renderRowLink?: (props: RowLinkProps, row: Z) => ReactNode;
  /** `false`: the user cannot group this table, and the hook's
      `defaultGrouping`, where it names one, is a fixed grouping. It has no tag
      and no choice, and a grouping from a view or `setGrouping` is passed over.
      Folding stays. Leave it out where the user may change or remove the
      grouping. */
  groupable?: boolean;
  /** Grid mode: the table is one tab stop, and the arrows walk its cells -
      Home and End in the row, Ctrl+Home and Ctrl+End to the table's ends,
      PageUp and PageDown by the rows in view. A cell's own controls are
      reached with Enter or F2 and left with Escape; a column with `edit` is
      edited in place. Without it the table stays a native table. */
  grid?: boolean;
  /** Grid mode: an edit the user committed. The table applies nothing; the
      cell shows the new value when the rows passed in carry it. */
  onCellEdit?: (edit: CellEdit<Z, Key>) => void;
  /** Grid mode (ADR-0036): `"cell"` reports every cell as it is left
      (`onCellEdit`); `"row"` opens every cell of a row that edits at once, as
      one **Row draft**, and reports it only when the row is saved on purpose
      (`onRowSave`) - by its Save button or Enter; Escape or Discard drops it.
      A row with a draft is left only by saving or discarding it. */
  editMode?: "cell" | "row";
  /** `editMode="row"`: a saved Row draft, with the columns it changed. */
  onRowSave?: (save: RowSave<Z, Key>) => void;
  /** Grid mode: puts up a "New row" button - in the table toolbar, or beneath
      the table without one. It opens an empty Row draft above the rows; saved,
      it is reported whole. The row appears when the rows passed in carry it. */
  onRowAdd?: (add: RowAdd) => void;
  /** What a new row starts with - the values the columns read before anything
      is typed. Without it, nothing. */
  newRow?: () => Partial<Z>;
  /** Grid mode: a Delete button on every row, which asks inside its row before
      the delete is reported. The table removes nothing. */
  onRowDelete?: (remove: RowDelete<Z, Key>) => void;
  /** Columns, `RowDetail`, `RowActions` and the unbound parts. */
  children?: ReactNode;
  /** Keeps the row header column visible while scrolling sideways - the same as
      `pin="start"` on the row header.
      @deprecated since 0.58 - use pin="start" on the row-header column. */
  stickyRowHeader?: boolean;
}

/* --- Conditions ----------------------------------------------------------- */

/** The condition of a list filter: the chosen values, an absent one as `null`. */
export type ListCondition<W> = readonly (Present<W> | null)[];

/** The condition of a range filter: both bounds inclusive, each may be absent. */
export interface RangeCondition<W> {
  from?: W;
  to?: W;
}

/** How a text filter compares: without regard to case, with the formats' locale.
    `isEmpty` takes no value and holds for an absent text and for "". */
export type TextOperator = "contains" | "notContains" | "startsWith" | "endsWith" | "equals" | "isEmpty";

/** One term of a text condition. A term whose operator needs a value and has
    none (or "") requires nothing and is left out. */
export interface TextTerm {
  operator: TextOperator;
  value?: string;
}

/** The condition of a text filter: one or two terms, joined by `join`
    (`"and"` unless given). Plain JSON - the view keeps it and a server request
    carries it as it is, under the column's id. */
export interface TextCondition {
  join?: "and" | "or";
  terms: readonly [TextTerm] | readonly [TextTerm, TextTerm];
}

/** What can be set as a condition on a field: a list of its values, for
    numbers and points in time a range, and for text a text condition. */
export type FieldCondition<W> =
  | ListCondition<W>
  | ([Present<W>] extends [string] ? TextCondition : never)
  | ([Present<W>] extends [number] ? RangeCondition<number> : [Present<W>] extends [Date] ? RangeCondition<Date> : never);

/** Sets a condition from outside. Typed at the field of the row, not at the
    column: the columns stand in the JSX, and the hook does not see that
    (ADR-0017). An id that is not a field name – a computed column or an `id` of
    one's own – takes any condition; through it the condition of a filter of
    one's own is set as well. */
export interface SetFilter<Z> {
  <B>(filter: RowFilter<Z, B>, condition: B | null): void;
  <K extends Field<Z>>(column: K, condition: FieldCondition<Z[K]> | null): void;
  <I extends string>(column: I & (I extends Field<Z> ? never : unknown), condition: unknown): void;
}

/* --- The hook ------------------------------------------------------------- */

interface TableOptionsCommon<Z, Key extends RowKey = string> {
  /** A stable key per row – the basis of selection and expansion. */
  rowKey: (row: Z) => Key;
  /** How many rows a page holds in flow, or with `maxHeight`, and the start
      value in a frame of definite height before it is measured: there a page
      holds the whole lines the frame leaves between the head and the pager.
      @default 10 */
  pageSize?: number;
  /** The application's sort; it is the default that `view` leaves out.
      @default null */
  defaultSort?: SortLevel | readonly SortLevel[] | null;
  /** The application's grouping: a column or group key, or up to three, the
      outermost first. It is the default that `view` leaves out.
      @default ungrouped, until the user groups */
  defaultGrouping?: GroupingId<Z> | readonly GroupingId<Z>[];
  /** Which rows the table has at all – by permission, by tenant, by anything the
      user is not meant to undo. It is invisible: never a condition, never
      reset, never part of the view, and "43 of 1,204" counts only the rows it
      admits. It may stand in the call; a change leaves the page standing, and
      the model clamps it. */
  preFilter?: (row: Z) => boolean;
  /** The row filters the table has: conditions the application defines over
      the whole row and sets with `t.setFilter(filter, condition)` from a
      control of its own. Named here so that a condition from `initialView`,
      which arrives by id, is known in the first render. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each filter has a condition of its own; at the table only the row counts
  rowFilters?: readonly RowFilter<Z, any>[];
  /** The view to start from, read once when the hook first runs; a different
      value on a later render is ignored, as React ignores a changed
      `defaultValue`. To go to a view later, call `setView`. The table
      remembers none: where a view is kept is the application's decision.
      Names no column carries fall out. */
  initialView?: TableView;
  /** Every change the reader makes, once, always the whole view - the one to
      keep, or to hand another table's `setView`. Not called for the view the
      table starts with, nor for one `setView` applies. */
  onViewChange?: (view: TableView) => void;
  /** Renders only what stands in the scroll area; paging is then off. Every
      row is one row pitch tall, which the table measures itself (ADR-0042). */
  virtual?: boolean | { overscan?: number };
  /** A selection from outside instead of its own – when the application holds it. */
  selection?: TableSelection<Key>;
  /** Called with the selected keys after each change – the user's or the API's,
      its own selection or the one handed in – from an effect, never at mount.
      Under "all that match" (server mode) the keys are the ones ticked
      before it; `selection.allMatching` and `selection.except` tell the rest.
      `keys` are the selected rows a reader sees - the toolbar's count - and
      `all` every key held, those a search or a condition hides included. */
  onSelectionChange?: (keys: Key[], all: Key[]) => void;
}

/** The table holds every row and does the work itself. */
interface AutomaticMode<Z, Key extends RowKey = string> {
  /** Without it the table holds every row and does the work itself. */
  server?: false;
  /** Tree rows: the children of a row - `undefined` for a leaf, an array for a
      branch. The rows passed in are then the roots, and every branch gets a
      fold in its row header. Every level sorts on its own, a search shows a
      match with the rows above it, and the footer sums the top level. Not
      with grouping or pagination. `null` is a branch whose children are not
      loaded yet: it gets a fold, and opening it calls `onBranchOpen`. Until
      they are loaded, search, sort, selection and export see it without rows. */
  childRows?: (row: Z) => readonly Z[] | null | undefined;
  /** Tree rows: a branch that `childRows` answers `null` for was opened - by
      the user, by `defaultBranches` or by a view. Load its children and answer
      through `childRows`. A returned promise puts a loading line under the
      branch while it is pending; a rejection shows its message there with
      "Try again", which calls this again. The table fetches nothing itself. */
  onBranchOpen?: (key: Key, row: Z) => void | Promise<unknown>;
  /** Tree rows: the branches open on the first render - their keys, or how
      many levels stand open (`1` = the roots open). It is the default `view` leaves out. */
  defaultBranches?: readonly Key[] | number;
  rowCount?: never;
  onRequest?: never;
  exportRows?: never;
  filterOptions?: never;
  answers?: never;
  error?: never;
  totals?: never;
  groups?: never;
  matchCount?: never;
}

/** One group line of a server's answer (`groups`): a group the page shows
    rows of, or a folded one. */
export interface ServerGroup {
  /** The group's values from the outermost level to its own, one per level it
      stands on: `["open"]` is a group of the first level, `["open", "high"]`
      one of the second inside it. Dates are `Date`s, as the column's value is. */
  path: readonly unknown[];
  /** How many rows the group has over every match, not on this page. */
  count: number;
  /** By column id, what the column's declared `aggregate` comes to over the
      group's rows, as the footer's `totals` do over the table's. */
  totals?: Readonly<Record<string, unknown>>;
  /** The index in `rows` before which the group's line stands; for a group
      the page ends or folds before any row, `rows.length` or the next one's. */
  at: number;
  /** The group began on an earlier page: its header is repeated at the top of
      this one, marked "continued", as a grouped table in the browser does. */
  continued?: boolean;
}

/** Server mode: the rows are the page a server answered for the request the
    table reported. The table searches, filters, sorts, groups and pages nothing of
    its own; a grouping is the server's, answered as `groups`. After a full page is ticked, select all
    offers every row that matches, as a state a bulk action receives as
    `AllMatching`; the export writes every match when `exportRows` is given and
    the page, saying so, when it is not; the footer shows `totals` or nothing,
    since a sum over one page would be called the sum. */
interface ServerMode<Z> {
  /** Server mode: the rows are one page a server answered. */
  server: true;
  childRows?: never;
  onBranchOpen?: never;
  defaultBranches?: never;
  /** How many rows the server's filtered set has - the pages and the counts
      read it. */
  rowCount: number;
  /** The request changed: search, conditions, sort, page or page size. Called
      once when the table first stands and once per change, with every one of
      the seven present - a width, an order, a pin or a hidden column asks the
      server nothing; `onViewChange` hears those. */
  onRequest: (request: TableRequest) => void;
  /** The request the rows answer. While it is not the table's current request
      (compared by key) the table is busy as `loading` makes it: the rows dim,
      take no pointer and `aria-busy` is set, while the search, the conditions
      and the page already show the new request - so an answer that comes late
      never stands as current. Without it the rows are taken as the current
      answer. In development the table warns once when it has matched none of
      the requests it reported. */
  answers?: TableRequest;
  /** The failure of the fetch, a message the application wrote: it stands in
      place of the rows, in the height of a page, with "Try again", which calls
      `onRequest` with the current request once more. With `answers` it is the
      failure of that request and shows only while it is the current one;
      without, as soon as it is set. It wins over `loading`. The table clears
      nothing - the application does, usually in `onRequest`. */
  error?: string;
  /** By column id, the value of the column's declared `aggregate` over every
      match - handed in beside `rows` and current when `answers` is. The footer
      shows when this is passed and a column declares an `aggregate`; its cells
      take the value instead of computing it, formatted with the column's
      format (a `range` is `[min, max]`; every kind and an aggregate of one's
      own are taken as given). A missing key shows the absent value; while the
      table is busy the cells are skeleton. Without it there is no footer. */
  totals?: Readonly<Record<string, unknown>>;
  /** The group lines of the page, when the request's `grouping` is not empty:
      the application names the groups and the table draws them - their
      counts and totals are over every match, and it computes nothing over
      the rows. In the order of the lines, the outer group before the groups
      inside it; the rows below each group follow it in `rows`. A page counts
      lines, headers and rows alike, so `rowCount` counts lines while
      grouped, and a folded group (`request.folded`) comes without its rows.
      Missing or malformed, the rows are shown ungrouped and development
      says why. Hand it back with the `answers` it belongs to. */
  groups?: readonly ServerGroup[];
  /** While grouped, how many rows the server's filtered set has: `rowCount`
      then counts lines. "Select all that match", the count of what is selected
      and the toolbar's entries read it. Without it, a grouped table offers
      no "all that match" and names no count of entries. */
  matchCount?: number;
  /** The values a list filter offers for a column, `null` for an absent one -
      the table cannot count what it does not hold. */
  filterOptions?: (column: string) => readonly unknown[];
  /** Every row of a request, for the export: `Export` hands over the current
      request unchanged and writes what comes back in the visible columns. The
      application ignores `page` and `pageSize`, keeps the sort, and caps or
      refuses a set that is too large - a rejection's message shows beside the
      button. Without it `Export` writes the page. */
  exportRows?: (request: TableRequest) => Promise<readonly Z[]>;
}

/** The options of `useTable`: automatic, or in server mode over a server's rows. */
export type TableOptions<Z, Key extends RowKey = string> = TableOptionsCommon<Z, Key> & (AutomaticMode<Z, Key> | ServerMode<Z>);

/** What a format writes: the header labels, the widths the table holds, whether
    a column's own `exportValue` made its values (`own`: written as they come),
    whether a date column is a column of days (`day`, from its `format`; unset: the
    writer decides by whether every date lies at midnight),
    and the rows as typed cells. A tree's level is its first column, a number.
    `totals` is the line under them where a column has an aggregate: what it
    comes to over every row written; the CSV does not write it. */
export interface ExportSheet {
  columns: readonly { label: string; width?: number; own?: true; day?: boolean }[];
  rows: readonly (readonly ExportCell[])[];
  totals?: readonly ExportCell[];
}

/** What the language in use hands a format. */
export interface ExportContext {
  formats: Formats;
  wording: Wording;
  /** The wall-clock fields of an instant in the table's time zone; absent
      without one, where the writer reads the Date's own. A format that must
      import nothing gets the zone this way, as data. */
  wallClock?: (d: Date) => { year: number; month: number; day: number; hours: number; minutes: number; seconds: number };
}

/** A way to write the export: the file's extension and MIME type, and the
    function that turns the sheet into `R` - text or bytes. */
export interface ExportFormat<R = string> {
  extension: string;
  mime: string;
  write: (sheet: ExportSheet, context: ExportContext) => R;
}

/** The state of a table, as everything outside the columns reads it. */
export interface TableSnapshot<Z, Key extends RowKey = string> {
  /** All the rows passed in, including those the pre-filter does not admit. */
  rows: readonly Z[];
  /** The filtered set: what the pre-filter admits and search and filters leave, across all pages. */
  filtered: readonly Z[];
  /** What is rendered right now: the page or the window. */
  visible: readonly Z[];
  /** The page shown, from 1. Without `Pagination` always 1. */
  page: number;
  /** How many pages the filtered set makes. */
  pageCount: number;
  /** Rows per page now: the whole lines a filled frame holds, otherwise the
      chosen size. */
  pageSize: number;
  /** Changes the page, clamped to those that exist. */
  setPage: (page: number) => void;
  /** Sets the rows per page, a choice the view keeps. The page follows the row
      the user looks at - the one with focus, else the current row on the page,
      else the top row - and does not go back to page one; a search, a filter
      and a sort still do. `"fit"` takes the choice back: in a filled frame the
      page is what the frame holds again. */
  setPageSize: (size: number | "fit") => void;
  /** The search text. */
  search: string;
  /** Sets the search text; back to page one. */
  setSearch: (search: string) => void;
  /** The sort levels, the first one first – only over columns that registered. */
  sort: readonly SortLevel[];
  /** Sorts by a column, in its `firstSort` direction first; called again, it
      turns. With `additive` a level is added instead of replacing the sort,
      turned on the second call and taken out on the third. */
  toggleSort: (column: string, additive?: boolean) => void;
  /** The ids of the hidden columns. */
  hidden: readonly string[];
  /** Hides a column or shows it again. The row header stays. */
  toggleColumn: (column: string) => void;
  /** The order of the columns as ids, as the user chose it. */
  order: readonly string[];
  /** Reorders the columns – on header, body and footer at once. */
  setOrder: (order: readonly string[]) => void;
  /** The pinned columns by id - the declared ones until the user chooses. */
  pinned: Readonly<Record<string, Pin>>;
  /** Pins a column to the start or the end, or unpins it with `null`. */
  setPin: (column: string, pin: Pin | null) => void;
  /** The widths in pixels: those of the columns, and over them the dragged ones. */
  widths: Readonly<Record<string, number>>;
  /** Sets the width of a column; `undefined` takes it back. */
  setWidth: (column: string, width: number | undefined) => void;
  /** Sets every column to the width of its content - the measurement of the
      grip's double click, for all columns at once. */
  autoSizeColumns: () => void;
  /** The keys of the expanded rows. */
  expanded: readonly Key[];
  /** Expands a row or collapses it. */
  toggleRow: (key: Key) => void;
  /** The conditions of the column filters and row filters by id, in the order
      in which they were set. Whatever fits no column and no row filter is absent. */
  conditions: Readonly<Record<string, unknown>>;
  /** Sets the condition of a column filter or a row filter; `null` clears it.
      Back to page one. A condition that does not fit the kind of the filter – a
      range on a list filter, a column without a filter, a row filter not in
      `rowFilters` – is passed over with a warning in development. */
  setFilter: SetFilter<Z>;
  /** The condition of a row filter, as its type - `null` while it is lifted. */
  conditionOf: <B>(filter: RowFilter<Z, B>) => B | null;
  /** The selection – its own or the one handed in through `selection`. */
  selection: TableSelection<Key>;
  /** The ids the table is grouped by, the outermost first – only those a
      groupable column or a group key carries, at most three. */
  grouping: readonly string[];
  /** Groups by these columns or group keys; `[]` ungroups. Back to page one. */
  setGrouping: (grouping: readonly string[]) => void;
  /** Goes to a whole view; what it leaves out goes back to where the table
      starts, and names no column carries fall out. Not reported through `onViewChange`:
      two tables kept in step by `onViewChange: (v) => other.setView(v)` in
      both directions do not answer each other. A view with the content
      already shown changes nothing. */
  setView: (view: TableView) => void;
  /** The paths of the folded groups that still occur. */
  folded: readonly string[];
  /** Folds a group or unfolds it. A group of one row does not fold. */
  toggleFold: (path: string) => void;
  /** Folds every group that has more than one row. */
  foldAllGroups: () => void;
  /** Unfolds every group. */
  unfoldAllGroups: () => void;
  /** Tree rows: the keys of the open branches. */
  branches: readonly Key[];
  /** Tree rows: opens a branch or closes it. */
  toggleBranch: (key: Key) => void;
  /** Tree rows: opens every branch that has children. */
  unfoldAllBranches: () => void;
  /** Tree rows: closes every branch. */
  foldAllBranches: () => void;
  /** The part of the state an application can keep; whatever still stands as
      the options set it up is absent. */
  view: TableView;
  /** The filtered set in the visible columns written by a format: `csv` for
      text for a spreadsheet, a format of your own for anything else. In server
      mode the page. A grouped table writes its rows in the groups' order,
      folded groups' rows too, with no group line; a tree adds its level column.
      With `rows`, those rows instead of the filtered set. */
  exportAs<R>(format: ExportFormat<R>, rows?: readonly Z[]): R;
  /** The selected rows within the filtered set as tab-separated text under a
      header line - the text Ctrl+C writes. `""` with nothing selected. */
  selectionAsText: () => string;
  /** Whether it virtualises. */
  virtual: boolean;
  /** How many rows the filtered set has - in server mode the server's count. */
  rowCount: number;
  /** Whether it is in server mode: the rows are one page of a server's. */
  server: boolean;
  /** Server mode: the request `onRequest` last received, or is about to;
      `null` outside it. */
  request: TableRequest | null;
  /** Whether the table fills a parent of definite height, with no prop: the
      frame is exactly as tall as the parent. `false` in a flowing parent and
      with `maxHeight`. It does not depend on the Pagination. */
  framed: boolean;
  /** The old name of `conditions`.
      @deprecated since 0.58 - use conditions. */
  filter: Readonly<Record<string, unknown>>;
  /** The old name of `foldAllGroups`.
      @deprecated since 0.58 - use foldAllGroups. */
  foldAll: () => void;
  /** The old name of `unfoldAllGroups`.
      @deprecated since 0.58 - use unfoldAllGroups. */
  unfoldAll: () => void;
  /** The old way to write the filtered set as CSV text; `exportAs(csv)` is the same.
      @deprecated since 0.58 - use exportAs(csv). */
  asCsv: () => string;
}

/** What a part without a row type needs from a table – for `of`. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a part outside the table takes a table of any key kind
export type TableRef = Omit<TableSnapshot<unknown, any>, "setFilter" | "conditionOf"> & {
  readonly Table: unknown;
  /** Without a row kind: any id, any condition. */
  setFilter(column: string, condition: unknown): void;
};

/** What `useTable` returns: the table's state, and its parts typed at the
    row. Pass it as `of` to a part that stands outside the table. */
export interface Table<Z, Key extends RowKey = string, S extends boolean = false> extends TableSnapshot<Z, Key> {
  Table: (props: TableProps<Z, Key>) => ReactNode;
  Column: ColumnComponent<Z>;
  VerdictColumn: VerdictColumnComponent<Z>;
  RowDetail: (props: RowDetailProps<Z>) => ReactNode;
  RowActions: (props: RowActionsProps) => ReactNode;
  Action: (props: ActionProps<Z, Key, S>) => ReactNode;
  GroupKey: GroupKeyComponent<Z>;
  /** Brings the row with this key into view and returns `true`: in a paged table its page, in a scroll area, virtual or not, the scroll to it. `false`, with nothing changed, for a key the table does not have, a row a search, a condition or the `preFilter` hides, a row inside a folded group or branch, or a table not mounted; nothing is unfolded and no filter cleared. In server mode it reaches the rows of the page it holds. */
  scrollToRow: (key: Key) => boolean;
  /** In grid mode, brings the row into view as `scrollToRow` does, makes the cell of that row and column the Active cell and moves the focus to it. Outside grid mode, for a column the table does not show, and wherever `scrollToRow` returns `false`, it returns `false` and changes nothing. */
  focusCell: (key: Key, column: string) => boolean;
  /** The old name of `GroupKey`.
      @deprecated since 0.58 - use GroupKey. */
  GroupBy: GroupKeyComponent<Z>;
}

/** A column or group key the table can be grouped by. The columns stand in the
    JSX, which the hook does not see: a field name is suggested, any id is
    taken, and one that nothing carries falls out. */
export type GroupingId<Z> = Field<Z> | (string & {});
