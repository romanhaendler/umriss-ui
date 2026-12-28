/* The view: the part of the table's state an application hands in on the first
   render (`initialView`), goes to later (`t.setView`) and can read back
   (`t.view`).

   The table puts it nowhere - not in the address, not in any storage. Whether
   and where a view is kept is the application's decision, so the view is an
   object and not a string. */

import type { SortLevel } from "./tableModel";
import type { Pin } from "./pinning";
import type { RowKey } from "../types";

/** Search, conditions, sort levels, page, page size, hidden columns, order,
    dragged widths, the grouping, the pinned columns, the folded groups and the
    open branches. Whatever is at its
    default is absent. The pre-filter never belongs to it: it is a function of
    the application. */
export interface TableView<K extends string = string> {
  search?: string;
  /** The conditions of the column filters and of the row filters, by column id
      or filter id: a `ListCondition`, a `RangeCondition` or a `TextCondition` for
      a column, whatever a filter of one's own defines. A condition for an id
      that does not exist, or whose filter is of another kind, falls out. */
  conditions?: Readonly<Record<string, unknown>>;
  sort?: readonly SortLevel<K>[];
  page?: number;
  pageSize?: number;
  hidden?: readonly K[];
  order?: readonly K[];
  /** Column widths in pixels: the dragged one and those the drag held, or the fitted ones. */
  widths?: Readonly<Record<string, number>>;
  /** The columns and group keys the table is grouped by, the outermost first. */
  grouping?: readonly K[];
  /** The paths of the folded groups. A path that no longer occurs falls out. */
  folded?: readonly string[];
  /** Tree rows: the keys of the open branches. A key that no longer occurs falls out. */
  branches?: readonly RowKey[];
  /** The pinned columns, whole, once the user's choice deviates from what the
      columns declare - `{}` when every declared pin was undone. A column that
      does not exist falls out. */
  pinned?: Readonly<Record<string, Pin>>;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string";
/* The entries of a list, each once. */
const listed = <T>(v: unknown, is: (entry: unknown) => entry is T): T[] | undefined => (Array.isArray(v) ? [...new Set(v.filter(is))] : undefined);
const fields = <T>(v: unknown, is: (entry: unknown) => entry is T): Record<string, T> | undefined =>
  isRecord(v) ? (Object.fromEntries(Object.entries(v).filter(([, entry]) => is(entry))) as Record<string, T>) : undefined;

/** A page or a size as a whole number from `least` up; anything else is none. */
export const whole = (v: unknown, least: number): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && Math.floor(v) >= least ? Math.floor(v) : undefined;

const isSortLevel = (v: unknown): v is SortLevel => isRecord(v) && isText(v.column) && (v.direction === "asc" || v.direction === "desc");

/** A view as handed in, in the shape the table reads: it comes from an address or a storage, where the
    types are no help. A part of the wrong shape is left out, and so takes its default. */
export function readView<K extends string = string>(view: TableView<K> | undefined | null): TableView<K> | undefined {
  if (view === undefined) return undefined;
  const v: Record<string, unknown> = isRecord(view) ? view : {};
  const sort = listed(v.sort, isSortLevel);
  return Object.fromEntries(
    Object.entries({
      search: v.search === undefined || v.search === null ? undefined : String(v.search),
      conditions: isRecord(v.conditions) ? v.conditions : undefined,
      sort: sort?.filter((level, i) => sort.findIndex((l) => l.column === level.column) === i),
      page: whole(v.page, 1),
      pageSize: whole(v.pageSize, 0),
      hidden: listed(v.hidden, isText),
      order: listed(v.order, isText),
      widths: fields(v.widths, (w): w is number => typeof w === "number" && Number.isFinite(w) && w > 0),
      grouping: listed(v.grouping, isText),
      folded: listed(v.folded, isText),
      branches: listed(v.branches, (k): k is RowKey => isText(k) || typeof k === "number"),
      pinned: fields(v.pinned, (p): p is Pin => p === "start" || p === "end"),
    }).filter(([, value]) => value !== undefined),
  ) as TableView<K>;
}

/** The request server mode reports to `onRequest`: the parts of the view that
    decide the rows - search, conditions, sort, page, page size, the grouping
    and the folded groups - and nothing else, each at its default as well. A server has no default of the
    table's to fall back on, and a request it has to complete is one it
    completes wrongly. A width, an order or a pin is no part of it. */
export type TableRequest<K extends string = string> = Required<Pick<TableView<K>, "search" | "conditions" | "sort" | "page" | "pageSize" | "grouping" | "folded">>;

/** What server mode compares to report a request once. Conditions are
    compared as JSON, which is what a server receives of them. */
export const requestKey = (request: TableRequest): string =>
  JSON.stringify([request.search, request.conditions, request.sort, request.page, request.pageSize, request.grouping ?? [], sorted(request.folded) ?? []]);

/** What a view is compared by (ADR-0047): its content, not its identity - a
    view written in the call is a new object on every render.
    Object keys are sorted, so the order they were written in does not count;
    the hidden columns, the folded groups and the open branches are sets and
    are sorted too; the other lists keep their order, since a sort's, an
    order's or a grouping's is its content. */
export const viewKey = (view: TableView): string =>
  JSON.stringify(
    { ...view, hidden: sorted(view.hidden), folded: sorted(view.folded), branches: sorted(view.branches) },
    (_, value: unknown) =>
      value && typeof value === "object" && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
        : value,
  );

const sorted = (set: readonly (string | number)[] | undefined) => (set === undefined ? undefined : [...set].sort());

/** The view without names that no registered column carries. As long as none
    has registered it stays as it is - otherwise the first render would erase
    every view. */
export function onlyKnown(view: TableView, known: ReadonlySet<string>): TableView {
  if (known.size === 0) return view;
  const sort = view.sort?.filter((s) => known.has(s.column));
  const hidden = view.hidden?.filter((id) => known.has(id));
  const order = view.order?.filter((id) => known.has(id));
  const widths = view.widths
    ? Object.fromEntries(Object.entries(view.widths).filter(([id]) => known.has(id)))
    : undefined;
  const unchanged =
    sort?.length === view.sort?.length &&
    hidden?.length === view.hidden?.length &&
    order?.length === view.order?.length &&
    Object.keys(widths ?? {}).length === Object.keys(view.widths ?? {}).length;
  if (unchanged) return view;
  return {
    ...(view.search ? { search: view.search } : {}),
    ...(view.page ? { page: view.page } : {}),
    ...(view.pageSize ? { pageSize: view.pageSize } : {}),
    /* An empty sort says "no sort", which a `defaultSort` would otherwise take back; one that lost all its
       columns says nothing. */
    ...(sort && (sort.length || !view.sort!.length) ? { sort } : {}),
    ...(hidden?.length ? { hidden } : {}),
    ...(order?.length ? { order } : {}),
    ...(widths && Object.keys(widths).length ? { widths } : {}),
  };
}
