/* useTable - where the row type is bound (ADR-0017).

   The hook derives the row type from the rows and hands out the parts that need
   it. Its state is that of the tableState (page one after search, sort and page
   size; the three-step additional sort; the view without default values). The
   columns come from the registration, not from a field the caller writes.

   The application's `initialView` is read once and taken over on the first
   render, before a column has registered, and checked against the columns only
   on reading: names no registered column carries fall out of `view` and
   `sort`. Because the body calculates with the columns of its own pass, even the
   first rendered rows show the sort of the view.

   The order: pre-filter -> search and conditions -> sort ->
   page. The pre-filter determines which rows the table has; the conditions of
   the column filters the hook holds itself, in the order in which they were
   set. */

import { awaitsFit } from "./fit";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { allBranches, duplicateKey, useFormats, useWording, zoneFields } from "@umriss-ui/core";
import type { Formats } from "@umriss-ui/core";
import type { NodeReader } from "@umriss-ui/core";
import { fitAllColumns } from "./flexWidths";
import { declaredWidths, useTableState } from "./model/tableState";
import { MOST_LEVELS, answeredLines, livePaths, rowsOf } from "./model/grouping";
import type { RowGroup } from "./model/grouping";
import { pinsForView, withPin } from "./model/pinning";
import type { Pin, Pins } from "./model/pinning";
import { requestKey, onlyKnown, readView, viewKey } from "./model/view";
import type { TableRequest, TableView } from "./model/view";
import type { ModelColumn } from "./model/tableModel";
import { Registry, fnEqual } from "./registry";
import { buildParts } from "./parts";
import { buildVerdictColumn } from "./VerdictColumn";
import { csv, selectionText, sheetOf } from "./export";
import { DEV, asRows, probeStale, warnDeprecated, warnOnce } from "./dev";
import { focusCell, scrollToRow } from "./reach";
import { satisfies, filterOf, checkCondition, reviveCondition } from "./columnFilter";
import type { RowFilter } from "./rowFilter";
import type { ExportFormat, RowKey, SetFilter, Table, TableOptions, TableSnapshot } from "./types";

/** The conditions per column or row filter, in the order in which they were
    set. The third element marks one that came in with a view (`initialView`,
    `setView`): only those are revived; `setFilter`'s stay as given. */
type ConditionList = readonly (readonly [string, unknown, true?])[];

const outsideConditions = (conditions: TableView["conditions"]): ConditionList =>
  Object.entries(conditions ?? {}).map(([id, condition]) => [id, condition, true] as const);

/** The row filters a table was given, by id. */
type RowFilters = ReadonlyMap<string, RowFilter<unknown, unknown>>;

const NO_ROW_FILTERS: readonly RowFilter<unknown, unknown>[] = [];

const warnForeign = (column: string) =>
  warnOnce(
    `condition-foreign:${column}`,
    `The condition for "${column}" is not of the kind of its filter and is passed over.`,
  );

/** Does the condition apply at the registered column? Not when the column does
    not exist, has no filter, or the condition is not of its kind or requires
    nothing. */
/** The pause without a keystroke after which a typed search is reported in server mode. */
const PAUSE_MS = 300;

function appliesTo(registry: Registry, column: string, condition: unknown): boolean {
  const entry = registry.columnById(column);
  const filter = entry ? filterOf(entry.spec.filter) : undefined;
  if (!filter) return false;
  const check = checkCondition(filter, condition);
  if (check === "foreign") warnForeign(column);
  return check === "effective";
}

/** A condition from outside - `initialView` or `setView`, perhaps through JSON
    - read at the column it first meets. It arrives before the columns register,
    so it is read here and not on the way in. */
function readIn(registry: Registry, rows: readonly unknown[], column: string, condition: unknown): unknown {
  const entry = registry.columnById(column);
  const filter = entry ? filterOf(entry.spec.filter) : undefined;
  return entry && filter ? reviveCondition(filter, condition, registry.kindOf(entry, rows)) : condition;
}

/** The conditions, united into one function. The columns are looked up on the
    call, not on building: that way the function stays stable when columns
    register, and a filter of one's own is asked with its latest spec each
    time. A row filter is asked the whole row. */
function combineConditions(
  conditions: ConditionList,
  registry: Registry,
  rowFilters: RowFilters,
  formats: Formats,
  rows: readonly unknown[],
): ((row: unknown) => boolean) | undefined {
  if (conditions.length === 0) return undefined;
  let resolvedFor = -1;
  let resolved: ((row: unknown) => boolean)[] = [];
  return (row) => {
    if (resolvedFor !== registry.structureVersion()) {
      resolvedFor = registry.structureVersion();
      resolved = [];
      for (const [id, given, outside] of conditions) {
        const rowFilter = rowFilters.get(id);
        if (rowFilter) {
          resolved.push((r) => rowFilter.matches(r, given));
          continue;
        }
        const entry = registry.columnById(id);
        const condition = outside ? readIn(registry, rows, id, given) : given;
        if (entry && appliesTo(registry, id, condition)) {
          resolved.push((r) => {
            const filter = filterOf(entry.spec.filter);
            return !filter || satisfies(filter, entry.read(r), condition, formats);
          });
        }
      }
    }
    return resolved.every((matches) => matches(row));
  };
}

/** An accessor written in the call, held while the next one is equal to it
    (fnEqual): its identity keys the memos below. */
function useAccessor<F>(fn: F, rows: readonly unknown[]): F {
  // Boxed: useState would call a function as its initialiser.
  const [held, setHeld] = useState({ fn });
  if (fnEqual(held.fn, fn)) {
    probeStale("The rowKey", held.fn, fn, rows);
    return held.fn;
  }
  setHeld({ fn });
  return fn;
}

/** The rows the pre-filter admits - with the same identity as long as they are
    the same ones out of the same rows. A pre-filter written in the call is a new
    function on every render; without this reconciliation the model, the sort and
    everything that remembers something by the rows would recalculate on every
    render - including on every scroll of a virtualised table. The admitted
    rows are compared, not the rows they came from: rows written in the call
    are new on every render too, and a comparison by their identity would set
    the state on every render without end. */
function useAdmitted(
  rows: readonly unknown[],
  preFilter: ((row: unknown) => boolean) | undefined,
): readonly unknown[] {
  const fresh = useMemo(() => (preFilter ? rows.filter((row) => preFilter(row)) : rows), [rows, preFilter]);
  const [memo, setMemo] = useState(fresh);
  if (!preFilter) return rows;
  const same = memo === fresh || (memo.length === fresh.length && memo.every((row, i) => row === fresh[i]));
  if (!same) setMemo(fresh);
  return same ? memo : fresh;
}

const listOf = (grouping: string | readonly string[] | undefined): string[] =>
  grouping === undefined ? [] : typeof grouping === "string" ? [grouping] : [...grouping];

const sameList = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id, i) => id === b[i]);

/** The paths of every group - each one folds, one of a single row as well. */
function foldablePaths(groups: readonly RowGroup<unknown>[] | undefined): string[] {
  const out: string[] = [];
  const walk = (groups: readonly RowGroup<unknown>[]) => {
    for (const group of groups) {
      out.push(group.path);
      walk(group.groups);
    }
  };
  walk(groups ?? []);
  return out;
}

/** The keys of the branches on the first `levels` levels - `1` the roots. */
function branchesTo(rows: readonly unknown[], reader: NodeReader<unknown, RowKey>, levels: number): RowKey[] {
  const out: RowKey[] = [];
  const walk = (list: readonly unknown[], level: number) => {
    if (level >= levels) return;
    for (const row of list) {
      const children = reader.children(row);
      if (children?.length || reader.unloaded?.(row)) {
        out.push(reader.key(row));
        walk(children ?? [], level + 1);
      }
    }
  };
  walk(rows, 0);
  return out;
}

const sameSet = <T,>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean =>
  a.size === b.size && [...a].every((id) => b.has(id));

/** The widths that hold: those of the columns, and over them the dragged ones. */
function effectiveWidths(
  columns: readonly ModelColumn<unknown>[],
  dragged: Readonly<Record<string, number>>,
): Readonly<Record<string, number>> {
  return { ...declaredWidths(columns), ...dragged };
}

/** A table over your rows: the hook holds its state - sort, filters, search,
    grouping, page, selection, column widths -, and the parts it returns are
    typed at your row, so that a field name in `Column` is checked by the
    compiler.
    @param rows All rows in automatic mode; in server mode the page a server
    delivered for the current view.
    @param options How a row is keyed, the view to start from and the handler
    that hears every change of it, and in server mode the server's count and
    the handler that hears every request.
    @returns The table's state and its parts: `Table`, `Column`,
    `VerdictColumn`, `RowDetail`, `RowActions`, `Action` and `GroupKey`. Pass it
    as `of` to a part that stands outside the table. */
export function useTable<Z, Key extends RowKey = string>(rows: readonly Z[], options: Extract<TableOptions<Z, Key>, { server: true }>): Table<Z, Key, true>;
export function useTable<Z, Key extends RowKey = string>(rows: readonly Z[], options: TableOptions<Z, Key>): Table<Z, Key, false>;
export function useTable<Z>(given: readonly Z[], options: TableOptions<Z, RowKey>): Table<Z, RowKey, boolean> {
  /* A rowKey that is not a function would crash in the first row read: the table shows no rows instead. */
  const keyed = typeof options.rowKey === "function";
  const rowKeyType = typeof options.rowKey;
  useEffect(() => {
    if (!keyed) warnOnce(`rowkey:${rowKeyType}`, "rowKey must be a function (row) => string, e.g. `rowKey: (row) => row.id`; the table shows no rows.");
  }, [keyed, rowKeyType]);
  const rows = keyed ? asRows(given, "the rows of useTable") : asRows([], "");
  const [registry] = useState(() => new Registry());
  registry.setRows(rows);
  const [parts] = useState(() => {
    const bound = buildParts(registry);
    return { ...bound, VerdictColumn: buildVerdictColumn(bound.Column) };
  });

  /* The hook re-renders when a column comes or goes - not when only a children
     function is new (registry.ts). */
  useSyncExternalStore(registry.subscribe, registry.structureVersion, registry.structureVersion);
  const formats = useFormats();
  const wording = useWording();
  const rowsUnknown = rows as readonly unknown[];
  const modelColumns = registry.modelColumns(rowsUnknown, formats, wording);

  const [start] = useState<TableView | undefined>(() => readView(options.initialView));

  /* Server mode: the rows are one page of a server's.
     What the table would otherwise do over all rows - the pre-filter, the
     grouping, virtualisation - it would do over one page and call that the
     whole, so it is passed over, and said so once in development. */
  const server = options.server === true;
  const rowCount = options.server ? options.rowCount : 0;
  /* A total of 0 stands for "not answered yet" until a total was seen,
     `loading` ended or `answers` is the current request (both without an
     `error`). With neither option nothing tells a request that is still out:
     there a second one counts as asked of a view whose total is known. */
  const [answered, setAnswered] = useState(false);
  if ((rowCount > 0 || registry.loaded) && !answered) setAnswered(true);
  registry.setServer(server);
  if (server) {
    if (options.preFilter) {
      warnOnce("server-prefilter", "`preFilter` is passed over in server mode: the server decides which rows the table has.");
    }
    if (options.virtual) {
      warnOnce("server-virtual", "`virtual` is passed over in server mode: the table pages instead.");
    }
  }

  /* The conditions of the view hold already in the first render: the table
     never appears unfiltered only to jump afterwards. */
  const [conditions, setConditions] = useState<ConditionList>(() => outsideConditions(start?.conditions));

  /* The row filters by id. They are defined outside the component; a list
     written in the call is new on every render, so the map follows the ids -
     and a filter is known by its id, not by the object (one made anew in a
     render is the same filter). */
  const rowFilterList = (options.rowFilters ?? NO_ROW_FILTERS) as readonly RowFilter<unknown, unknown>[];
  const rowFilterIds = rowFilterList.map((f) => f.id).join("\u0000");
  const rowFilters: RowFilters = useMemo(
    () => new Map(rowFilterList.map((f) => [f.id, f])),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the filters by their ids; they are defined outside the component
    [rowFilterIds],
  );
  for (const f of rowFilterList) {
    if (registry.columnById(f.id)) {
      warnOnce(`row-filter-column:${f.id}`, `The row filter "${f.id}" has the id of a column; a condition under that id is the row filter's, and the column's filter cannot hold one of its own.`);
    }
  }
  const filter = useMemo(() => combineConditions(conditions, registry, rowFilters, formats, rowsUnknown), [conditions, registry, rowFilters, formats, rowsUnknown]);

  /* The pre-filter determines which rows the table has - it is not a condition
     it reacts to. It runs before search and conditions, and everything further
     calculates with what it admits. */
  const preFilter = (options.preFilter) as ((row: unknown) => boolean) | undefined;
  const admitted = useAdmitted(rowsUnknown, server ? undefined : preFilter);

  /* The grouping is held here, not in the tableState: which ids it may carry
     only the registry knows. An id nothing groupable carries falls out on
     reading - as long as nothing has registered, the grouping stays as it is. */
  const [groupingState, setGroupingState] = useState<readonly string[]>(() =>
    start?.grouping ? [...start.grouping] : listOf(options.defaultGrouping),
  );
  const [foldedState, setFoldedState] = useState<readonly string[]>(() => start?.folded ?? []);
  /* Server mode: the grouping the folds were made under - `null` until the columns have said what it is. */
  const [foldedUnder, setFoldedUnder] = useState<string | null>(null);
  /* Server mode: the group whose box is ticked. It stands for rows the table
     does not hold, so it is a state of its own, ended by any other selection. */
  const [chosenGroup, setChosenGroup] = useState<{ path: string; count: number; key: string; except: readonly RowKey[] } | null>(null);
  /* The pins the user chose, whole; `null` while the declared ones hold. They
     are held here and not in the tableState for the grouping's reason: what is
     declared only the registry knows. */
  const [pinsChosen, setPinsChosen] = useState<Pins | null>(() => (start?.pinned ? { ...start.pinned } : null));
  const rowKey = useAccessor(keyed ? options.rowKey : (): RowKey => "", rowsUnknown) as (row: unknown) => RowKey;
  /* Tree rows: the rows are the roots, and their levels
     come from their children. A grouping would build levels a second way, and
     pages would tear rows from their parents - both are passed over. The
     children function is read through a holder the commit updates: written in
     the call it is new on every render, and the model would recalculate on
     every scroll. */
  const childRows = options.server ? undefined : (options.childRows as ((row: unknown) => readonly unknown[] | null | undefined) | undefined);
  const isTree = childRows !== undefined;
  registry.setTree(isTree);
  const latest = useRef({ children: childRows, key: rowKey });
  useLayoutEffect(() => {
    latest.current = { children: childRows, key: rowKey };
  });
  /* `null` is a branch not loaded yet: the reader knows it as unloaded, with
     no rows - core's flattening gives it a fold and nothing under it. */
  const [reader] = useState<NodeReader<unknown, RowKey>>(() => ({
    key: (row) => latest.current.key(row),
    children: (row) => latest.current.children?.(row) ?? undefined,
    unloaded: (row) => latest.current.children?.(row) === null,
    label: () => "",
  }));
  const [defaultBranches] = useState<readonly RowKey[]>(() => {
    const given = options.server ? undefined : options.defaultBranches;
    if (!isTree || given === undefined) return [];
    return typeof given === "number" ? branchesTo(rowsUnknown, reader, given) : [...given];
  });
  const [branchesState, setBranchesState] = useState<readonly RowKey[]>(() => start?.branches ?? defaultBranches);
  const liveBranches = useMemo(() => (isTree ? new Set(allBranches(rowsUnknown, reader)) : new Set<RowKey>()), [isTree, rowsUnknown, reader]);
  /* The branches not loaded, with their rows: they open like any, but "open
     all" leaves them shut - one click would otherwise ask for every one. */
  const unloadedRows = useMemo(() => {
    const out = new Map<RowKey, unknown>();
    if (!isTree) return out;
    const walk = (list: readonly unknown[]) => {
      for (const row of list) {
        if (reader.unloaded?.(row)) out.set(reader.key(row), row);
        else walk(reader.children(row) ?? []);
      }
    };
    walk(rowsUnknown);
    return out;
  }, [isTree, rowsUnknown, reader]);
  const branches = isTree ? branchesState.filter((key) => liveBranches.has(key) || unloadedRows.has(key)) : [];

  /* Opening an unloaded branch asks the application once; a promise it
     returns puts the branch in `loading` (null) until it settles, a rejection
     in `failed` (its message). A branch that closes, or that gets its rows,
     is forgotten - the next opening asks again. A late answer to an earlier
     asking is ignored. */
  const [branchStatus, setBranchStatus] = useState<ReadonlyMap<RowKey, string | null>>(() => new Map());
  const asked = useRef(new Map<RowKey, object>());
  const askBranch = (key: RowKey) => {
    const row = unloadedRows.get(key);
    /* An object of its own, not a count: a branch folded is forgotten, and a count would start over. */
    const token = {};
    asked.current.set(key, token);
    const settle = (message: string | null | undefined) =>
      setBranchStatus((old) => {
        if (asked.current.get(key) !== token) return old;
        const next = new Map(old);
        if (message === undefined) next.delete(key);
        else next.set(key, message);
        return next;
      });
    const failure = (error: unknown) => settle(error instanceof Error ? error.message : String(error));
    let result: unknown;
    try {
      result = (options.server ? undefined : options.onBranchOpen)?.(key, row as never);
    } catch (error) {
      return failure(error);
    }
    if (result && typeof (result as Promise<unknown>).then === "function") {
      settle(null);
      (result as Promise<unknown>).then(() => settle(undefined), failure);
    }
  };
  const openUnloaded = branches.filter((key) => unloadedRows.has(key));
  const openUnloadedKey = openUnloaded.join("\u0000");
  useEffect(() => {
    for (const key of [...asked.current.keys()]) {
      if (!openUnloaded.includes(key)) {
        asked.current.delete(key);
        setBranchStatus((old) => {
          if (!old.has(key)) return old;
          const next = new Map(old);
          next.delete(key);
          return next;
        });
      }
    }
    for (const key of openUnloaded) if (!asked.current.has(key)) askBranch(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per change of the open, unloaded branches
  }, [openUnloadedKey]);
  useMemo(() => {
    if (!isTree) return;
    const twice = duplicateKey(rowsUnknown, reader);
    if (twice !== null) warnOnce(`tree-duplicate:${twice}`, `The row key "${twice}" occurs twice in the tree: its fold and its selection would act on both rows.`);
  }, [isTree, rowsUnknown, reader]);
  if (isTree && (options.defaultGrouping !== undefined || start?.grouping?.length)) {
    warnOnce("tree-grouping", "A grouping is passed over with `childRows`: tree rows and grouping both build levels.");
  }

  /* A table that says `groupable={false}` leaves the user no say: its grouping
     is the application's, as the call stands. The <Table> says so while it
     renders, so the hook's first render does not know yet. */
  const fixed = !registry.tableGroupable;
  const groupingWanted = fixed ? listOf(options.defaultGrouping) : groupingState;

  const registered = registry.orderedColumns().length + registry.groupKeys.entries.size > 0;
  const groupingNow = isTree
    ? []
    : registered
      ? registry.effectiveGrouping(groupingWanted, rowsUnknown)
      : groupingWanted.slice(0, MOST_LEVELS);
  const groupingPrefix = groupingNow.join("|");
  /* A fold names a group of the grouping it was made under: under another one a server is not told it. */
  if (server && foldedUnder === null && registered && foldedState.length > 0) setFoldedUnder(groupingPrefix);
  const foldsStand = !server || foldedUnder === null || foldedUnder === groupingPrefix;
  const foldedSet = useMemo(() => new Set(foldsStand ? foldedState : []), [foldedState, foldsStand]);
  const model = groupingNow.length && !server ? registry.groupingModel(groupingNow, rowsUnknown, formats.timeZone) : null;
  const grouping = useMemo(
    () => (model && model.levels.length ? { ...model, folded: foldedSet, compareText: formats.compareText } : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the model's identity carries the ids and the columns
    [model, foldedSet, formats.compareText, groupingPrefix],
  );

  const openKey = branches.join("\u0000");
  const tree = useMemo(
    () => (isTree ? { key: rowKey, children: reader.children, unloaded: reader.unloaded, open: new Set(branches), admit: preFilter } : undefined),
    /* ponytail: the pre-filter is read through the roots it admits - a new
       pre-filter that only drops children takes hold with the next change of
       rows or branches. Compare its admitted children, as useAdmitted does
       the roots, if a caller needs that live. */
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the open keys by value; the rows the pre-filter admits stand for it
    [isTree, openKey, admitted, reader],
  );
  /* Server mode: the groups the answer names, read into lines. They belong to
     the grouping they answered; an answer to another grouping (`answers`) is
     the old one still standing and is not drawn grouped. A grouping with rows
     and no groups, or groups that do not fit, is said once and shown
     ungrouped. */
  const answeredGroups = options.server ? options.groups : undefined;
  const answeredGrouping = options.server ? options.answers?.grouping : undefined;
  const answersOther = answeredGrouping !== undefined && answeredGrouping.join("|") !== groupingNow.join("|");
  const grouped = useMemo(
    () =>
      server && groupingNow.length > 0 && !answersOther && (answeredGroups !== undefined || rowsUnknown.length > 0)
        ? answeredLines(rowsUnknown, answeredGroups, groupingNow.length)
        : undefined,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the grouping by its ids
    [server, groupingPrefix, answersOther, answeredGroups, rowsUnknown],
  );
  if (typeof grouped === "string" || (server && groupingNow.length > 0 && !answersOther && answeredGroups === undefined && rowsUnknown.length > 0)) {
    warnOnce(
      `server-groups:${typeof grouped === "string" ? grouped : "missing"}`,
      `\`groups\` does not answer the grouping (${groupingNow.join(", ")}): ${typeof grouped === "string" ? grouped : "it is missing"}. The rows are shown ungrouped; hand back one group line per group the page shows, as ServerGroup describes.`,
    );
  }
  const serverInput = useMemo(
    () => (server ? { rowCount, answered, grouped: typeof grouped === "object" ? grouped : undefined } : undefined),
    [server, rowCount, answered, grouped],
  );
  const b = useTableState(admitted, modelColumns, {
    rowKey,
    pageSize: options.pageSize,
    defaultSort: options.defaultSort,
    preFilter: filter,
    initialView: start,
    virtual: server ? undefined : options.virtual,
    grouping,
    server: serverInput,
    tree,
  });

  /* Changing a condition resets to page one, like another search. Only what
     fits the registered column is set; as long as none has registered nothing
     is checked - then there is nothing known to check against. */
  const { setPage } = b;
  const setFilter = useCallback(
    (target: string | RowFilter<unknown, unknown>, condition: unknown) => {
      const column = typeof target === "string" ? target : target.id;
      let clear = condition === null || condition === undefined;
      const isRowFilter = rowFilters.has(column);
      if (typeof target !== "string" && !isRowFilter) {
        warnOnce(
          `row-filter-unknown:${column}`,
          `The row filter "${column}" is not among the table's \`rowFilters\`; its condition is passed over.`,
        );
        return;
      }
      if (!clear && !isRowFilter && registry.orderedColumns().length > 0) {
        const entry = registry.columnById(column);
        const kind = entry ? filterOf(entry.spec.filter) : undefined;
        if (!kind) {
          warnOnce(
            `condition-without-filter:${column}`,
            entry
              ? `The column "${column}" has no filter; its condition is passed over.`
              : `No column is called "${column}"; its condition is passed over.`,
          );
          return;
        }
        const check = checkCondition(kind, condition);
        if (check === "foreign") {
          warnForeign(column);
          return;
        }
        clear = check === "empty";
      }
      setConditions((old) => {
        const index = old.findIndex(([id]) => id === column);
        if (clear) return index === -1 ? old : old.filter((_, i) => i !== index);
        /* A new condition is added at the end; a changed one stays where it
           stands - otherwise the conditions would jump about in the toolbar. */
        if (index === -1) return [...old, [column, condition] as const];
        return old.map((entry, i) => (i === index ? ([column, condition] as const) : entry));
      });
      setPage(1);
    },
    [registry, setPage, rowFilters],
  );

  const known = new Set(registry.orderedColumns().map((e) => e.spec.id));

  /* A condition goes with its column. If a column leaves the JSX, its
     condition is taken out of the state; when it comes back it has none. Unlike
     width and order, which survive a return: a returned width hides no row, a
     returned condition does - without the user having set it. A hidden column
     is still there and keeps its own.

     This is recognised while the hook renders, against the columns it last saw
     - not in the column's cleanup: that also runs on the Strict Mode's trial
     unmount, and there a condition of the view would be lost. */
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  if (!sameSet(seen, known)) {
    const gone = new Set([...seen].filter((id) => !known.has(id)));
    setSeen(known);
    /* A row filter's condition stays: it never belonged to the column. */
    const dropped = (id: string) => gone.has(id) && !rowFilters.has(id);
    if (conditions.some(([id]) => dropped(id))) {
      setConditions((old) => old.filter(([id]) => !dropped(id)));
    }
  }

  const read = conditions.map(([id, condition, outside]) =>
    [id, outside && !rowFilters.has(id) ? readIn(registry, rowsUnknown, id, condition) : condition] as const);
  const effective =
    known.size === 0
      ? read
      : read.filter(([id, condition]) => rowFilters.has(id) || appliesTo(registry, id, condition));
  const withoutConditions = onlyKnown(b.view, known);
  const view: TableView =
    effective.length > 0 ? { ...withoutConditions, conditions: Object.fromEntries(effective) } : withoutConditions;
  const sort = known.size === 0 ? b.sort : b.sort.filter((s) => known.has(s.column));

  /* The grouping's default is the application's; the view carries a deviation
     only, and of the folds only those whose group still occurs. */
  const defaultGrouping = isTree
    ? []
    : registered
    ? registry.effectiveGrouping(listOf(options.defaultGrouping), rowsUnknown)
    : listOf(options.defaultGrouping);
  /* A server's page holds the groups it shows, not all of them: a fold on
     another page stays. */
  const folded = server ? [...foldedSet] : b.groups ? livePaths(b.groups, foldedState) : registered ? [] : [...foldedState];
  const declared = registry.declaredPins();
  const pinnedView = pinsForView(pinsChosen, declared, known);
  const groupedView: TableView = {
    ...view,
    ...(!sameList(groupingNow, defaultGrouping) ? { grouping: groupingNow } : {}),
    ...(folded.length ? { folded } : {}),
    ...(pinnedView ? { pinned: pinnedView } : {}),
    ...(isTree && !sameSet(new Set(branches), new Set(defaultBranches.filter((key) => liveBranches.has(key)))) ? { branches } : {}),
  };
  /* Read on the call, not on the render: a column may have registered since. */
  const setPin = (column: string, pin: Pin | null) =>
    setPinsChosen((old) => withPin(old ?? registry.declaredPins(), column, pin));
  /* How many times `setView` was called: the render that carries its state
     reports nothing, whatever the view became (ADR-0047). */
  const [applied, setApplied] = useState(0);
  const setView = (given: TableView) => {
    const next = readView(given) ?? {};
    b.restart(next);
    setConditions(outsideConditions(next.conditions));
    setGroupingState(next.grouping ? [...next.grouping] : listOf(options.defaultGrouping));
    setFoldedState(next.folded ?? []);
    setFoldedUnder(null);
    setPinsChosen(next.pinned ? { ...next.pinned } : null);
    setBranchesState(next.branches ?? defaultBranches);
    setApplied((n) => n + 1);
  };
  const setGrouping = (ids: readonly string[]) => {
    if (!registry.tableGroupable) {
      warnOnce("grouping-fixed", "`setGrouping` is passed over: the Table says `groupable={false}`, so its grouping is `defaultGrouping`.");
      return;
    }
    setGroupingState([...ids]);
    /* A fold names a group of the grouping it was made under. */
    if (server) {
      setFoldedState([]);
      setFoldedUnder(null);
      setChosenGroup(null);
    }
    setPage(1);
  };
  const changeFolds = (change: (old: readonly string[]) => readonly string[]) => {
    setFoldedState((old) => change(foldsStand ? old : []));
    if (server) setFoldedUnder(groupingPrefix);
  };
  const toggleFold = (path: string) => {
    if (!foldablePaths(b.groups).includes(path)) return;
    registry.noteFocusBeforeFold();
    changeFolds((old) => (old.includes(path) ? old.filter((p) => p !== path) : [...old, path]));
  };

  /* Without a pagination bar there are no pages (registry.ts). */
  const virtual = !server && Boolean(options.virtual);
  const paginates = (!isTree && registry.paginates()) || virtual;
  const selection = options.selection ?? b.selection;

  /* A page size without a bar shows every row. The check waits for the first
     frame: a bar placed outside and after the table registers by then. */
  const pageSizeGiven = options.pageSize !== undefined;
  useEffect(() => {
    if (!DEV || !pageSizeGiven || server || virtual || isTree) return;
    const frame = requestAnimationFrame(() => {
      if (!registry.paginates()) {
        warnOnce("page-size-no-bar", "`pageSize` is passed, but no `Pagination` stands for this table, so every row is shown. `pageSize` holds as soon as a `Pagination` stands inside the table or gets it as `of`.");
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pageSizeGiven, server, virtual, isTree, registry]);

  /* A column whose field no row of the first page has is a typo, not data: it would show "No value" throughout.
     The check waits for the first frame, when the columns have registered. */
  useEffect(() => {
    if (!DEV || rows.length === 0) return;
    const frame = requestAnimationFrame(() => {
      const page = rows.slice(0, options.pageSize ?? 10);
      for (const { spec } of registry.orderedColumns()) {
        const field = spec.value;
        if (typeof field === "string" && !page.some((row) => typeof row === "object" && row !== null && field in row)) {
          warnOnce(`field:${spec.id}:${field}`, `Column "${spec.id}" reads the field "${field}", which no row of the first page has; every cell shows no value.`);
        }
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [rows, options.pageSize, registry]);

  /* A `defaultGrouping` is the developer's own words: an id that falls out of it is said, not passed over in
     silence - a view's ids may be stale and are not. Waits, as above, for the columns; without rows their kinds
     are not known. */
  const declaredGrouping = listOf(options.defaultGrouping).join("|");
  useEffect(() => {
    if (!DEV || isTree || declaredGrouping === "" || rowsUnknown.length === 0) return;
    const frame = requestAnimationFrame(() => {
      if (registry.orderedColumns().length === 0) return;
      const known = registry.groupingEntries(rowsUnknown).map((e) => e.spec.id);
      let level = 0;
      for (const id of new Set(declaredGrouping.split("|"))) {
        const entry = registry.columnById(id) ?? registry.groupKeys.ordered().find((e) => e.spec.id === id);
        const why = !entry
          ? `, which no column or group key carries`
          : !known.includes(id)
            ? entry.spec.groupable === false
              ? ", but its column says `groupable={false}`"
              : ", but its values cannot be grouped by; give the column `groupValue`"
            : ++level > MOST_LEVELS
              ? ` as a fourth level; a table groups by at most ${MOST_LEVELS}`
              : null;
        if (why) warnOnce(`default-grouping:${id}`, `\`defaultGrouping\` names "${id}"${why}. It is passed over.`);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [declaredGrouping, isTree, rowsUnknown, registry]);

  /* Every change the reader makes, once and whole, after the commit
     (ADR-0047). The first render's view is where it starts, not a change; the
     key is compared, not the object, so a second render with the same view
     reports nothing. The render after a `setView` takes its view as reported
     without calling the handler; a reader's change committed in that same
     render is not reported on its own - the next report carries it, being the
     whole view. */
  const viewNowKey = viewKey(groupedView);
  const viewReported = useRef(viewNowKey);
  const appliedSeen = useRef(0);
  const registeredSeen = useRef(false);
  const withoutPageNow = viewKey({ ...groupedView, page: undefined });
  const withoutPage = useRef(withoutPageNow);
  /* Asked every commit, before the report: the flag covers one commit. */
  const fitMoved = useRef(false);
  useEffect(() => {
    fitMoved.current = b.takeFitMoved();
  });
  useEffect(() => {
    /* A page that only moved with the fit is not reported; a fit in the same
       commit as a change of the reader's own is. */
    const fitOnly = fitMoved.current && withoutPage.current === withoutPageNow;
    withoutPage.current = withoutPageNow;
    /* Nor is what the view reads as once the columns are there: until then the
       table knows neither their pins nor its groups. */
    const silent = appliedSeen.current !== applied || fitOnly || registeredSeen.current !== registered;
    appliedSeen.current = applied;
    registeredSeen.current = registered;
    if (viewReported.current === viewNowKey) return;
    viewReported.current = viewNowKey;
    if (!silent) options.onViewChange?.(groupedView);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per change of the view, with that render's view and handler
  }, [viewNowKey, applied, registered]);

  /* The server's request: reported after the commit, once when
     the table first stands and once per change of what decides the rows - a
     width, an order, a pin, a fold or a hidden column fetches nothing. The key
     is compared, not the object: a second render with the same request (Strict Mode, a column
     registering) must not fetch twice. */
  const request: TableRequest = {
    search: b.search,
    conditions: Object.fromEntries(effective),
    sort,
    page: b.page,
    pageSize: b.pageSize,
    grouping: groupingNow,
    folded: [...folded].sort(),
  };
  const reportKey = server ? requestKey(request) : "";
  const reported = useRef<string | null>(null);
  /* In development, every key reported, so that `answers` can be told from
     one that can never be equal. ponytail: one string per request, never
     pruned; a cap if a session types for hours. */
  const reportedKeys = useRef(new Set<string>());
  const answersKey = options.server && options.answers ? requestKey(options.answers) : null;
  /* The `answers` of the first render is a placeholder - the application has
     not been asked yet - and so is one that stands beside an `error`: neither
     is told off for matching no request. */
  const firstAnswers = useRef(answersKey);
  const late = answersKey !== null && answersKey !== reportKey;
  /* An `answers` that is no answer: the placeholder of the first render, and
     that of a failure, which still stands while "Try again" is out. */
  const noAnswer = useRef<TableRequest | undefined>(options.server ? options.answers : undefined);
  useEffect(() => {
    if (!options.server) return;
    if (options.error !== undefined) noAnswer.current = options.answers;
    else if (answersKey !== null && !late && options.answers !== noAnswer.current) setAnswered(true);
  }, [options.server, options.error, options.answers, answersKey, late]);
  /* A typed search is reported after a pause of PAUSE_MS without a keystroke;
     anything else that changes the request reports it - with the text typed so
     far - at once and takes the held report with it. */
  const onRequestNow = useRef(options.onRequest);
  useEffect(() => {
    onRequestNow.current = options.onRequest;
  });
  useEffect(() => () => registry.settleSearch(false), [registry]);
  const waiting = awaitsFit(registry);
  useEffect(() => {
    /* A fitted page is asked for with its measured size, never before. */
    if (!server || awaitsFit(registry)) return;
    /* Nor before the hook has heard that the grouping is fixed. */
    if (fixed === registry.tableGroupable) return;
    const typed = registry.takeTyped();
    if (reported.current !== reportKey) {
      if (reported.current !== null && !registry.busy && !("answers" in options)) setAnswered(true);
      reported.current = reportKey;
      if (DEV) reportedKeys.current.add(reportKey);
      if (typed) {
        registry.holdSearch(() => onRequestNow.current?.(request), PAUSE_MS);
      } else {
        registry.settleSearch(false);
        options.onRequest?.(request);
      }
    }
    if (DEV && answersKey !== null && answersKey !== firstAnswers.current && options.error === undefined && !reportedKeys.current.has(answersKey)) {
      warnOnce("server-answers", "`answers` matches none of the requests `onRequest` received; the table stays busy. Hand back the request object you were given, or one with the same search, conditions, sort, page and page size.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per change of what decides the rows, with that render's view and handler
  }, [reportKey, answersKey, waiting, fixed]);
  /* A keystroke is typed for the commit it caused only: one that left the key
     as it was must not make a later sort or page change wait. Declared after
     the report effect, so that it runs after it takes the flag. */
  useEffect(() => {
    registry.takeTyped();
  });

  /* A selection in server mode - "all that match" and ticked keys alike - is
     relative to the search and the conditions it was made under: when either
     changes, it ends after the commit (a selection held outside is cleared the
     same way). Sort, page and page size leave it as it is. Automatic mode keeps
     its keys; `allMatching` there is ignored. */
  const matchKey = JSON.stringify([request.search, request.conditions]);
  const matchSeen = useRef(matchKey);
  useEffect(() => {
    if (selection.allMatching && !server) {
      warnOnce("selection-all-matching", "`allMatching` is ignored without `server`: the table holds every row, and \"select all\" selects them by key.");
    }
    if (matchSeen.current === matchKey) return;
    matchSeen.current = matchKey;
    if (server) selection.clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per change of the search or the conditions, with that render's selection
  }, [matchKey, selection.allMatching]);
  /* A group is chosen instead of rows: ticking a row, a page or all that match
     ends it, and so does a new search, condition or grouping (the group is one of
     the old request's). */
  const groupKey = `${groupingPrefix}\n${matchKey}`;
  if (chosenGroup && (chosenGroup.key !== groupKey || selection.count > 0 || selection.allMatching)) setChosenGroup(null);
  const groupNow = chosenGroup?.key === groupKey ? chosenGroup : null;
  /* The keys of the page's rows that stand in the chosen group. */
  const inGroup = useMemo(() => {
    const keys = new Set<RowKey>();
    if (!groupNow || !server) return keys;
    for (const line of b.lines ?? []) {
      if (line.kind !== "row") continue;
      if ([...line.parents, ...(line.span ? [line.span] : [])].some((g) => g.path === groupNow.path)) keys.add(rowKey(line.row));
    }
    return keys;
  }, [groupNow, server, b.lines, rowKey]);
  const picked = (key: RowKey) => (groupNow && inGroup.has(key) ? !groupNow.except.includes(key) : selection.isSelected(key));

  /* Deleted keys are about to leave the selection: reported once, after they have. */
  const pruning = useRef(false);
  /* A row that leaves `rows` leaves the selection, and an id that comes back
     is not selected again. Only a flat table in automatic mode can tell: a
     server holds one page, a tree's rows lie in its branches. The effect
     stands before the report, which then hears the pruned selection. While
     the table is `loading` the rows are not settled (a refetch may empty them
     for a moment), and nothing is pruned. */
  useEffect(() => {
    if (server || isTree || selection.selected.size === 0 || registry.busy) return;
    const present = new Set(rowsUnknown.map(rowKey));
    const gone = [...selection.selected].filter((key) => !present.has(key));
    if (gone.length > 0) {
      pruning.current = true;
      selection.set(gone, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per new rows, with that render's selection
  }, [rowsUnknown]);

  /* The selection as a reader sees it: a key a search or a condition hides
     stays in the set (the next search brings it back) but is neither counted,
     reported nor acted on. A server holds the page only, so there every
     selected key counts. */
  const inView = useMemo(() => (server ? null : new Set(b.filtered.map(rowKey))), [server, b.filtered, rowKey]);
  const { seenSelected, seenSignature } = useMemo(() => {
    const seen = inView ? [...selection.selected].filter((key) => inView.has(key)) : [...selection.selected];
    return { seenSelected: seen, seenSignature: seen.join("\u0000") };
  }, [selection.selected, inView]);
  const reportedSelection = seenSelected.length === selection.selected.size ? selection : { ...selection, count: seenSelected.length };

  /* The application hears the selected keys after a change, from an effect and
     never at mount; a new function each render does not repeat the report. A
     change of "all that match" or of its exceptions counts as one too, and so
     does a search that hides selected rows: the callback gets the keys a
     reader sees, and as its second argument every key held. */
  const keysSeen = useRef({ selected: selection.selected, allMatching: selection.allMatching, except: selection.except, signature: seenSignature });
  useEffect(() => {
    if (pruning.current) return;
    const seen = keysSeen.current;
    if (seen.selected === selection.selected && seen.allMatching === selection.allMatching && seen.except === selection.except && seen.signature === seenSignature) return;
    keysSeen.current = { selected: selection.selected, allMatching: selection.allMatching, except: selection.except, signature: seenSignature };
    /* A held selection may hand over a new set with the same keys; only a
       set that differs from the last one (by identity first) is compared. */
    const same = (a: ReadonlySet<unknown>, b: ReadonlySet<unknown>) => a === b || (a.size === b.size && [...a].every((k) => b.has(k)));
    if (seen.allMatching === selection.allMatching && same(seen.selected, selection.selected) && same(seen.except, selection.except) && seen.signature === seenSignature) return;
    options.onSelectionChange?.(seenSelected, [...selection.selected]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per change of the selection, with that render's callback
  }, [selection.selected, selection.allMatching, selection.except, seenSignature]);
  /* After every commit, not only one that reports: a row deleted while a search hides it changes nothing a reader sees. */
  useEffect(() => {
    pruning.current = false;
  });

  /* A bulk action receives rows, and in server mode a selected row may stand
     on a page the table no longer holds. It keeps the rows it has seen
     for as long as they are selected, as they were when last seen - never
     more than the selection and the page. */
  const [seenRows] = useState(() => new Map<RowKey, unknown>());
  let selectedRows: readonly unknown[] | undefined;
  if (server) {
    const onPage = new Set<RowKey>();
    for (const row of rowsUnknown) {
      const key = rowKey(row);
      onPage.add(key);
      seenRows.set(key, row);
    }
    for (const key of [...seenRows.keys()]) {
      if (!onPage.has(key) && !selection.isSelected(key)) seenRows.delete(key);
    }
    selectedRows = [...selection.selected].filter((key) => seenRows.has(key)).map((key) => seenRows.get(key));
  }

  /* The anchor of a range: the row toggled last. It lives here and not in the
     selection, which an application may hold. A range runs over the rows a
     reader reaches by paging, in reading order: the lines of a grouping
     without a folded group's rows, a tree's flattening, otherwise the
     filtered set - in server mode the page held. */
  const anchor = useRef<RowKey | null>(null);
  const emptied = !selection.allMatching && selection.selected.size === 0;
  useEffect(() => {
    if (emptied) anchor.current = null;
  }, [emptied]);
  const pickAll = () => {
    registry.markPicked();
    selection.toggleAll();
  };
  const pick = (key: RowKey, range: boolean) => {
    registry.markPicked();
    /* A row of the chosen group is an exception to it, not a selection of its own. */
    if (groupNow && inGroup.has(key)) {
      setChosenGroup({ ...groupNow, except: groupNow.except.includes(key) ? groupNow.except.filter((k) => k !== key) : [...groupNow.except, key] });
      return;
    }
    const reach = (b.lines ? rowsOf(b.lines) : (b.shown ?? b.filtered)).map(rowKey);
    const from = anchor.current === null ? -1 : reach.indexOf(anchor.current);
    const to = reach.indexOf(key);
    const take = !selection.isSelected(key);
    anchor.current = key;
    if (!range || from < 0 || to < 0) selection.toggle(key);
    else selection.set(reach.slice(Math.min(from, to), Math.max(from, to) + 1), take);
  };

  const exportAs = <R,>(format: ExportFormat<R>, given?: readonly unknown[]): R =>
    format.write(sheetOf(registry, wording.levelColumn, given), {
      formats,
      wording,
      ...(formats.timeZone && { wallClock: (d: Date) => zoneFields(d, formats.timeZone) }),
    });

  /* Without pages everything shows - grouped, the rows of the open groups in their order. */
  const unpaged = useMemo(() => (b.lines ? rowsOf(b.lines) : b.filtered), [b.lines, b.filtered]);
  const snapshot: Omit<TableSnapshot<Z, RowKey>, "filter" | "foldAll" | "unfoldAll" | "asCsv"> = {
    rows,
    filtered: b.filtered as Z[],
    visible: (paginates || isTree ? b.visible : unpaged) as Z[],
    page: paginates ? b.page : 1,
    pageCount: paginates ? b.pageCount : 1,
    pageSize: b.pageSize,
    setPage: b.setPage,
    setPageSize: b.setPageSize,
    search: b.search,
    setSearch: b.setSearch,
    sort,
    toggleSort: b.toggleSort,
    hidden: b.hidden,
    /* A row header cannot be hidden, so it does not enter `hidden` either. */
    toggleColumn: (column: string) => {
      if (!registry.columnById(column)?.spec.rowHeader) b.toggleColumn(column);
    },
    order: b.order,
    setOrder: b.setOrder,
    pinned: pinsChosen ?? declared,
    setPin,
    widths: effectiveWidths(modelColumns, b.widths),
    setWidth: b.setWidth,
    autoSizeColumns: () => fitAllColumns(registry.frameTable, b.setWidth),
    expanded: b.expanded,
    toggleRow: b.toggleRow,
    conditions: Object.fromEntries(effective),
    setFilter: setFilter as SetFilter<Z>,
    conditionOf: <B,>(own: RowFilter<Z, B>) => (effective.find(([id]) => id === own.id)?.[1] ?? null) as B | null,
    selection: reportedSelection,
    view: groupedView,
    grouping: groupingNow,
    setGrouping,
    setView,
    folded,
    toggleFold,
    foldAllGroups: () => {
      registry.noteFocusBeforeFold();
      /* A server's page names its own groups: the folds of the others stay. */
      changeFolds((old) => (server ? [...new Set([...old, ...foldablePaths(b.groups)])] : foldablePaths(b.groups)));
    },
    unfoldAllGroups: () => {
      registry.noteFocusBeforeFold();
      setFoldedState([]);
    },
    branches,
    toggleBranch: (key: RowKey) => {
      if (!liveBranches.has(key) && !unloadedRows.has(key)) return;
      setBranchesState((old) => (old.includes(key) ? old.filter((k) => k !== key) : [...old, key]));
    },
    unfoldAllBranches: () => setBranchesState([...liveBranches, ...openUnloaded]),
    foldAllBranches: () => setBranchesState([]),
    exportAs,
    selectionAsText: () => selectionText(registry, formats, wording),
    virtual,
    rowCount: server ? rowCount : b.filtered.length,
    server,
    request: server ? request : null,
    framed: registry.framed,
  };

  // Idempotent for the same snapshot (registry.ts, guarantee 1).
  registry.setHook({
    rows: rowsUnknown,
    admitted,
    modelColumns,
    tableState: b,
    filter,
    grouping,
    tree,
    branchStatus,
    retryBranch: askBranch,
    folded: foldedSet,
    /* Sound: the connection is read type-erased; the hook's `Z`-typed table is rebuilt from it at the one place that knows `Z`. */
    publicSnapshot: snapshot as unknown as TableSnapshot<unknown, RowKey>,
    writtenFormat: (entry, values) => registry.writtenFormat(entry, values),
    rowKey,
    formats,
    wording,
    pins: pinsChosen,
    filterOptions: server ? options.filterOptions : undefined,
    exportRows: options.server ? (options.exportRows as ((r: TableRequest) => Promise<readonly unknown[]>) | undefined) : undefined,
    selectedRows,
    matches: server ? (groupingNow.length > 0 ? (options.server ? options.matchCount ?? null : null) : rowCount) : null,
    chosenGroup: groupNow,
    isPicked: picked,
    chooseGroup: (group) => {
      if (group) selection.clear();
      setChosenGroup(group && { ...group, key: groupKey, except: [] });
    },
    pick,
    pickAll,
    late,
    error: options.server && !late ? options.error : undefined,
    retry: () => {
      registry.settleSearch(false);
      onRequestNow.current?.(request);
    },
    totals: options.server ? options.totals : undefined,
    rowFilters,
  });

  const reach = {
    scrollToRow: (key: RowKey) => scrollToRow(registry, key),
    focusCell: (key: RowKey, column: string) => focusCell(registry, key, column),
  };
  /* Sound: `parts` and `snapshot` are built from the same `Z` rows; only the spread loses it. */
  const returned = {
    ...snapshot,
    ...parts,
    ...reach,
    foldAll: () => {
      warnDeprecated("t.foldAll", "t.foldAllGroups");
      snapshot.foldAllGroups();
    },
    unfoldAll: () => {
      warnDeprecated("t.unfoldAll", "t.unfoldAllGroups");
      snapshot.unfoldAllGroups();
    },
    asCsv: () => {
      warnDeprecated("t.asCsv", "t.exportAs(csv)");
      return exportAs(csv);
    },
  };
  /* A getter, so that the warning comes with the read; not enumerable, so that
     whatever walks the result's properties reads nothing: a spread, and React's
     development build with a table handed to a part as a prop. */
  Object.defineProperty(returned, "filter", {
    enumerable: false,
    get: () => {
      warnDeprecated("t.filter", "t.conditions");
      return snapshot.conditions;
    },
  });
  return returned as unknown as Table<Z, RowKey, false>;
}
