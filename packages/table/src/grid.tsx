/* Grid mode (ADR-0034): `<Table grid>` is one tab
   stop with an **Active cell** the arrows walk (`model/gridWalk.ts`), and a
   column that declares `edit` is edited in place.

   The Active cell is state, not DOM focus alone: it holds on to its
   line's key and its column's id, so it survives sorting, filtering and a
   virtual window that renders its row away. The cells are the table's own
   `<td>` and `<th>`; which one carries the tab stop is written onto the DOM
   after every render (`GridFocus`) rather than threaded through every cell a
   table renders - head, rows, group lines, details, footer.

   Inside a cell, its own controls - a checkbox, the row actions, a fold, a
   sort button, whatever a presentation renders - leave the tab order, and
   Enter or F2 reaches them (the APG grid's widget mode); Escape leaves.

   An edit is controlled (the schedule's intent pattern, ADR-0023): the
   editor holds a draft, Enter or Tab reports it through `onCellEdit`, and the
   table applies nothing - the value changes when the caller's rows do.

   ADR-0036: a click on a cell that edits opens its editor. `editMode="row"`
   opens every cell of the row that edits as one **Row draft**, reported only
   when it is saved; a new row is always one. An edit of one cell is a draft
   of one column - the same state, the same save. */

import { createContext, useContext, useEffect, useLayoutEffect, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import { Checkbox, DatePicker, DateTimePicker, FormField, Input, NumberInput, Popover, Select, VisuallyHidden, announce, useFormats } from "@umriss-ui/core";
import type { Wording } from "@umriss-ui/core";
import { allDays } from "./model/day";
import type { ColumnEntry, Registry } from "./registry";
import { occurringValues } from "./columnFilter";
import { isAbsent, isBlank } from "./values";
import { warnOnce } from "./dev";
import { scrollToRow } from "./reach";
import { lineIndex, placeOf } from "./model/gridWalk";
import type { GridLine, GridPosition } from "./model/gridWalk";
import { NEW_LINE, useGridState } from "./gridState";
import type { Active, Editing, GridHandle, GridState } from "./gridState";
import { editingActions, same } from "./gridEditing";
import type { GridInput } from "./gridEditing";
import { FOCUSABLE, GROUP_LINE, cellsOf, enterMove, focusCell, onBlur, onClick, onFocus, onKeyDown } from "./gridKeys";
import { cx } from "./cx";
import styles from "./Table.module.css";

export { NEW_LINE, useGridState };
export type { Editing, GridHandle, GridInput, GridState };

/** The frame's handlers for a table in grid mode. Not a hook: they close over
    this render's lines, and the frame calls them after its early return. */
export function gridHandlers(input: GridInput) {
  const { grid, rowKey, hasRow, onRowDelete } = input;
  const actions = editingActions(input);
  const { save, discard, setDraft, editable, addRow, away, drop } = actions;
  /* `down`: the table to go one row down in once the edit is saved - a choice by Enter in a picker's panel. */
  const commit = (column: string, value: unknown, down?: { table: HTMLTableElement; step: 1 | -1 }) => {
    const at = grid.state.editing && lineIndex(input.lines).get(grid.state.editing.line);
    const move = down && at != null && enterMove(input, actions, down.table, { line: at, column: input.ids.indexOf(column) }, down.step);
    /* Once the picker has closed and handed its field the focus. */
    if (actions.commit(column, value) && move) queueMicrotask(move);
  };

  /* A Row draft whose row is off the page, or whose invalid field is in a hidden column, has nowhere to
     say anything: a line under the head does, with its Save and Discard. */
  const drafting = grid.state.editing?.row ? grid.state.editing : null;
  const gone = drafting !== null && drafting.line !== NEW_LINE && !lineIndex(input.lines).has(drafting.line) && hasRow(drafting.line);
  const why = drafting ? Object.keys(drafting.errors).find((id) => gone || !input.ids.includes(id)) : undefined;
  const note = drafting && (gone || why !== undefined) ? { message: why === undefined ? null : `${input.columnById(why)?.spec.label}: ${drafting.errors[why]}` } : null;

  const context: Omit<GridContextValue, "hook" | "wording"> = {
    note,
    editing: grid.state.editing,
    setDraft,
    commit,
    save: () => void save(),
    discard,
    remove: onRowDelete && ((row: unknown) => onRowDelete({ rowKey: rowKey(row), row })),
  };
  /* A click outside the grid ends an edit of one cell as a click on another
     cell does - reported where it validates, left open with its message where
     not; the focus stays where the click put it (ADR-0036). A Row draft stays
     open: it is saved on purpose, not by a click elsewhere on the page. */
  const editing = grid.state.editing;
  const outside = editing && !editing.row ? () => void save({}, false) : undefined;
  /* The edited row left the lines. Removed, its draft goes with it, unreported. Moved off the page, a
     cell's edit ends as on leaving the cell; a Row draft stays with its row until it is seen again. */
  const removed = editing !== null && away() && !hasRow(editing.line);
  const settle = removed ? drop : editing && !editing.row && away() ? () => void save({}, false) : undefined;

  return {
    note,
    onKeyDown: (event: Parameters<typeof onKeyDown>[2]) => onKeyDown(input, actions, event),
    onClick: (event: Parameters<typeof onClick>[2]) => onClick(input, actions, event),
    onFocus: (event: Parameters<typeof onFocus>[2]) => onFocus(input, actions, event),
    onBlur: (event: Parameters<typeof onBlur>[1]) => onBlur(input, event),
    context,
    editable,
    addRow,
    outside,
    settle,
    /* A Row draft is left only by saving or discarding it, by paging too. */
    hold: editing?.row ? actions.refuse : undefined,
  };
}

/* --- What a cell reads ------------------------------------------------------------ */

export interface GridContextValue {
  editing: Editing | null;
  setDraft: (column: string, draft: unknown, touch?: boolean) => void;
  /** Ends the edit with this value for the column: reported where it validates. */
  commit: (column: string, value: unknown, down?: { table: HTMLTableElement; step: 1 | -1 }) => void;
  /** A Row draft's buttons. */
  save: () => void;
  discard: () => void;
  /** What the line under the head says while the Row draft cannot say it beside its row; `message`
      null for the plain "save or discard". */
  note: { message: string | null } | null;
  /** Reports a confirmed delete, where the table has `onRowDelete`. */
  remove: ((row: unknown) => void) | undefined;
  hook: { rows: readonly unknown[]; admitted: readonly unknown[] };
  wording: Wording;
}

export const GridContext = /* @__PURE__ */ createContext<GridContextValue | null>(null);

/** The editor of a cell, when this cell is open - the one edited, or one of
    a Row draft's. */
export function useCellEditor(line: string, columnId: string): GridContextValue | null {
  const grid = useContext(GridContext);
  const editing = grid?.editing;
  return editing && editing.line === line && columnId in editing.drafts ? grid : null;
}

/* --- The DOM: which cell is the tab stop ------------------------------------------ */

const SAVED = "data-grid-tabindex";

/** Takes an element inside a cell out of the tab order, or gives it back the
    tab stop it had - noted on the element, so that nothing a presentation
    set is lost. */
function quiet(element: HTMLElement, out: boolean) {
  if (out && !element.hasAttribute(SAVED)) {
    element.setAttribute(SAVED, element.getAttribute("tabindex") ?? "");
    element.tabIndex = -1;
  } else if (!out && element.hasAttribute(SAVED)) {
    const was = element.getAttribute(SAVED)!;
    if (was === "") element.removeAttribute("tabindex");
    else element.setAttribute("tabindex", was);
    element.removeAttribute(SAVED);
  }
}

/** Writes the tab stop onto the Active cell and takes every cell's own
    controls out of the tab order - after every render, since a virtual window
    renders new rows as it scrolls. A component and not a hook of the frame's:
    what it needs is known only after the frame's early return. */
export function GridFocus({
  table: tableRef,
  grid,
  lines,
  ids,
  editable,
  outside,
  settle,
  hold,
  note,
  registry,
}: {
  /** The words of the line under the head, while there is one. */
  note?: string;
  registry: Registry;
  /** While a Row draft is open: what a step of the pager does instead of paging. */
  hold?: () => void;
  table: RefObject<HTMLTableElement | null>;
  grid: GridHandle;
  lines: readonly GridLine[];
  ids: readonly string[];
  /** In a grid that edits: whether the cell at a position does. Every other
      cell of its body and foot is `aria-readonly`. */
  editable?: (p: GridPosition) => boolean;
  /** While a cell's edit is open: what a click outside the grid does. */
  outside?: () => void;
  /** Where the row of an edit left the lines: ends the edit. */
  settle?: () => void;
}) {
  /* A click outside the grid - not in it, and not in a panel one of its
     controls opened (a day's calendar names its panel by `aria-controls`). */
  const outsideRef = useRef(outside);
  useLayoutEffect(() => {
    outsideRef.current = outside;
  });
  const listening = outside !== undefined;
  useEffect(() => {
    const table = tableRef.current;
    if (!listening || !table) return;
    const onMouseDown = (event: MouseEvent) => {
      for (let node = event.target instanceof Element ? event.target : null; node; node = node.parentElement) {
        if (node === table || (node.id && table.querySelector(`[aria-controls="${CSS.escape(node.id)}"]`))) return;
      }
      outsideRef.current?.();
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [listening, tableRef]);

  /* A refusal stands beside the draft's buttons. Where they are not on the screen, the line under the head
     holds the words, and they are said on every attempt. */
  const { editing } = grid.state;
  useEffect(() => {
    if (editing?.refused && note !== undefined) announce(note, tableRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per attempt, each a new state of the edit
  }, [editing]);

  useLayoutEffect(() => {
    registry.setPageHold(hold ?? null);
    return () => {
      registry.setPageHold(null);
    };
  }, [registry, hold]);

  useLayoutEffect(() => {
    const table = tableRef.current;
    if (!table) return;
    settle?.();
    const { active, widget, editing } = grid.state;
    const at = resolve(active, lines, ids);
    const key = lines[at.line]?.key;
    const indexOf = lineIndex(lines);
    let stop: HTMLTableCellElement | null = null;
    let fallback: HTMLTableCellElement | null = null;
    /* ponytail: every cell and every control in them, after every render -
       a few hundred in a virtual window, all of them in a long table without
       one; a pass over the changed lines only is the upgrade if it shows. */
    for (const row of Array.from(table.querySelectorAll<HTMLTableRowElement>("tr[data-grid-line]"))) {
      const line = row.dataset.gridLine!;
      /* The column groups' row is reached by arrows from the head; it holds no
         tab stop, and its blank cells are no cells to stand on. */
      if (line === GROUP_LINE) {
        for (const { cell } of cellsOf(row)) if (!cell.hasAttribute("data-blank")) cell.tabIndex = -1;
        continue;
      }
      const cells = cellsOf(row);
      for (const { cell, start, end } of cells) {
        const covers = (at.column >= start && at.column < end) || (cell === cells.at(-1)!.cell && at.column >= end);
        if (covers && line === key) stop = cell;
        if (covers && fallback === null && line !== "head") fallback = cell;
        cell.tabIndex = -1;
        if (editable && line !== "head" && !editable({ line: indexOf.get(line) ?? -1, column: start })) cell.setAttribute("aria-readonly", "true");
        else cell.removeAttribute("aria-readonly");
        /* A Row draft's cells are open all of them: Tab walks its editors and
           its buttons as in a form. */
        const open = (editing?.row === true && editing.line === line) || (cell === stop && (widget || (editing !== null && editing.line === line)));
        for (const element of Array.from(cell.querySelectorAll<HTMLElement>(FOCUSABLE))) quiet(element, !open);
      }
    }
    /* The Active cell's line not rendered - a virtual window scrolled away
       from it: the tab stop stands in the window, in the same column, and
       whoever tabs in starts there. */
    const target = stop ?? fallback ?? table.querySelector<HTMLTableCellElement>("tr[data-grid-line]:not([data-head-group]) > *");
    /* A Row draft's fields are its stops; its cell as one more would stand
       between them on the way back. */
    if (target && !(editing?.row && target.parentElement?.dataset.gridLine === editing.line)) target.tabIndex = 0;
    if (stop && key === active?.line) grid.focus.stands(at.line);
    const wish = grid.focus.take(stop !== null);
    if (wish === "editor" || wish === "open") {
      const field = (stop as HTMLTableCellElement | null)?.querySelector<HTMLElement>("input, select, textarea, button");
      /* The cell first, whole: the editor picks its side by the room beside a cell in view. */
      stop?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      field?.focus();
      /* A sign typed on a number goes in as if typed there, for the field to read. */
      const typed = grid.focus.takeTyped();
      if (typed !== null && field instanceof HTMLInputElement) {
        /* Once this commit is done, before the next key: an event raised inside it is not heard. */
        queueMicrotask(() => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, typed);
          field.dispatchEvent(new Event("input", { bubbles: true }));
        });
      }
      /* A click that opens the editor puts the caret where it was; a key leaves it at the end. */
      if (field instanceof HTMLInputElement && field.type === "text") {
        const at = wish === "open" && grid.focus.clickedAt !== null ? caretAt(field.value, grid.focus.clickedAt) : field.value.length;
        field.setSelectionRange(at, at);
      }
      /* Clicked open, a select shows its list and a day its calendar at once:
         the click was the choice to edit (ADR-0036). The picker needs the
         click's activation, which the frame after it still has. */
      if (wish === "open" && field instanceof HTMLSelectElement) {
        try {
          field.showPicker();
        } catch {
          /* Not in every browser: the select stays focused, one more click opens it. */
        }
      } else if (wish === "open" && (field instanceof HTMLButtonElement || (field instanceof HTMLInputElement && field.type === "checkbox"))) field.click();
    } else if (wish === "cell") focusCell(stop);
    /* The cell the focus stood in left the document - its row scrolled out of
       a virtual window, or was removed: the focus goes to the cell now at its
       place, in view, not to the body. */
    const rested = grid.focus.resting !== null && !grid.focus.resting.isConnected;
    if (grid.focus.lost() && document.activeElement === document.body) {
      /* Its row is still among the lines but stands at another index: the
         order changed under the focus. The focus follows the row by its key -
         scrolled into view, the sticky head kept clear - not the cell now at
         its old place, and into its editor where that is open. A row scrolled
         away stays at its index and is not chased; nor is one the focus only
         rested on, which stands for another. */
      const now = active ? indexOf.get(active.line) : undefined;
      const moved = now !== undefined && now !== grid.focus.heldAt ? lines[now]!.row : undefined;
      if (!rested && moved !== undefined && registry.hook) {
        if (scrollToRow(registry, registry.hook.rowKey(moved), active!.column)) return;
      }
      const there = rested ? lines[grid.focus.heldAt]?.key : undefined;
      const row = there === undefined ? undefined : Array.from(table.querySelectorAll<HTMLTableRowElement>("tr[data-grid-line]")).find((r) => r.dataset.gridLine === there);
      const cell = (row && cellsOf(row).find((c) => at.column >= c.start && at.column < c.end)?.cell) ?? target;
      if (cell) grid.focus.restOn(cell);
    }
  });
  return null;
}

/** The Active cell as a position over the lines; before any, the first
    cell of the body. */
function resolve(active: Active | null, lines: readonly GridLine[], ids: readonly string[]): GridPosition {
  if (!active) return { line: Math.min(1, lines.length - 1), column: 0 };
  return {
    line: lineIndex(lines).get(active.line) ?? Math.max(0, Math.min(lines.length - 1, active.lineIndex)),
    column: placeOf(ids, active.column, active.columnIndex),
  };
}

/* --- The editor ------------------------------------------------------------------- */

/** The place in a field's text behind as many of its characters as stand, in their order, in the
    cell's text before the click: a unit, a group separator or a padding zero is passed over. The end
    where the cell's text holds none of them. */
function caretAt(value: string, { before, text }: { before: string; text: string }): number {
  const found = (shown: string) => {
    let at = 0;
    /* The cell writes a minus sign, the field a hyphen. */
    for (const char of shown.replace(/\u2212/g, "-")) if (char === value[at]) at++;
    return at;
  };
  return found(text) === 0 ? value.length : found(before);
}

/** Where the value does not fit the cell, the editor grows over its neighbour
    to the width the value needs - towards the end, or towards the start where
    the frame or a pinned block ends there. The row does not move. `grow` false
    gives the editor the cell's width back. */
function widen(editor: HTMLElement, grow: boolean) {
  const { style } = editor;
  style.width = style.left = style.right = "";
  editor.removeAttribute("data-wide");
  const control = editor.querySelector<HTMLElement>("input:not([type='checkbox']), select, button[aria-haspopup]");
  const scroller = editor.closest("table")?.parentElement;
  if (!grow || !control || !scroller) return;
  const cell = editor.offsetWidth;
  let need = cell + control.scrollWidth - control.clientWidth;
  /* A field squeezed to nothing says only part of what it misses: asked again at the width it asked for. */
  for (let i = 0; i < 2 && control instanceof HTMLInputElement && need > cell; i++) {
    style.width = `${need}px`;
    need += control.scrollWidth - control.clientWidth;
    style.width = "";
  }
  if (!(control instanceof HTMLInputElement)) {
    /* A select and a day's button say their width as content. */
    style.width = "max-content";
    need = editor.offsetWidth;
    style.width = "";
  }
  if (need <= cell) return;
  /* One px more: the widths are whole, the text is not. */
  style.width = `${need + 1}px`;
  style.right = "auto";
  editor.setAttribute("data-wide", "");
  const end = scroller.getBoundingClientRect().right - (parseFloat(scroller.style.scrollPaddingRight) || 0);
  if (editor.getBoundingClientRect().right > end) {
    style.left = "auto";
    style.right = "0";
  }
}

/** The editor in a cell: the core field for its kind, or the column's own,
    inside a `FormField` whose error is the message of a draft that did not
    validate. Its name says what is edited, for which row.

    It lies over the cell at the cell's size, and the message hangs beneath
    it in a popover: nothing in the table shifts while a cell is edited.
    The field's description stays the `FormField`'s
    message, out of sight; the popover is its picture. */
export function CellEditor({ entry, row, rowName, grid }: { entry: ColumnEntry; row: unknown; rowName: string; grid: GridContextValue }) {
  const formats = useFormats();
  const anchor = useRef<HTMLDivElement>(null);
  /* The Enter last pressed in a picker's panel, which lies in a portal: its events reach here through
     React, not through the DOM. */
  const enterInPanel = useRef<1 | -1 | null>(null);
  const { spec } = entry;
  const editing = grid.editing!;
  const id = spec.id;
  const draft = editing.drafts[id];
  const error = editing.errors[id] ?? null;
  const setDraft = (value: unknown) => grid.setDraft(id, value);
  /* A change the date-time picker has not handed on yet - a day picked, a time typed: a click elsewhere
     reports it, as it does a text. None, or the value the row had, leaves the field untouched. */
  const pickerDraft = (date: Date | null) => {
    const opened = entry.read(editing.line === NEW_LINE ? editing.fresh : editing.source) ?? null;
    if (date === null || same(date, opened)) grid.setDraft(id, opened, false);
    else grid.setDraft(id, date);
  };
  const label = grid.wording.editCell(spec.label, rowName);
  /* The message is drawn in a popover hidden from a screen reader; this says it, again on every refused Enter. */
  const errors = editing.errors;
  useEffect(() => {
    if (errors[id] !== undefined) announce(errors[id], anchor.current);
  }, [errors, id]);
  /* A new draft is a new width; a column's own editor keeps the cell's. Asked again on focus, which may
     have scrolled the cell: the side with room is another then. */
  /* In a Row draft the field with the focus alone grows: all of them at once would cover one another. */
  const fit = (focused = anchor.current!.contains(document.activeElement)) => {
    if (typeof spec.edit !== "function") widen(anchor.current!, !editing.row || focused);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `fit` reads what the list names
  useLayoutEffect(() => fit(), [spec.edit, draft]);
  let field: ReactNode;
  if (typeof spec.edit === "function") {
    field = (spec.edit as (editor: unknown) => ReactNode)({
      value: draft,
      onChange: setDraft,
      commit: (value?: unknown) => grid.commit(id, value === undefined ? draft : value),
      row,
      invalid: error !== null,
      label,
    });
  } else if (spec.edit === "number") {
    /* A text the field cannot read is no number and no emptying: nothing of it is reported. An emptied field
       is a change even where the draft was empty before: a typed sign opens the editor on no number. */
    const unread = () => anchor.current!.querySelector("input")!.value.trim() !== "";
    field = (
      <NumberInput
        size="sm"
        value={typeof draft === "number" ? draft : null}
        onValueChange={(value) => grid.setDraft(id, value, value === null ? !unread() : undefined)}
        // The field empties a sign left alone, and it was null while it stood: that emptying is told here.
        onBlur={(event) => editing.row && /^[+\-\u2212]$/.test(event.target.value.trim()) && grid.setDraft(id, null, true)}
      />
    );
  } else if (spec.edit === "boolean") {
    /* A toggle is a decision: it commits - in a Row draft it is one of the row's, saved with it. */
    field = <Checkbox checked={draft === true} onCheckedChange={(checked) => (editing.row ? setDraft(checked) : grid.commit(id, checked))} />;
  } else if (spec.edit === "date" || spec.edit === "dateTime") {
    /* A day picked is a decision: it commits, as Enter does in a text - in a
       Row draft it is one of the row's, saved with it. A "date" editor over
       values that carry a time of day is the date-time one: the day alone
       would write midnight over the time. */
    const format = spec.format;
    const withTime = spec.edit === "dateTime" || (format !== undefined ? format !== "date" : !allDays(grid.hook.rows.map(entry.read), formats.timeZone));
    const done = (date: Date | null) => {
      if (editing.row) return setDraft(date);
      const step = enterInPanel.current;
      grid.commit(id, date, step === null ? undefined : { table: anchor.current!.closest("table")!, step });
    };
    field = withTime ? (
      <DateTimePicker size="sm" withSeconds={typeof format === "string" && format.endsWith("Seconds")} value={draft instanceof Date ? draft : null} onValueChange={done} onDraftChange={pickerDraft} />
    ) : (
      <DatePicker size="sm" value={draft instanceof Date ? draft : null} onValueChange={done} />
    );
  } else if (spec.edit === "select") {
    let options: readonly unknown[] = spec.editOptions ?? occurringValues(grid.hook.admitted, entry.read, formats).values;
    if (!Array.isArray(options)) {
      warnOnce(`edit-options:${id}`, `\`editOptions\` of the column "${id}" is not an array; the cell offers no choice and edits nothing.`);
      options = [];
    }
    const index = options.findIndex((o) => same(o, draft));
    field = (
      <Select size="sm" value={index < 0 ? "" : String(index)} onChange={(event) => setDraft(options[Number(event.target.value)])}>
        {index < 0 && <option value="" />}
        {options.map((option, i) => (
          <option key={i} value={i}>
            {option instanceof Date ? formats.date(option) : isBlank(option) ? grid.wording.blankValue : String(option)}
          </option>
        ))}
      </Select>
    );
  } else {
    field = <Input size="sm" value={isAbsent(draft) ? "" : String(draft)} onChange={(event) => setDraft(event.target.value)} />;
  }
  return (
    <div
      ref={anchor}
      onKeyDownCapture={(event) => {
        const inPanel = !event.currentTarget.contains(event.target as Node);
        enterInPanel.current = inPanel && event.key === "Enter" ? (event.shiftKey ? -1 : 1) : null;
      }}
      onPointerDownCapture={() => (enterInPanel.current = null)}
      onFocus={() => fit(true)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && fit(false)}
      className={cx(styles.editor, typeof spec.edit !== "function" && styles.sidedEditor)}>
      <FormField className={styles.editorField} label={<VisuallyHidden>{label}</VisuallyHidden>} error={error ?? undefined}>
        {field}
      </FormField>
      {/* Held open while the draft does not validate: an outside click or
          Escape does not take the message away - Escape cancels the edit. */}
      <Popover open={error !== null} onOpenChange={() => undefined} anchorRef={anchor} role="none" restoreFocus={false} offset={4} className={styles.editorMessage}>
        <span aria-hidden="true">{error}</span>
      </Popover>
    </div>
  );
}
