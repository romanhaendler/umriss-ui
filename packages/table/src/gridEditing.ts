/* The grid's edit paths: opening a cell or a new row, the draft, and the save
   that validates and reports. Each takes what the frame's grid wiring
   (`GridInput`) holds, as of one render. */

import type { VirtualRows } from "@umriss-ui/core";
import type { ColumnEntry } from "./registry";
import { isAbsent } from "./values";
import { lineIndex, rowLine } from "./model/gridWalk";
import type { GridLine, GridPosition } from "./model/gridWalk";
import type { CellEdit, RowAdd, RowDelete, RowKey, RowSave } from "./types";
import { NEW_LINE } from "./gridState";
import type { Editing, GridHandle } from "./gridState";

export interface GridInput {
  grid: GridHandle;
  lines: readonly GridLine[];
  /** Whether a row is among the hook's rows - all pages, filtered or not. */
  hasRow: (line: string) => boolean;
  /** The table is `loading`: its rows are not settled, so nothing is gone. */
  loading: boolean;
  /** The head row's columns: data columns by id, the others by a name of
      their own (`#select`, `#detail`, `#span`, `#actions`). */
  ids: readonly string[];
  /** The data columns by id - the ones an edit can be declared on. */
  columnById: (id: string) => ColumnEntry | undefined;
  /** The rows a select without `editOptions` takes its options from. */
  admitted: readonly unknown[];
  rowKey: (row: unknown) => RowKey;
  virtual: VirtualRows | undefined;
  onCellEdit: ((edit: CellEdit<unknown, RowKey>) => void) | undefined;
  /** `editMode="row"` (ADR-0036): a row opens whole, as a Row draft. */
  rowMode: boolean;
  onRowSave: ((save: RowSave<unknown, RowKey>) => void) | undefined;
  onRowAdd: ((add: RowAdd) => void) | undefined;
  newRow: (() => unknown) | undefined;
  onRowDelete: ((remove: RowDelete<unknown, RowKey>) => void) | undefined;
  /** Selects or deselects a row - in a table with selection; Space asks for
      it from any cell of the row; with Shift (`range`) it takes the rows from the
      one toggled last. */
  select: ((row: unknown, range: boolean) => void) | undefined;
  /** Ctrl or Cmd with A: every row, as the head checkbox gives it when not all are ticked yet. */
  selectAll: (() => void) | undefined;
  /** Reports the row as the current one - in a table with `onCurrentRowChange`;
      Enter asks for it on a cell with nothing to edit or enter. */
  report: ((row: unknown) => void) | undefined;
  /** Says a message to a screen reader. */
  say: (message: string) => void;
}

/** Does this column edit? */
const edits = (entry: ColumnEntry | undefined): entry is ColumnEntry => entry?.spec.edit !== undefined;

/** Two values the same for an edit: a point in time by its time, an absent
    value and an emptied text alike. */
export function same(a: unknown, b: unknown): boolean {
  const plain = (v: unknown) => (isAbsent(v) || v === "" ? null : v instanceof Date ? v.getTime() : v);
  return Object.is(plain(a), plain(b));
}

/** Edits that are over. The handlers of one render all hold the same edit: the
    focus that moves on before the next render must not report it again. */
export const settled = /* @__PURE__ */ new WeakSet<Editing>();

export type EditingActions = ReturnType<typeof editingActions>;

export function editingActions(input: GridInput) {
  const { grid, lines, ids, columnById, rowKey, onCellEdit, rowMode, onRowSave, onRowAdd, newRow } = input;
  const { setState } = grid;
  const editing = grid.state.editing;

  const lineRow = (key: string) => (key === NEW_LINE ? editing?.fresh : (lines.find((l) => l.key === key)?.row ?? editing?.source));
  /** The edited row has no line: removed, on another page, filtered out or in a folded group. While the table loads there are no lines and nothing is missing. */
  const away = () => editing !== null && editing.line !== NEW_LINE && !input.loading && !lineIndex(lines).has(editing.line);
  /** Ends the edit without a report. */
  const drop = () => {
    if (editing) settled.add(editing);
    setState((s) => ({ ...s, widget: false, editing: null }));
  };
  /** The row of a row line - not of its detail, nor of a group line. */
  const rowAt = (p: GridPosition) => {
    const line = lines[p.line];
    if (line?.key === NEW_LINE) return { row: line.row };
    return line?.row !== undefined && line.key === rowLine(rowKey(line.row)) ? { row: line.row } : null;
  };
  const editable = (p: GridPosition) => rowAt(p) !== null && edits(columnById(ids[p.column] ?? ""));
  /** The columns that edit, left to right. */
  const editingColumns = () => ids.map(columnById).filter(edits);

  /** Opens the cell at `p` - in row mode its whole row. `initial` is what was
      typed; `open` asks the select or the day to show its choices. */
  const startEdit = (p: GridPosition, initial?: unknown, open = false, typed?: string) => {
    const line = lines[p.line]!;
    const entry = columnById(ids[p.column] ?? "")!;
    /* An open draft is not replaced: a Row draft asks to be saved or discarded, a cell's is reported
       first - and stays where it does not validate. */
    if (editing && !settled.has(editing)) {
      if (editing.row && editing.line !== line.key) return refuse();
      if (!editing.row && (editing.line !== line.key || editing.column !== entry.spec.id) && !save()) return;
    }
    const drafts: Record<string, unknown> = rowMode ? Object.fromEntries(editingColumns().map((e) => [e.spec.id, e.read(line.row)])) : {};
    drafts[entry.spec.id] = typed !== undefined ? null : initial === undefined ? entry.read(line.row) : initial;
    grid.focus.typed = typed ?? null;
    grid.focus.want(open ? "open" : "editor");
    setState((s) => ({
      ...s,
      active: { line: line.key, column: entry.spec.id, lineIndex: p.line, columnIndex: p.column },
      editing: { line: line.key, column: entry.spec.id, row: rowMode, drafts, errors: {}, touched: new Set(initial === undefined ? [] : [entry.spec.id]), refused: false, source: line.row },
    }));
  };

  /** Delete and Backspace: the cell is emptied and that reported. Where the column refuses the empty
      value, the editor opens on it with the message, and Escape keeps what stands. In row mode the
      row's draft opens with the cell emptied. */
  const clear = (p: GridPosition) => {
    const { key, row } = lines[p.line]!;
    const { spec, read } = columnById(ids[p.column] ?? "")!;
    let empty: "" | false | null | undefined = spec.edit === "text" ? "" : spec.edit === "boolean" ? false : null;
    if (spec.edit === "select") {
      /* An empty value that is no option is not reported: the editor opens on what stands. */
      const offered: unknown = spec.editOptions ?? input.admitted.map(read).filter((value) => !isAbsent(value));
      empty = ([null, ""] as const).find((value) => Array.isArray(offered) && offered.includes(value));
      if (empty === undefined) return startEdit(p);
    }
    const message = spec.validate?.(empty as never, row as never);
    if (!rowMode && !message) {
      if (!same(read(row), empty)) onCellEdit?.({ rowKey: rowKey(row), columnId: spec.id, value: empty as CellEdit<never>["value"], row });
      return;
    }
    startEdit(p, empty);
    /* The line is asked: a Row draft open elsewhere refuses, and keeps its own messages. */
    if (message) setState((s) => (s.editing?.line === key ? { ...s, editing: { ...s.editing, errors: { ...s.editing.errors, [spec.id]: message } } } : s));
  };

  /** Ends the edit: every open draft validated, then reported - a cell's
      edit through `onCellEdit`, a Row draft's changes through `onRowSave`, a
      new row whole through `onRowAdd`. Where a draft does not validate, the
      edit stays open with its messages and the focus in the first of them.
      True when the edit is over. `focus` false leaves the focus where it is. */
  const save = (patch: Readonly<Record<string, unknown>> = {}, focus = true): boolean => {
    if (!editing || settled.has(editing)) return true;
    const drafts = { ...editing.drafts, ...patch };
    const touched = new Set(editing.touched);
    for (const [id, value] of Object.entries(patch)) if (!same(value, editing.drafts[id])) touched.add(id);
    const row = lineRow(editing.line);
    if (row === undefined) {
      drop();
      return true;
    }
    const errors: Record<string, string> = {};
    for (const [id, value] of Object.entries(drafts)) {
      const message = columnById(id)?.spec.validate?.(value as never, row as never);
      if (message) errors[id] = message;
    }
    const invalid = Object.keys(drafts).find((id) => errors[id] !== undefined);
    /* A cell's draft whose row left the page has no editor to show the message
       in: it is not reported, and the message is said. */
    if (invalid !== undefined && !editing.row && (away() || !ids.includes(editing.column))) {
      input.say(errors[invalid]!);
      drop();
      return true;
    }
    if (invalid !== undefined) {
      const column = editing.row ? invalid : editing.column;
      /* Without its row, or its column, there is no editor to show the message in: the line under the head says it. */
      const at = lineIndex(lines).get(editing.line);
      const unseen = at === undefined || !ids.includes(column);
      if (focus && !unseen) {
        grid.focus.want("editor");
        showDraft();
      }
      setState((s) => ({
        ...s,
        active: unseen ? s.active : { line: editing.line, column, lineIndex: at, columnIndex: ids.indexOf(column) },
        editing: s.editing && { ...s.editing, column: unseen ? s.editing.column : column, drafts, errors, touched, refused: unseen },
      }));
      return false;
    }
    /* Changed by the person - a value that moved on under an untouched field is not put back - and not
       what the row says by now. A column that no longer exists drops out. */
    const changed = Object.keys(drafts).filter((id) => {
      const read = columnById(id)?.read;
      return read !== undefined && touched.has(id) && !same(drafts[id], read(row));
    });
    /* The drafts are what the editors hand in, typed apart from their column; the report names them. */
    const reported = Object.fromEntries(Object.entries(drafts).filter(([id]) => columnById(id))) as RowAdd["values"];
    settled.add(editing);
    if (editing.line === NEW_LINE) onRowAdd?.({ values: reported });
    else if (editing.row) {
      if (changed.length > 0) onRowSave?.({ rowKey: rowKey(row), changes: Object.fromEntries(changed.map((id) => [id, reported[id] as CellEdit<never>["value"]])), row });
    } else if (changed.includes(editing.column)) onCellEdit?.({ rowKey: rowKey(row), columnId: editing.column, value: reported[editing.column] as CellEdit<never>["value"], row });
    if (focus) grid.focus.want("cell");
    /* The editor takes the focus with it and no blur is heard: the cell's controls leave the tab order here. */
    setState((s) => ({ ...s, widget: false, editing: null }));
    return true;
  };

  const commit = (column: string, value: unknown) => save({ [column]: value });

  const discard = () => {
    grid.focus.want("cell");
    setState((s) => ({ ...s, editing: null }));
  };

  /** A virtual window that rendered the draft's row away is scrolled back to it. */
  const showDraft = () => {
    const line = editing && lines[lineIndex(lines).get(editing.line) ?? -1];
    if (line) input.virtual?.showRow(Math.max(0, line.at));
  };

  /** A Row draft stays: someone tried to leave it. It says so beside its
      buttons, and the focus goes back into it. */
  const refuse = () => {
    /* Off the page there is no editor to go back to, and the focus must not jump there later. */
    const at = editing && !away() ? lineIndex(lines).get(editing.line) : undefined;
    if (at !== undefined) {
      grid.focus.want("editor");
      showDraft();
    }
    setState((s) => {
      if (!s.editing) return s;
      const { line, column } = s.editing;
      /* The focus goes back into the draft, so the draft's cell is the Active one again. */
      const active = at === undefined || !s.editing.row ? s.active : { line, column, lineIndex: at, columnIndex: ids.indexOf(column) };
      return { ...s, active, editing: { ...s.editing, refused: true } };
    });
  };

  /** `touch`: whether the person has changed the field, where the draft alone does not say it - `false` puts
      it back as if nobody had. */
  const setDraft = (column: string, draft: unknown, touch?: boolean) =>
    setState((s) => {
      if (!s.editing) return s;
      /* A message stays until the draft is right: checked again as it is
         corrected, never before the first attempt to commit. */
      const errors = { ...s.editing.errors };
      if (errors[column] !== undefined) {
        const message = columnById(column)?.spec.validate?.(draft as never, lineRow(s.editing.line) as never);
        if (message) errors[column] = message;
        else delete errors[column];
      }
      const touched = new Set(s.editing.touched);
      if (touch === false) touched.delete(column);
      else if (touch || !same(draft, s.editing.drafts[column])) touched.add(column);
      return { ...s, editing: { ...s.editing, drafts: { ...s.editing.drafts, [column]: draft }, errors, touched, refused: false } };
    });

  /** "New row": an empty Row draft above the rows, its first cell that edits
      focused. An open edit ends first - a Row draft cannot be left so. */
  const addRow = () => {
    if (editing && (editing.row || !save())) return refuse();
    const columns = editingColumns();
    const first = columns[0];
    if (!first) return;
    const fresh = newRow?.() ?? {};
    grid.focus.want("editor");
    setState((s) => ({
      ...s,
      widget: false,
      active: { line: NEW_LINE, column: first.spec.id, lineIndex: 1, columnIndex: ids.indexOf(first.spec.id) },
      editing: {
        line: NEW_LINE,
        column: first.spec.id,
        row: true,
        /* What `newRow` leaves out is empty - `null`, as an emptied field says it. */
        drafts: Object.fromEntries(columns.map((e) => [e.spec.id, e.read(fresh) ?? null])),
        errors: {},
        touched: new Set<string>(),
        refused: false,
        fresh,
      },
    }));
  };

  return { rowAt, editable, startEdit, clear, save, commit, discard, refuse, setDraft, addRow, away, drop };
}
