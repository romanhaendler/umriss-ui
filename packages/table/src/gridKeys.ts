/* The grid's events on the <table>: the keys, the click, the focus and the
   blur, and the DOM reading they and `GridFocus` share (a cell and its place).
   They walk the Active cell and call the edit paths of `gridEditing.ts`. */

import type { FocusEvent as ReactFocusEvent, KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent } from "react";
import { lineIndex, nextCell, stepGrid } from "./model/gridWalk";
import type { GridMove, GridPosition } from "./model/gridWalk";
import { NEW_LINE } from "./gridState";
import type { Active } from "./gridState";
import { settled } from "./gridEditing";
import type { EditingActions, GridInput } from "./gridEditing";

/** The key of the column groups' row: reached by ArrowUp from the head, but
    not one of the lines the walk counts. */
export const GROUP_LINE = "head-group";

export const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]';

/** The cells of a line, with the column each begins at. */
export function cellsOf(row: HTMLTableRowElement): { cell: HTMLTableCellElement; start: number; end: number }[] {
  let start = 0;
  return Array.from(row.cells).map((cell) => {
    const entry = { cell, start, end: start + cell.colSpan };
    start = entry.end;
    return entry;
  });
}

type Place = { cell: HTMLTableCellElement; line: string; column: number; end: number };

/** The cell a key or a focus happened in, and its place: its line's key and
    the column it begins at. Null outside this grid - a popover's panel is in
    a portal, and a key there is the panel's. */
function placeOfCell(table: HTMLTableElement, target: EventTarget | null): Place | null {
  if (!(target instanceof Element)) return null;
  const cell = target.closest<HTMLTableCellElement>("td, th");
  const row = cell?.parentElement as HTMLTableRowElement | undefined;
  const line = row?.dataset.gridLine;
  if (!cell || !row || line === undefined || row.closest("table") !== table) return null;
  const { start, end } = cellsOf(row).find((c) => c.cell === cell)!;
  return { cell, line, column: start, end };
}

/** The cell of the column groups' row over a column: the one covering it, or
    - over a blank - the nearest group's. */
function groupCell(row: HTMLTableRowElement, column: number): HTMLTableCellElement | undefined {
  const cells = cellsOf(row).filter((c) => !c.cell.hasAttribute("data-blank"));
  const distance = (c: { start: number; end: number }) => (column < c.start ? c.start - column : column >= c.end ? column - c.end + 1 : 0);
  return cells.reduce<(typeof cells)[number] | undefined>((best, c) => (!best || distance(c) < distance(best) ? c : best), undefined)?.cell;
}

/** Focuses a cell and brings it into view whole: `focus` alone leaves a cell
    that shows in part where it is - half under a pinned column. */
export function focusCell(cell: HTMLElement | null | undefined) {
  cell?.focus();
  cell?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}

/** Focuses a cell of the head, brought into view sideways only: the head
    sticks, and scrolled to in height it sat in the scroll padding kept for
    it, and the body jumped up beneath it. */
function focusHead(table: HTMLTableElement, cell: HTMLTableCellElement | undefined) {
  const area = table.parentElement;
  const top = area?.scrollTop ?? 0;
  /* `focus` alone leaves a cell that shows in part where it is. */
  cell?.focus({ preventScroll: true });
  cell?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  if (area && area.scrollTop !== top) area.scrollTop = top;
}

/** A key in the column groups' row: arrows along its groups, down to the head. */
function onGroupKey(input: GridInput, table: HTMLTableElement, place: Place, event: ReactKeyboardEvent<HTMLTableElement>) {
  const groups = cellsOf(place.cell.parentElement as HTMLTableRowElement).filter((c) => !c.cell.hasAttribute("data-blank"));
  const i = groups.findIndex((c) => c.cell === place.cell);
  const to = { ArrowLeft: groups[i - 1], ArrowRight: groups[i + 1], Home: groups[0], End: groups.at(-1) }[event.key];
  if (event.key === "ArrowDown") moveTo(input, table, { line: 0, column: place.column });
  else if (!to && !(event.key in MOVES) && event.key !== " ") return;
  else focusHead(table, to?.cell);
  event.preventDefault();
}

const MOVES: Readonly<Record<string, GridMove>> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  Home: "lineStart",
  End: "lineEnd",
  PageUp: "pageUp",
  PageDown: "pageDown",
};

/** How many lines PageUp and PageDown jump: as many as the scroll area shows
    - or the window, where the table grows with its rows. */
function pageOf(cell: HTMLElement, table: HTMLTableElement): number {
  const height = cell.parentElement?.getBoundingClientRect().height ?? 0;
  const scroller = table.parentElement;
  const view = Math.min(scroller?.clientHeight || window.innerHeight, window.innerHeight);
  return height > 0 ? Math.max(1, Math.floor(view / height) - 1) : 10;
}

/** The column a key starts from in this cell: the walk's goal where the
    Active cell stands here and the cell spans it, else the cell's first. */
function goalIn(place: Place, active: Active | null): number {
  return active && active.line === place.line && active.columnIndex >= place.column && active.columnIndex < place.end
    ? active.columnIndex
    : place.column;
}

/** The Active cell moves here: focused where it stands, otherwise brought
    into the virtual window and focused once it is rendered. */
function moveTo({ grid, lines, ids, virtual }: GridInput, table: HTMLTableElement, p: GridPosition) {
  const line = lines[p.line];
  if (!line) return;
  /* The column stays the walk's goal, not the start of the cell that covers
     it: down through a spanning label, on down again, the walk is back in
     the column it came from. */
  grid.setState((s) => ({ ...s, widget: false, active: { line: line.key, column: ids[p.column] ?? "", lineIndex: p.line, columnIndex: p.column } }));
  const row = Array.from(table.querySelectorAll<HTMLTableRowElement>("tr[data-grid-line]")).find((r) => r.dataset.gridLine === line.key);
  const cell = row ? cellsOf(row).find((c) => p.column >= c.start && p.column < c.end)?.cell : undefined;
  /* A head that does not stick is scrolled to by taking the area to its top. */
  if (line.key === "head") {
    if (virtual) virtual.showRow(0);
    else if (table.parentElement) table.parentElement.scrollTop = 0;
  }
  if (cell && line.key === "head") focusHead(table, cell);
  else if (cell) focusCell(cell);
  else {
    grid.focus.want("cell");
    if (virtual && line.at >= 0) virtual.showRow(line.at);
  }
}

/** Enter's way down from an editor (`step` -1: up), to the next cell that edits. Asked before the
    edit is saved: a report that re-sorts does not change where Enter goes. Returns the move. */
export function enterMove(input: GridInput, { editable }: EditingActions, table: HTMLTableElement, here: GridPosition, step: 1 | -1) {
  let line = here.line + step;
  while (input.lines[line] && !editable({ line, column: here.column })) line += step;
  return () => {
    if (!input.lines[line]) return;
    moveTo(input, table, { line, column: here.column });
    /* The focus just moved withdrew the wish: the cell is asked for again, where its row is by the next render. */
    input.grid.focus.want("cell");
  };
}

/* The handlers stand on the <table>: the element they are heard on is the grid. */
export function onKeyDown(input: GridInput, actions: EditingActions, event: ReactKeyboardEvent<HTMLTableElement>) {
  const { grid, lines, ids, columnById, select, report } = input;
  const { rowAt, editable, startEdit, clear, save, discard } = actions;
  const editing = grid.state.editing;
  const table = event.currentTarget;
  if (event.defaultPrevented) return;
  const place = placeOfCell(table, event.target);
  if (!place) return;
  /* The focus stands in for a cell that is gone: what was being typed there goes nowhere. */
  if (grid.focus.resting === place.cell) {
    if (event.key in MOVES) grid.focus.resting = null;
    else if (event.key !== "Tab" && event.key !== "Escape") {
      /* Only what would type or act on the row is kept from the browser: F5, F12 and its shortcuts are its own. */
      const acts = event.ctrlKey || event.metaKey ? event.key.toLowerCase() === "a" : event.key.length === 1 || ["Enter", "F2", "Delete", "Backspace"].includes(event.key);
      if (acts) event.preventDefault();
      return;
    }
  }
  if (place.line === GROUP_LINE) {
    if (event.target === place.cell && !event.ctrlKey && !event.metaKey && !event.altKey) onGroupKey(input, table, place, event);
    return;
  }
  const here: GridPosition = { line: (lineIndex(lines).get(place.line) ?? -1), column: goalIn(place, grid.state.active) };
  if (here.line < 0) return;

  /* In a Row draft: Enter saves it, Escape discards it, and Tab walks its
     fields as the browser does - a button keeps its Enter. */
  if (editing?.row && editing.line === place.line) {
    if (event.key === "Escape") {
      event.preventDefault();
      discard();
    } else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      save();
    }
    return;
  }

  /* In the editor: Enter commits and goes one row down (Shift: up), Escape
     cancels, Tab commits and moves on to the next cell that edits. A button in an editor - the date picker's
     trigger - keeps its Enter. */
  if (editing && editing.line === place.line && editing.column === ids[place.column]) {
    if (event.key === "Escape") {
      event.preventDefault();
      discard();
    } else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      const move = enterMove(input, actions, table, here, event.shiftKey ? -1 : 1);
      if (save()) move();
    } else if (event.key === "Tab") {
      const next = nextCell(lines, here, event.shiftKey, editable);
      /* Past the last cell that edits, Tab leaves the grid as it would
         anywhere else - once the draft is reported. */
      const done = save();
      if (next || !done) event.preventDefault();
      if (!done) return;
      if (next) startEdit(next);
      else grid.focus.want(null);
    }
    return;
  }

  /* Among the cell's own controls: Escape and F2 go back to the cell. */
  if (event.target !== place.cell) {
    if (event.key === "Escape" || event.key === "F2") {
      event.preventDefault();
      grid.setState((s) => ({ ...s, widget: false }));
      focusCell(place.cell);
    }
    return;
  }

  /* A sign that needs AltGr (Windows reports Ctrl+Alt) or, on a Mac, Option is typing, not a shortcut. */
  const composed =
    event.key.length === 1 &&
    (event.getModifierState("AltGraph") || (event.altKey && !event.ctrlKey && !event.metaKey && /Mac|iP(hone|ad)/.test(navigator.platform)));
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "a") {
    if (input.selectAll) {
      event.preventDefault();
      input.selectAll();
    }
    return;
  }
  if (event.altKey && !composed) return;
  /* Ctrl with Home and End, and on a Mac Cmd with those and the arrows, go to
     the grid's edges. */
  const edge: Record<string, GridMove> = { Home: "first", End: "last", ...(event.metaKey && { ArrowUp: "first", ArrowDown: "last", ArrowLeft: "lineStart", ArrowRight: "lineEnd" }) };
  const move = event.ctrlKey || event.metaKey ? edge[event.key] : MOVES[event.key];
  if (move) {
    event.preventDefault();
    const up = (move === "up" || move === "pageUp") && here.line === 0;
    const group = up ? table.querySelector<HTMLTableRowElement>(`tr[data-grid-line="${GROUP_LINE}"]`) : null;
    if (group) focusHead(table, groupCell(group, here.column));
    else moveTo(input, table, stepGrid(lines, here, move, pageOf(place.cell, table)));
    return;
  }
  if ((event.ctrlKey || event.metaKey) && !composed) return;
  if ((event.key === "Delete" || event.key === "Backspace") && editable(here)) {
    event.preventDefault();
    /* A key held down reports once. */
    if (!event.repeat) clear(here);
    return;
  }
  /* Space selects the row, as in AG Grid and MUI - the key its checkbox
     answers to, from any of its cells. Without a selection it does
     nothing, and never starts an edit: it would open editors on the way
     down the page. */
  if (event.key === " ") {
    /* On a head cell the browser would scroll the area, and nothing is asked. */
    if (place.line === "head") event.preventDefault();
    const at = rowAt(here);
    if (select && at && place.line !== NEW_LINE) {
      event.preventDefault();
      select(at.row, event.shiftKey);
    }
    return;
  }
  if (event.key === "Enter" || event.key === "F2") {
    /* In the header of a row with an address, Enter goes to the cell's controls
       - the link, on a branch its fold and with Tab the link - and F2 edits. */
    const toControls = event.key === "Enter" && place.cell.matches('tr[data-link] > th[scope="row"]');
    if (!toControls && editable(here)) {
      event.preventDefault();
      startEdit(here);
      return;
    }
    const first = place.cell.querySelector<HTMLElement>(FOCUSABLE);
    if (first) {
      event.preventDefault();
      grid.setState((s) => ({ ...s, widget: true }));
      first.focus();
      return;
    }
    /* Enter alone: F2 is the key of editing and of controls. */
    const at = rowAt(here);
    if (event.key === "Enter" && report && at && place.line !== NEW_LINE) {
      event.preventDefault();
      report(at.row);
    }
    return;
  }
  /* Typing starts an edit, as in a spreadsheet: a text with what was typed, a
     number with a digit typed, or empty with a sign or separator for the field
     to read; a letter opens nothing on a number. Any other editor opens on the
     value as it stands - a select or a day has no first letter to take. */
  if (event.key.length === 1 && editable(here)) {
    const kind = columnById(ids[place.column] ?? "")?.spec.edit;
    event.preventDefault();
    if (kind !== "number") startEdit(here, kind === "text" ? event.key : undefined);
    else if (/\d/.test(event.key)) startEdit(here, Number(event.key));
    /* A plus says nothing the digits do not: the editor opens empty without it. */
    else if ("-+.,\u2212".includes(event.key)) startEdit(here, undefined, false, event.key === "+" ? "" : event.key);
  }
}

/** The cell's text, and as much of it as stands before the point clicked. Null where the browser
    does not say which character that is. */
function clickedText(cell: HTMLElement, x: number, y: number) {
  const doc = document as { caretPositionFromPoint?: Document["caretPositionFromPoint"]; caretRangeFromPoint?: Document["caretRangeFromPoint"] };
  const position = doc.caretPositionFromPoint?.(x, y);
  const range = position ? null : doc.caretRangeFromPoint?.(x, y);
  const node = position?.offsetNode ?? range?.startContainer;
  if (!node || !cell.contains(node)) return null;
  const before = document.createRange();
  before.setStart(cell, 0);
  before.setEnd(node, position?.offset ?? range!.startOffset);
  return { before: before.toString(), text: cell.textContent ?? "" };
}

/* A click on a cell that edits opens its editor (ADR-0036) - a click on
   the cell itself, not on a control a presentation put into it. The focus
   the click brought has already run: an edit it could not end is still
   open, and this click opens nothing. */
export function onClick({ grid, lines }: GridInput, { editable, startEdit, away, save, refuse }: EditingActions, event: ReactMouseEvent<HTMLTableElement>) {
  const rested = grid.focus.resting;
  grid.focus.resting = null;
  const editing = grid.state.editing;
  /* A click on the resting cell brings no focus: a draft still open answers it here. */
  if (editing && !settled.has(editing) && rested?.contains(event.target as Node)) {
    if (editing.row) refuse();
    else save();
    return;
  }
  /* A Row draft that is off the page says why no other cell opens. */
  if (event.button !== 0 || (editing && !(editing.row && away()))) return;
  const place = placeOfCell(event.currentTarget, event.target);
  if (!place || (event.target as Element).closest(FOCUSABLE) !== place.cell) return;
  const here: GridPosition = { line: lines.findIndex((l) => l.key === place.line), column: place.column };
  if (here.line < 0 || !editable(here)) return;
  /* A click without a pointer (`detail` 0) points at no place in the value. */
  grid.focus.clickedAt = event.detail > 0 ? clickedText(place.cell, event.clientX, event.clientY) : null;
  startEdit(here, undefined, true);
}

/* A focus in the grid - by key, by click, by Tab - makes its cell the
   Active one; a focus inside a cell is among its controls. An edit the
   focus left for another cell ends where it validates and is reported; one
   that does not keeps the editor, and the focus goes back to it with its
   message - a draft is never dropped without a word. A Row draft is not
   left by a focus at all. */
export function onFocus({ grid, lines, ids }: GridInput, { save, refuse, away }: EditingActions, event: ReactFocusEvent<HTMLTableElement>) {
  const editing = grid.state.editing;
  /* An edit that is over is neither refused nor reported again. */
  const over = editing !== null && settled.has(editing);
  const place = placeOfCell(event.currentTarget, event.target);
  if (!place) return;
  const line = lines.findIndex((l) => l.key === place.line);
  const column = ids[place.column] ?? "";
  /* Also where the focus is sent back below: until it is, this is the cell that may leave with it. */
  grid.focus.hold(place.cell);
  if (grid.focus.resting !== place.cell) grid.focus.resting = null;
  /* The detail under the edited row belongs to it: its fields take the focus. */
  const detail = place.line.startsWith("detail:") && lines[line - 1]?.key === editing?.line;
  /* A cell the focus is only put on asks for no scroll back to the draft. */
  const rested = grid.focus.resting === place.cell;
  if (editing?.row && !over) {
    /* Nobody left the draft where the focus was only put here, or its row is off the page. */
    if (editing.line !== place.line && !detail) {
      if (grid.focus.resting === null && !away()) return refuse();
    } else if (column in editing.drafts && column !== editing.column) grid.setState((s) => ({ ...s, editing: s.editing && { ...s.editing, column } }));
  } else if (editing && (editing.line !== place.line || editing.column !== column) && !save({}, !detail && !rested) && !detail) {
    return;
  }
  /* A field hands itself the focus as its calendar closes - behind the edit the day has just ended, whose
     wish for the cell stands. */
  if (!editing || editing.row || editing.line !== place.line || editing.column !== column) grid.focus.want(null);
  /* From the state as the key just left it: a key moves the Active cell
     and focuses it in one event, and the focus must not undo the goal. */
  grid.setState((s) => {
    const goal = goalIn(place, s.active);
    return {
      ...s,
      widget: (event.target as Element) !== place.cell,
      active: { line: place.line, column: ids[goal] ?? "", lineIndex: Math.max(0, line), columnIndex: goal },
    };
  });
}

/* Leaving the grid leaves the cell's controls as well: tabbing back in
   lands on the cell. An edit stays open - a date picker's panel lies
   outside, in a portal. */
export function onBlur({ grid }: GridInput, event: ReactFocusEvent<HTMLTableElement>) {
  if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
  /* Coming back to the resting cell is on purpose. With the window alone the focus does not leave. */
  if (document.activeElement !== event.target) grid.focus.resting = null;
  grid.setState((s) => (s.widget ? { ...s, widget: false } : s));
}
