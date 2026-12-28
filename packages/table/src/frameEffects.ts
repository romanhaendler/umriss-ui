/* The effects of the frame that measure or mend the rendered table: the sticky header's height, the focus after a fold, the
   widths held while loading, the development warnings and the virtual pitch.
   Each runs after every render, in the order the frame calls them. */

import type { RowKey } from "./types";
import { useEffect, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import type { VirtualRows } from "@umriss-ui/core";
import { DEV, warnOnce } from "./dev";
import type { Registry } from "./registry";
import { markStuck } from "./scrollMarks";
import { columnRow, layoutHeight, layoutScale, linePitch } from "./pinned";
import { scrollToRow, showPending } from "./reach";
import styles from "./Table.module.css";

type TableRef = RefObject<HTMLTableElement | null>;

/* Sticky group headers stand below the head and below one another; how high those
   are only the layout knows. Measured after every render - a density or a
   font changes them. */
function measureStickyHeights(table: HTMLTableElement | null, stickyHeader: boolean) {
  /* The same for a footer that stands at the bottom edge, with a sticky head or in a filled frame. */
  const foot = table?.tFoot?.rows[0]?.cells[0];
  if (foot && getComputedStyle(foot).position === "sticky") {
    table!.parentElement?.style.setProperty("scroll-padding-bottom", `${layoutHeight(table!.tFoot!)}px`);
  } else table?.parentElement?.style.removeProperty("scroll-padding-bottom");
  if (table?.parentElement && !stickyHeader) table.parentElement.style.removeProperty("scroll-padding-top");
  if (!table || !stickyHeader) return;
  const head = table.tHead ? layoutHeight(table.tHead) : 0;
  const header = table.querySelector<HTMLElement>("tr[data-line='header']");
  const headerHeight = header ? layoutHeight(header) : 0;
  table.style.setProperty("--_table-head", `${head}px`);
  /* The column row sticks under the row of a group's cells. */
  const grouped = table.tHead && table.tHead.rows.length > 1 ? layoutHeight(table.tHead.rows[0]!) : 0;
  table.style.setProperty("--_table-head-group-row", `${grouped}px`);
  table.style.setProperty("--_table-group-header", `${headerHeight}px`);
  /* The browser's own scroll into view - a focused cell, a walked one -
     keeps what it brings in clear of the head. */
  table.parentElement?.style.setProperty("scroll-padding-top", `${head}px`);
  /* A virtual window draws its group headers anew as it scrolls: marked again after
     every render, not only on the scroll. */
  if (table.parentElement) markStuck(table.parentElement);
}

export function useStickyHeaderHeights(tableRef: TableRef, stickyHeader: boolean) {
  useLayoutEffect(() => measureStickyHeights(tableRef.current, stickyHeader));
  /* A table shown after being mounted hidden, or hidden and shown again, renders nothing: the head's size says it. */
  useEffect(() => {
    const table = tableRef.current;
    if (!table?.tHead || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureStickyHeights(table, stickyHeader));
    observer.observe(table.tHead);
    return () => observer.disconnect();
  }, [tableRef, stickyHeader]);
}

/* WebKit, unlike the others, now and then takes a control half behind the sticky head or footer for one in view and
   leaves it there: what Tab reaches is brought clear of both. `scrollIntoView` honours the area's scroll padding, which
   stands where they stick. Only the focus that follows the key at once: a press, the table itself and the application
   place theirs without a scroll where they want none. */
export function useTabClearOfEdges(tableRef: TableRef) {
  useEffect(() => {
    const table = tableRef.current;
    if (!table) return;
    const { ownerDocument } = table;
    let tabbed = false;
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      tabbed = true;
      setTimeout(() => (tabbed = false));
    };
    const focus = ({ target }: FocusEvent) => {
      const control = target as Element;
      const area = table.parentElement;
      if (!tabbed) return;
      tabbed = false;
      if (!area || !control.closest("tbody")) return;
      const box = control.getBoundingClientRect();
      const head = area.style.scrollPaddingTop ? table.tHead?.rows[table.tHead.rows.length - 1]?.cells[0] : undefined;
      const foot = area.style.scrollPaddingBottom ? table.tFoot?.rows[0]?.cells[0] : undefined;
      if ((head && box.top < head.getBoundingClientRect().bottom) || (foot && box.bottom > foot.getBoundingClientRect().top)) {
        control.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };
    ownerDocument.addEventListener("keydown", key, true);
    table.addEventListener("focusin", focus);
    return () => {
      ownerDocument.removeEventListener("keydown", key, true);
      table.removeEventListener("focusin", focus);
    };
  }, [tableRef]);
}

/* A fold that took away the focused element hands the focus to the fold of
   the innermost group around it that still stands: its folded line or its
   header. A focus the fold left standing stays where it is. */
export function useFocusAfterFold(registry: Registry, tableRef: TableRef) {
  useLayoutEffect(() => {
    const noted = registry.takeFocusBeforeFold();
    const table = tableRef.current;
    if (!noted || !table || noted.table !== table || noted.element.isConnected || document.activeElement !== document.body) return;
    const folds = Array.from(table.querySelectorAll<HTMLButtonElement>("[data-fold-path]"));
    const keys = JSON.parse(noted.group) as unknown[];
    for (let n = keys.length; n > 0; n--) {
      const path = JSON.stringify(keys.slice(0, n));
      const fold = folds.find((b) => b.dataset.foldPath === path);
      if (fold) return fold.focus();
    }
  });
}

/* Server mode: placeholders that stand where a page of rows stood
   keep its columns' widths - the columns of an automatic layout would
   shift to the placeholders' while the answer is out. Their height is the
   pitch's (ADR-0042). Measured from the rendered rows, since only the
   layout knows them. */
export function useHeldColumnWidths(registry: Registry, tableRef: TableRef, loading: boolean) {
  const previousWidths = useRef<number[] | null>(null);
  /* What the held cells said before: rows kept through a poll are the same cells afterwards, and a width left
     on them would hold their column when it is made narrower. */
  const held = useRef(new Map<HTMLTableCellElement, { own: string; set: string }>());
  useLayoutEffect(() => {
    /* The last body: a Row draft's line under the head is a body of its own before the rows. */
    const body = Array.from(tableRef.current?.tBodies ?? []).at(-1);
    if (!body || !registry.server) return;
    if (!loading) {
      for (const [cell, { own, set }] of held.current) if (cell.style.width === set) cell.style.width = own;
      held.current.clear();
      const first = body.querySelector<HTMLTableRowElement>(":scope > tr[data-motion]");
      if (first) {
        const scale = layoutScale(tableRef.current);
        previousWidths.current = Array.from(first.cells, (cell) => cell.getBoundingClientRect().width / scale);
      }
      return;
    }
    const widths = previousWidths.current;
    const first = body.rows[0];
    if (widths && first?.cells.length === widths.length) {
      Array.from(first.cells).forEach((cell, i) => {
        const own = held.current.get(cell)?.own ?? cell.style.width;
        cell.style.width = `${widths[i]}px`;
        held.current.set(cell, { own, set: cell.style.width });
      });
    }
  });
}

/* A table that empties keeps the widths its columns had: with no row left, an
   automatic layout would size them to the head's labels and the message, and
   every column would jump. The head's cells are held at what they measured
   while rows stood, and let go when rows return. */
export function useHeldWidthsWhenEmpty(tableRef: TableRef) {
  const widths = useRef<number[] | null>(null);
  useLayoutEffect(() => {
    const table = tableRef.current;
    const lastHeadRow = table?.tHead?.rows?.[table.tHead.rows.length - 1];
    const heads = lastHeadRow ? Array.from(lastHeadRow.cells) : [];
    if (!table || heads.length === 0) return;
    const empty = table.querySelector(`:scope > tbody > tr > td.${styles.emptyCell}`) != null;
    if (!empty) {
      for (const th of heads) {
        if (!th.dataset.held) continue;
        th.style.width = "";
        th.style.boxSizing = "";
        delete th.dataset.held;
      }
      widths.current = heads.map((th) => th.offsetWidth);
      return;
    }
    if (widths.current?.length !== heads.length) return;
    heads.forEach((th, i) => {
      if (th.style.width) return;
      th.style.width = `${widths.current![i]}px`;
      th.style.boxSizing = "border-box";
      th.dataset.held = "";
    });
  });
}

/* A value taller than a row is cut at the row's edge (ADR-0042); in
   development the table says so once per column, so that a component of the
   application's own is not cut unnoticed. */
export function useCutValueWarnings(tableRef: TableRef) {
  useEffect(() => {
    const table = tableRef.current;
    if (!DEV || !table) return;
    for (const box of Array.from(table.querySelectorAll<HTMLElement>(`tbody .${styles.value}`))) {
      if (box.scrollHeight <= box.clientHeight + 1) continue;
      const cell = box.closest("td, th");
      const at = cell?.parentElement ? Array.from(cell.parentElement.children).indexOf(cell) : -1;
      const label = columnRow(table)?.cells[at]?.textContent?.trim() || `column ${at + 1}`;
      warnOnce(
        `taller-than-a-row:${label}`,
        `a value in "${label}" is taller than a row and is cut at its edge. A row's height never follows what it shows (ADR-0042): draw it with a small control, or show it whole in the row's detail.`,
      );
    }
    /* A width below what the head's arrow and funnel take is raised to it,
       and the label has no room left at all. */
    for (const box of Array.from(table.querySelectorAll<HTMLElement>(`thead .${styles.sized} .${styles.headLabel}`))) {
      const label = box.textContent?.trim();
      /* A line without a width is a table not laid out - in a closed panel,
         say - not a label without room. */
      if (!label || box.clientWidth > 0 || !box.parentElement?.clientWidth) continue;
      warnOnce(
        `head-without-room:${box.closest("th")?.dataset.column ?? label}`,
        `the width of "${label}" leaves its label no room: the column is as wide as its sort arrow and filter, and the label shows only in its tip. A head is never cut at its state (ADR-0042): give the column a width its label can begin in.`,
      );
    }
  });
}

/* A virtual table whose scroll area is taller than the viewport and whose
   window holds every row has no bound: the area grows with its rows. */
export function useUnboundedVirtualWarning(virtual: VirtualRows | undefined) {
  useEffect(() => {
    const area = virtual?.scrollRef.current;
    if (!DEV || !virtual || !area || virtual.count === 0) return;
    if (virtual.from === 0 && virtual.to >= virtual.count && area.clientHeight > window.innerHeight) {
      warnOnce("virtual-unbounded", "`virtual` renders every row because its scroll area has no bound. Give the table a `maxHeight`, or a parent of definite height.");
    }
  });
}

/* A virtual window counts in row pitches (ADR-0042): the head is one, and
   the window learns it from there - the density, a finger, a theme of the
   application's may each change it. */
export function useVirtualPitch(registry: Registry, tableRef: TableRef) {
  useLayoutEffect(() => {
    const head = linePitch(tableRef.current);
    if (head && registry.hook?.tableState.virtual) registry.hook.tableState.setPitch(head);
  });
}

/* A row `scrollToRow` asked for is shown once it stands in the document - a
   page or a window renders it a render after the call (`showPending`). */
export function useRevealedRow(registry: Registry) {
  useLayoutEffect(() => {
    showPending(registry);
  });
}

/* A current row that changes is brought into view (ADR-0071) the way
   `scrollToRow` does it: its page opens, a virtual window renders it, the
   scroll area shows it at the nearest edge. A row already in view stays where
   it is, so a click in the table does not scroll it; a key outside the
   filtered set does nothing; the focus never moves. */
export function useCurrentRowInView(registry: Registry, currentRow: RowKey | null | undefined) {
  const last = useRef<RowKey | null | undefined>(undefined);
  useLayoutEffect(() => {
    if (last.current === currentRow) return;
    last.current = currentRow;
    if (currentRow !== null && currentRow !== undefined) scrollToRow(registry, currentRow);
  });
}
