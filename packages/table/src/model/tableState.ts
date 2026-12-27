/* tableState.ts: the table's state - what the tableState holds. It holds search, sort, page and
   page size, calls the model and carries the selection along.

   It guarantees that every change to search, sort or page size resets to page
   one.

   A change of the filter does not belong to it. The filter
   comes from outside, and its identity says nothing: a function written in the
   call is a new one on every render, and a reset during the render would loop endlessly. Whoever changes the filter because the user chose
   something resets the page there; otherwise the model clamps it. */

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTableSelection } from "./useTableSelection";
import type { TableSelection } from "./useTableSelection";
import { filterSort, groupStage, pageStage, tableModel } from "./tableModel";
import { whole as wholeNumber } from "./view";
import { linesOf, pageStarts, rowsOf } from "./grouping";
import type { ModelColumn, SortLevel, TableInput, TableProjection, WholeSort } from "./tableModel";
import type { SortDirection } from "./tableModel";
import type { TableView } from "./view";
import type { RowKey } from "../types";
import { useVirtual } from "@umriss-ui/core";
import type { VirtualRows } from "@umriss-ui/core";

/** The widths the columns declare, by id. */
export function declaredWidths<Z, K extends string>(columns: readonly ModelColumn<Z, K>[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const column of columns) if (column.width !== undefined) out[column.id] = column.width;
  return out;
}

/** The virtual window of a projection: of its lines when it is grouped, of its
    rows otherwise. */
export function windowed<Z>(projection: TableProjection<Z>, from: number, to: number): TableProjection<Z> {
  if (!projection.lines) return { ...projection, visible: (projection.shown ?? projection.filtered).slice(from, to) };
  const visibleLines = projection.lines.slice(from, to);
  return { ...projection, visibleLines, visible: rowsOf(visibleLines) };
}

/** One sort level. The tableState's older name for it; the sort itself is a
    list. */
export type Sort<K extends string> = SortLevel<K>;

export interface TableStateOptions<Z, K extends string> {
  /** A stable key per row – the basis of the selection. */
  rowKey: (row: Z) => RowKey;
  pageSize?: number;
  /** One level or several; a single one is the list holding only it. */
  defaultSort?: Sort<K> | readonly Sort<K>[] | null;
  /**
   * An additional filter beside the free-text search. A change leaves the page
   * standing; the model clamps it.
   */
  preFilter?: (row: Z) => boolean;
  /**
   * The starting state, as the application kept it. Heeded on the first
   * render; a view handed in later goes through `restart`.
   */
  initialView?: TableView<K>;
  /**
   * Switches virtualisation on: only what stands in the scroll area is
   * rendered.
   *
   * Paging is off with it. Both at once would be a control that contradicts
   * itself - a page number promising something the scroll undoes again a
   * moment later. `pageSize` and `setPage` therefore stay without effect as
   * long as this is set. The window counts in row pitches, which the table
   * measures from its head (ADR-0042) - no height is given.
   */
  virtual?: boolean | { overscan?: number };
  /** Groups the filtered set; a page and the virtual window then count lines.
      Its identity should stay while nothing in it changes. */
  grouping?: TableInput<Z, K>["grouping"];
  /** Server mode: the rows are a server's page, `rowCount` its total. */
  server?: TableInput<Z, K>["server"];
  /** Tree rows: the rows are the roots. A tree has no pages. */
  tree?: TableInput<Z, K>["tree"];
}

export interface TableState<Z, K extends string> extends TableProjection<Z, K> {
  search: string;
  setSearch: (value: string) => void;
  /** The active levels in their order; empty means unsorted. */
  sort: readonly Sort<K>[];
  /**
   * Toggles the sort of this column.
   *
   * The first toggle takes the column's `firstSort` (ascending unless it says
   * otherwise), the next the other direction. Without `additive` it replaces
   * the whole list and goes on turning. With `additive` it appends a level,
   * turns it the second time and takes it out again the third; the remaining
   * levels stay untouched by that.
   */
  toggleSort: (column: K, additive?: boolean) => void;
  setPage: (page: number) => void;
  /** The rows a page holds now: the fitted size when the frame cut one,
      otherwise the chosen size. */
  pageSize: number;
  /** Sets the size the user or the application chose, and ends any fitted one.
      The page follows the anchor row (focus, else the current row, else the top
      row) and does not go back to page one. `"fit"` takes the choice back, so
      the option or the frame decides. */
  setPageSize: (size: number | "fit") => void;
  /** The size someone chose, which the view carries; `null` while none is
      chosen. Never the fitted one. */
  chosenPageSize: number | null;
  /** The option's size, the one a table starts with. */
  defaultPageSize: number;
  /** Who the anchor is, asked when the page size changes: the key of the row
      with focus and the current row's key. The frame sets it. */
  setAnchor: (read: () => { focus: string | null; current: RowKey | null | undefined }) => void;
  /** The size the frame holds, apart from the chosen one: `null` for none. It
      keeps the page and the view as they are. */
  setFittedPageSize: (size: number | null) => void;
  /** Whether `setFittedPageSize` was called since the last ask: the page may
      have moved with the fit, which the view does not report. */
  takeFitMoved: () => boolean;
  /** Ids of the columns switched away. */
  hidden: readonly K[];
  /** Switches a column away or back. Columns that are not hideable stay, even
      when they are named here. The page stays put: the set of rows does not
      change. */
  toggleColumn: (column: K) => void;
  /** Dragged column widths in pixels; what is absent the browser decides. */
  widths: Readonly<Record<string, number>>;
  /** Sets a width; `undefined` gives the column back to its content. */
  setWidth: (column: K, width: number | undefined) => void;
  /** The wanted column order; empty means natural order. */
  order: readonly K[];
  setOrder: (order: readonly K[]) => void;
  /** Keys of the expanded rows. */
  expanded: readonly RowKey[];
  /** Expands a row or collapses it; several may be open. */
  toggleRow: (key: RowKey) => void;
  /** The part of the state an application can keep. The library puts it
      nowhere: whether and where belongs to the application. */
  view: TableView<K>;
  selection: TableSelection<RowKey>;
  /**
   * The visible window when it virtualises - otherwise undefined.
   *
   * It goes to `<Table virtual={…}>`; `visible`
   * then carries the window instead of the page, so that a caller need not
   * touch its loop.
   */
  virtual?: VirtualRows;
  /** The row pitch the table measured from its head, for the virtual window
      (ADR-0042). Internal: the frame reports it after every layout. */
  setPitch: (pitch: number) => void;
  /** Server mode, as it was handed in. */
  server?: TableInput<Z, K>["server"];
  /** Takes a view handed in later as if it were the start: what it leaves out
      goes back to its default. */
  restart: (view: TableView<K>) => void;
}

/* Where a key stands among the row keys. The focus is read from the DOM, as text, so a number key is also found by its text. */
const indexOfKey = (keys: readonly (RowKey | null)[], key: RowKey | null | undefined): number =>
  key == null ? -1 : keys.findIndex((k) => k === key || String(k) === key);

export function useTableState<Z, K extends string = string>(
  rows: readonly Z[],
  columns: readonly ModelColumn<Z, K>[],
  options: TableStateOptions<Z, K>,
): TableState<Z, K> {
  const { rowKey, preFilter, defaultSort = null, initialView, virtual, grouping, server, tree } = options;

  /* What a view sets, and what it leaves out falls back to: the start as well
     as a view handed in later (`restart`). */
  const sortOf = (view: TableView<K> | undefined): readonly Sort<K>[] => {
    /* The view handed in beats the application's default: whoever opens a kept
       view wants to see its sort, not the house's. */
    if (view?.sort) return [...view.sort];
    if (!defaultSort) return [];
    return Array.isArray(defaultSort) ? [...defaultSort] : [defaultSort as Sort<K>];
  };
  /* The widths come from the view, otherwise from the columns. */
  const widthsOf = (view: TableView<K> | undefined): Readonly<Record<string, number>> => {
    if (view?.widths) return { ...view.widths };
    return declaredWidths(columns);
  };
  const [search, setSearchRaw] = useState(initialView?.search ?? "");
  const [sort, setSort] = useState<readonly Sort<K>[]>(() => sortOf(initialView));
  const [page, setPageRaw] = useState(initialView?.page ?? 1);
  const [chosen, setPageSizeRaw] = useState<number | null>(initialView?.pageSize ?? null);
  const defaultPageSize = options.pageSize ?? 10;
  const pageSize = chosen ?? defaultPageSize;
  const [fitted, setFittedRaw] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<readonly RowKey[]>([]);
  const [hidden, setHidden] = useState<readonly K[]>(initialView?.hidden ?? []);
  const [order, setOrder] = useState<readonly K[]>(initialView?.order ?? []);
  const [widths, setWidths] = useState<Readonly<Record<string, number>>>(() => widthsOf(initialView));
  /** Takes a view as if it were the start: what it leaves out goes back to its default. */
  /* `useTable` hands in views it has read (`readView`). */
  const restart = (view: TableView<K>) => {
    setSearchRaw(view.search ?? "");
    setSort(sortOf(view));
    setPageRaw(view.page ?? 1);
    setPageSizeRaw(view.pageSize ?? null);
    setFittedRaw(null);
    setHidden(view.hidden ?? []);
    setOrder(view.order ?? []);
    setWidths(widthsOf(view));
  };

  /* Virtualising means: no pages. The model is handed the size zero, which it
     reads as "everything on one page" - the same rule it already had for a
     table without paging. */
  const modelPageSize = virtual || tree ? 0 : fitted ?? pageSize;

  /* The projection in the model's stages, each held while what it reads is
     unchanged: a page, a fold, a hidden or moved column does not filter and
     sort again. Server mode and tree rows are not staged; the model computes
     them whole. */
  const staged = !server && !tree;
  const [whole] = useState<WholeSort<Z>>(() => ({}));
  const sortedSet = useMemo(
    () => (staged ? filterSort(rows, columns, { search, preFilter, sort }, whole) : null),
    [staged, rows, columns, search, preFilter, sort, whole],
  );
  const groupLevels = grouping?.levels.length ? grouping : undefined;
  const groups = useMemo(
    () => (sortedSet && groupLevels ? groupStage(sortedSet.filtered, sortedSet.levels, groupLevels) : undefined),
    // The fold is not an input of the grouping: it only chooses lines.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the grouping's other fields are read through `groupLevels`, whose parts stand in the list
    [sortedSet, groupLevels?.levels, groupLevels?.aggregates, groupLevels?.compareText],
  );
  const lines = useMemo(
    () => (groups && groupLevels ? linesOf(groups, groupLevels.folded) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the lines follow the groups and the fold only; the rest of `groupLevels` is read with that render
    [groups, groupLevels?.folded],
  );
  const projection = useMemo(
    () =>
      sortedSet
        ? pageStage(columns, { page, pageSize: modelPageSize, hidden, order }, sortedSet.filtered, groups && lines ? { groups, lines } : undefined)
        : tableModel(rows, columns, { search, preFilter, sort, page, pageSize: modelPageSize, hidden, order, grouping, server, tree }),
    [sortedSet, groups, lines, columns, page, modelPageSize, hidden, order, rows, search, preFilter, sort, grouping, server, tree],
  );

  /* A page the rows no longer reach is written back as the clamped one, so
     that rows returning do not carry the reader away from the page they saw.
     Only where some row stands: an empty set (rows still on their way) holds
     a page of a view handed in, and so does a table whose columns have not
     registered: grouped, it has more pages than its rows alone. */
  const clamped = staged && !virtual && columns.length > 0 && projection.filtered.length > 0 ? projection.page : page;
  if (clamped !== page) setPageRaw(clamped);

  /* The hook always runs - the number of hooks must not hang on whether it
     virtualises. Without virtualisation it calculates over zero rows and the
     result is not handed out. */
  /* The pitch of a regular row until the table has measured its own. */
  const [pitch, setPitch] = useState(36);
  const rowWindow = useVirtual(virtual ? (projection.lines ?? projection.shown ?? projection.filtered).length : 0, {
    rowHeight: virtual ? pitch : 0,
    overscan: typeof virtual === "object" ? virtual.overscan : undefined,
  });

  /* `visible` is always "what is to be rendered now": with paging the page,
     with virtualisation the window. That way the loop in the caller stays the
     same. */
  const inWindow = useMemo(
    () => (virtual ? windowed(projection, rowWindow.from, rowWindow.to) : projection),
    [virtual, projection, rowWindow.from, rowWindow.to],
  );
  const windowLines = inWindow.visibleLines;
  const visible = inWindow.visible;

  // The keys of the filtered set – that is why "select all" reaches across
  // all pages and not only across the visible one.
  const keyList = useMemo(() => projection.filtered.map(rowKey), [projection.filtered, rowKey]);
  const selection = useTableSelection(keyList);

  /* A search or a column condition (both come through here) starts a virtual
     table at its top; any other shrinking keeps the position the browser clamps to. */
  const [tops, setTops] = useState(0);
  const scrollArea = rowWindow.scrollRef;
  useLayoutEffect(() => {
    const area = scrollArea.current;
    if (tops > 0) area?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per request, not per render of the window
  }, [tops]);
  const setPage = useCallback((next: number) => {
    setPageRaw(next);
    if (next === 1) setTops((n) => n + 1);
  }, []);

  const setSearch = useCallback((value: string) => {
    setSearchRaw(value);
    setPage(1);
  }, [setPage]);

  /* The page that keeps the anchor row on a page of `size` lines: the row
     with focus, else the current row if this page shows it, else the top row.
     Read at the moment of the change, from the projection last rendered. */
  const latest = useRef({ projection, columns, chosen: pageSize, size: fitted ?? pageSize });
  useLayoutEffect(() => {
    latest.current = { projection, columns, chosen: pageSize, size: fitted ?? pageSize };
  });
  const anchorKey = useRef<() => { focus: string | null; current: RowKey | null | undefined }>(() => ({ focus: null, current: null }));
  const pageKeeping = useCallback((size: number) => {
    const shown = latest.current.projection;
    if (server) {
      /* Only the page's rows are known: the anchor stands at its offset on
         the page, the page's first row at the page's own offset. */
      const { focus, current } = anchorKey.current();
      /* A grouped page's offset counts its lines, headers among them. */
      const keys: (RowKey | null)[] = shown.visibleLines ? shown.visibleLines.map((l) => (l.kind === "row" ? rowKey(l.row) : null)) : shown.visible.map(rowKey);
      const offset = [focus, current].map((key) => indexOfKey(keys, key)).find((index) => index >= 0) ?? 0;
      return Math.floor(((shown.page - 1) * latest.current.size + offset) / size) + 1;
    }
    const all: readonly Z[] = shown.lines ? rowsOf(shown.lines) : shown.filtered;
    const keys = all.map(rowKey);
    const onPage = new Set(shown.visible.map(rowKey));
    const { focus, current } = anchorKey.current();
    const at = [focus, current && onPage.has(current) ? current : null, shown.visible[0] ? rowKey(shown.visible[0]) : null]
      .map((key) => indexOfKey(keys, key))
      .find((index) => index >= 0);
    if (at === undefined) return 1;
    if (!shown.lines) return Math.floor(at / size) + 1;
    /* Grouped pages are cut by lines, headers counted: ask the cut itself. */
    const row = all[at];
    const line = shown.lines.findIndex((l) => l.kind === "row" && l.row === row);
    return line < 0 ? 1 : pageStarts(shown.lines, size).filter((start) => start <= line).length;
  }, [rowKey, server]);

  const setPageSize = useCallback((given: number | "fit") => {
    const size = given === "fit" ? given : wholeNumber(given, 0);
    if (size === undefined) return;
    setPageRaw(pageKeeping(size === "fit" ? defaultPageSize : size));
    setPageSizeRaw(size === "fit" ? null : size);
    setFittedRaw(null);
  }, [pageKeeping, defaultPageSize]);

  const fitMoved = useRef(false);
  const setFittedPageSize = useCallback((size: number | null) => {
    fitMoved.current = true;
    setPageRaw(pageKeeping(size ?? latest.current.chosen));
    setFittedRaw(size);
  }, [pageKeeping]);

  const toggleSort = useCallback((column: K, additive = false) => {
    const first: SortDirection = latest.current.columns.find((c) => c.id === column)?.firstSort ?? "asc";
    const turned: SortDirection = first === "asc" ? "desc" : "asc";
    setSort((current) => {
      const existing = current.find((level) => level.column === column);

      /* Without the modifier key: one level, and it turns between up and down.
         Deliberately no off state. */
      if (!additive) {
        const direction = current.length === 1 && existing?.direction === first ? turned : first;
        return [{ column, direction }];
      }

      /* With the modifier key: append, turn, take out. The cycle has three
         positions here, otherwise a second level could not be got rid of
         without losing the first. */
      if (!existing) return [...current, { column, direction: first }];
      if (existing.direction === first) {
        return current.map((level) => (level.column === column ? { column, direction: turned } : level));
      }
      return current.filter((level) => level.column !== column);
    });
    setPageRaw(1);
  }, []);

  /* Expanded rows survive a change of filter.

     The alternative would be to discard keys that fall out of the filtered
     set. The more frequent case speaks against it: whoever filters, looks
     something up and widens the filter again would otherwise find his row
     collapsed and wonder why. A key that occurs nowhere any more costs
     nothing. */
  const toggleRow = useCallback((key: RowKey) => {
    setExpanded((current) =>
      current.includes(key)
        ? current.filter((s) => s !== key)
        : [...current, key],
    );
  }, []);

  /* Hiding deliberately does NOT reset the page: unlike search, sort and page
     size it does not change the set of rows, so there is no page that could
     become invalid. */
  const toggleColumn = useCallback((column: K) => {
    setHidden((current) =>
      current.includes(column) ? current.filter((id) => id !== column) : [...current, column],
    );
  }, []);

  /* `undefined` does not mean "width zero" but "no specification" - which is
     why the entry is removed instead of being set to a value. */
  const setWidth = useCallback((column: K, width: number | undefined) => {
    setWidths((current) => {
      if (width === undefined) {
        if (!(column in current)) return current;
        const rest = { ...current };
        delete rest[column];
        return rest;
      }
      return { ...current, [column]: width };
    });
  }, []);

  /* What is reported is a choice - otherwise every kept view would carry a
     page size although the user did nothing. */

  /* The widths declared in the columns are the default. Without this
     comparison every view would carry widths before the user had dragged at
     all – the same error as with the page size. */
  const defaultWidths = useMemo(() => declaredWidths(columns), [columns]);

  const changedWidths = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [id, px] of Object.entries(widths)) {
      if (defaultWidths[id] !== px) out[id] = px;
    }
    return out;
  }, [widths, defaultWidths]);

  /* The application's setting is the default for the sort as well. A view
     without a sort key restores it anyway, so only a deviation carries it (an
     empty sort included: it is the user's choice against the default) - and an
     untouched table yields an empty view. The comparison is against
     `defaultSort`, not against the sort of the view handed in: otherwise a kept
     view would lose exactly the sort it was kept for. */
  const defaultSortLevels = useMemo<readonly Sort<K>[]>(
    () => (!defaultSort ? [] : Array.isArray(defaultSort) ? defaultSort : [defaultSort]),
    [defaultSort],
  );
  const isDefaultSort =
    sort.length === defaultSortLevels.length &&
    sort.every(
      (level, i) =>
        level.column === defaultSortLevels[i]?.column &&
        level.direction === defaultSortLevels[i]?.direction,
    );

  const view = useMemo<TableView<K>>(
    () => ({
      ...(search ? { search } : {}),
      ...(!isDefaultSort ? { sort } : {}),
      /* Without paging there is no page a view could carry - a page three in
         the view of a virtualised table would be a promise nobody redeems on
         opening. */
      ...(!virtual && projection.page > 1 ? { page: projection.page } : {}),
      ...(!virtual && chosen !== null ? { pageSize: chosen } : {}),
      ...(hidden.length ? { hidden } : {}),
      ...(order.length ? { order } : {}),
      ...(Object.keys(changedWidths).length ? { widths: changedWidths } : {}),
    }),
    [
      virtual,
      search,
      sort,
      isDefaultSort,
      projection.page,
      chosen,
      hidden,
      order,
      changedWidths,
    ],
  );

  return {
    ...projection,
    visible,
    visibleLines: windowLines,
    virtual: virtual ? rowWindow : undefined,
    setPitch,
    server,
    restart,
    view,
    search,
    setSearch,
    sort,
    toggleSort,
    setPage,
    pageSize: fitted ?? pageSize,
    setPageSize,
    chosenPageSize: chosen,
    setAnchor: (read) => {
      anchorKey.current = read;
    },
    defaultPageSize,
    setFittedPageSize,
    takeFitMoved: () => {
      const moved = fitMoved.current;
      fitMoved.current = false;
      return moved;
    },
    expanded,
    toggleRow,
    hidden,
    toggleColumn,
    order,
    setOrder,
    widths,
    setWidth,
    selection,
  };
}
