/* Flex columns: a column with `flex` takes a share of the width the other
   columns leave. Only the layout knows what they leave, so the share is
   measured and written as the head's pixel width (a percentage or a calc()
   gives the fixed columns no room in the automatic layout). */

import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import { layoutScale } from "./pinned";
import styles from "./Table.module.css";

/** The widths of columns that share `free` pixels by their `flex`; one that
    would get less than its `min` keeps the minimum and the others share the rest. */
export function flexShares(free: number, items: readonly { flex: number; min?: number }[]): number[] {
  const out = items.map((i) => i.min ?? 0);
  let open = items.map((_, i) => i);
  let rest = free;
  for (;;) {
    const total = open.reduce((sum, i) => sum + items[i]!.flex, 0);
    // A flex of 0 takes no share (and a total of 0 would divide by it).
    if (total <= 0) return out;
    const held = open.filter((i) => (rest * items[i]!.flex) / total < out[i]!);
    if (held.length === 0 || held.length === open.length) {
      if (held.length === 0) for (const i of open) out[i] = (rest * items[i]!.flex) / total;
      return out;
    }
    for (const i of held) rest -= out[i]!;
    open = open.filter((i) => !held.includes(i));
  }
}

/** Writes the pixel width of every head that carries `data-flex`. The other
    columns are measured at their own width, the flex heads without one. */
function fitFlexHeads(table: HTMLTableElement) {
  const heads = Array.from(table.tHead?.querySelectorAll<HTMLElement>("th[data-flex]") ?? []);
  const scroller = table.parentElement;
  if (heads.length === 0 || !scroller) return;
  const before = table.style.width;
  heads.forEach((th) => (th.style.width = ""));
  table.style.width = "auto";
  const taken = (table.getBoundingClientRect().width - heads.reduce((sum, th) => sum + th.getBoundingClientRect().width, 0)) / layoutScale(table);
  table.style.width = before;
  const widths = flexShares(
    scroller.clientWidth - taken,
    heads.map((th) => ({ flex: Number(th.dataset.flex), min: parseFloat(th.style.minWidth) || 0 })),
  );
  heads.forEach((th, i) => (th.style.width = `${widths[i]}px`));
}

/** What the flex shares depend on, read from the heads' attributes (no
    layout): which columns, in which order, their declared or stored widths,
    the pins and the minimums. The widths `fitFlexHeads` writes are left out. */
function flexInputs(table: HTMLTableElement): string {
  return Array.from(table.tHead?.querySelectorAll<HTMLElement>("th[data-column]") ?? [])
    .map((th) => `${th.dataset.column}|${th.dataset.flex ?? ""}|${th.className}|${th.dataset.flex ? th.style.minWidth : th.style.cssText}`)
    .join("\n");
}

/** The same array, or one holding the same rows (a table given a fresh slice
    each render); compared only when the identity differs. */
const sameRows = (a: readonly unknown[] | undefined, b: readonly unknown[] | undefined) =>
  a === b || (a !== undefined && b !== undefined && a.length === b.length && a.every((r, i) => r === b[i]));

/** Keeps the flex heads at their share: when the columns, their widths, order
    or pins change, and when the scroll area changes its width - not after a
    render that changed none of them. The rows count too (`rows`, by identity of the array or its elements):
    the other columns' automatic widths follow their content. A scroll of a
    virtual window leaves it as it is. */
export function useFlexWidths(tableRef: RefObject<HTMLTableElement | null>, rows: readonly unknown[] | undefined) {
  const fitted = useRef<{ inputs: string; rows: readonly unknown[] | undefined } | null>(null);
  useLayoutEffect(() => {
    const table = tableRef.current;
    if (!table) return;
    const inputs = flexInputs(table);
    if (inputs === fitted.current?.inputs && sameRows(rows, fitted.current.rows)) return;
    fitted.current = { inputs, rows };
    fitFlexHeads(table);
  });
  useLayoutEffect(() => {
    const table = tableRef.current;
    const scroller = table?.parentElement;
    if (!table || !scroller || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => fitFlexHeads(table));
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [tableRef]);
}

/* "Fit to content" measures the widest cell of the column; rows with a
   different number of cells (detail rows) stay out of it. */
export function contentWidth(cell: HTMLTableCellElement): number {
  const headerRow = cell.parentElement;
  const table = cell.closest("table");
  if (!headerRow || !table) return 0;
  const index = Array.from(headerRow.children).indexOf(cell);
  const count = headerRow.children.length;
  /* Measured without the width it has now, and without the surplus a full
     width table hands its columns: a cell is never narrower than its width,
     so a widened column would only ever grow. */
  const before = { cell: cell.style.width, min: cell.style.minWidth, table: table.style.width };
  cell.style.width = "";
  cell.style.minWidth = "";
  table.style.width = "auto";
  let widest = 0;
  const released: HTMLElement[] = [];
  const cells: HTMLTableCellElement[] = [];
  for (const tableRow of Array.from(table.rows)) {
    if (tableRow.cells.length !== count || tableRow.dataset.headGroup !== undefined) continue;
    const c = tableRow.cells[index];
    if (c) cells.push(c);
  }
  /* A box of a column with a width holds that width by containment (its
     size is the declared one whatever the text); released, it measures the
     text. Every box first: while one still holds the width, the column, and
     so every cell measured, stays as wide as it was. */
  for (const c of cells) {
    const box = c.querySelector<HTMLElement>(`.${styles.value}`);
    if (box) {
      box.style.contain = "none";
      released.push(box);
    }
  }
  for (const c of cells) {
    /* A value cut at the cap is wider than its box: its whole width, and
       the cell's padding beside it. */
    const box = c.querySelector<HTMLElement>(`.${styles.value}`);
    const style = getComputedStyle(c);
    const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    /* A head's label gives way with an ellipsis: what it hides counts. */
    const label = c.querySelector<HTMLElement>(`.${styles.headLabel}`);
    const hidden = label ? label.scrollWidth - label.clientWidth : 0;
    widest = Math.max(widest, c.scrollWidth + hidden, box ? box.scrollWidth + padding : 0);
  }
  for (const box of released) box.style.contain = "";
  cell.style.width = before.cell;
  cell.style.minWidth = before.min;
  table.style.width = before.table;
  return widest;
}

/** Sets every column of the table to the width of its content; the last `flex`
    column keeps its share where its content has room in it, so that the table
    goes on filling its frame. */
export function fitAllColumns(table: HTMLTableElement | null, setWidth: (column: string, width: number) => void) {
  const heads = Array.from(table?.tHead?.querySelectorAll<HTMLTableCellElement>("th[data-column]") ?? []);
  const filling = heads.filter((th) => th.dataset.flex !== undefined).at(-1);
  const fitted = heads.map((cell) => ({ cell, widest: contentWidth(cell) })).filter((f) => f.widest > 0).map(({ cell, widest }) => ({ cell, width: Math.max(48, widest + 1) }));
  /* What the frame leaves the filling column once the others are fitted. */
  const row = Array.from(filling?.parentElement?.children ?? []) as HTMLElement[];
  const others = row.reduce((sum, th) => sum + (th === filling ? 0 : (fitted.find((f) => f.cell === th)?.width ?? th.offsetWidth)), 0);
  const share = (table?.parentElement?.clientWidth ?? 0) - others;
  for (const { cell, width } of fitted) if (cell !== filling || width > share) setWidth(cell.dataset.column!, width);
}
