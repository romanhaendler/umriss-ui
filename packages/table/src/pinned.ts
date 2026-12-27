/* A cell of a pinned block: its class and its offset.

   The offset is a variable the table sets from the widths of its head row
   (parts.tsx, `PinPlacement`) - the cells only name it. That way a measurement
   writes one value per place instead of one per cell, and a virtual row that
   appears later finds its offset already standing. */

import type { CSSProperties } from "react";
import { cx } from "./cx";
import { pinOf } from "./model/pinning";
import type { PinBlocks } from "./model/pinning";
import styles from "./Table.module.css";

export interface PinnedCell {
  className?: string;
  style?: CSSProperties;
}

export const NOT_PINNED: PinnedCell = {};

/** The cell's class and offset, plus the rule of a group boundary where the
    column starts a `ColumnGroup` (or follows one) - see `groupEdges`. */
export function withEdge(pin: PinnedCell, edge: boolean): PinnedCell {
  return edge ? { ...pin, className: cx(pin.className, styles.groupEdge) } : pin;
}

/** The class and offset of a cell covering the head row's cells `first` to
    `last`; nothing when it does not stick. */
export function pinnedCell(blocks: PinBlocks, first: number, last = first): PinnedCell {
  const pin = pinOf(blocks, first, last);
  if (!pin) return NOT_PINNED;
  const start = pin.side === "start";
  return {
    className: cx(styles.pinned, pin.edge && (start ? styles.pinStartEdge : styles.pinEndEdge)),
    /* The scroll area keeps a padding as wide as the block for the browser's
       scroll into view; a pinned cell lies inside it and would scroll the
       table back to its start when focused. Its target is shifted out of the
       padding by the block's width - it is in view wherever it sticks. */
    style: start
      ? {
          left: `var(--_table-pin-start-${pin.at}, 0px)`,
          scrollMarginLeft: "calc(-1 * var(--_table-pin-start, 0px))",
          scrollMarginRight: "var(--_table-pin-start, 0px)",
        }
      : {
          right: `var(--_table-pin-end-${pin.at}, 0px)`,
          scrollMarginRight: "calc(-1 * var(--_table-pin-end, 0px))",
          scrollMarginLeft: "var(--_table-pin-end, 0px)",
        },
  };
}

/** The head row that holds the columns' cells: the last one, under the row of a
    `ColumnGroup`'s cells when there is one. */
export const columnRow = (table: HTMLTableElement | null | undefined) => table?.tHead?.rows?.[table.tHead.rows.length - 1];

/** How many times wider an element is drawn than it is laid out - under CSS
    zoom or a transform. 1 where the two differ by no more than the rounding of
    `offsetWidth`, and where nothing is laid out. */
export function layoutScale(element: HTMLElement | null | undefined): number {
  const drawn = element?.getBoundingClientRect().width ?? 0;
  const laidOut = element?.offsetWidth ?? 0;
  return laidOut > 0 && drawn > 0 && Math.abs(drawn - laidOut) > 0.5 ? drawn / laidOut : 1;
}

/** An element's height in layout px. A box reads smaller under a transform
    (a window that opens with `scale(0.96)`) and moves with every frame of it;
    the element's own width, laid out and as drawn, gives the scale back. Where
    nothing is laid out (no width) the box is taken as it is. Rounded to 1/64 px,
    the layout's own unit: what the division leaves behind differs from frame to
    frame, and a figure that never repeats renders the table without end. */
export function layoutHeight(element: HTMLElement): number {
  const box = element.getBoundingClientRect();
  const laidOut = element.offsetWidth;
  const height = laidOut > 0 && box.width > 0 ? (box.height * laidOut) / box.width : box.height;
  return Math.round(height * 64) / 64;
}

/** What one line of the table is tall: the column row's layout height, 0 where there is none. */
export const linePitch = (table: HTMLTableElement | null | undefined) => {
  const row = columnRow(table);
  return row ? layoutHeight(row) : 0;
};
