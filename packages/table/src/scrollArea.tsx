/* The renderless parts of the scroll area: where the pinned cells stick, the
   width the empty body's message centres in, and the fade beyond the sides. */

import { useEffect, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import { blocksThatStick } from "./model/pinning";
import type { PinBlocks } from "./model/pinning";
import { markBeyond, markUnder } from "./scrollMarks";
import { columnRow, layoutHeight, layoutScale } from "./pinned";

/* Where the pinned cells stick: each at the sum of the widths before it in
   its block, read off the head row - after every render and whenever a cell
   of a block changes its width (a font arriving, a column dragged), which
   happens without one. A component and not a hook of the frame's: the blocks
   are known only after the frame's early return. */
export function PinPlacement({
  table: tableRef,
  blocks,
  endHeld,
  onSticking,
  pinnedKeys,
}: {
  table: RefObject<HTMLTableElement | null>;
  /** The blocks as pinned - whether they stick is decided here. */
  blocks: PinBlocks;
  /** The end block sticks even without the room for it: an open Row draft's Save. */
  endHeld: boolean;
  onSticking: (sticking: { start: boolean; end: boolean }) => void;
  /** Which columns are pinned: another column in a block is another cell to watch. */
  pinnedKeys: string;
}) {
  const { start, end } = blocks;
  /* A block's width as it stood while it stuck - for the pinned columns, not
     for the pin: a group header's label covers only the start block while
     it sticks and widens it, so a block measured loose would fit and stick
     again in a loop. */
  const known = useRef<{ key: string; sticking: { start: boolean; end: boolean }; start?: number; end?: number }>({
    key: "",
    sticking: { start: true, end: true },
  });
  const place = () => {
    const table = tableRef.current;
    const scroller = table?.parentElement;
    if (!table || !scroller) return;
    /* The browser's own scroll into view keeps a cell it brings in clear of
       the blocks; a pinned cell, which lies in that
       padding, shifts its target out of it by the same width (pinned.ts). */
    scroller.style.removeProperty("scroll-padding-left");
    scroller.style.removeProperty("scroll-padding-right");
    if (!start && !end) return;
    const cells = Array.from(columnRow(table)?.cells ?? []);
    const scale = layoutScale(table);
    /* Widths are fractions, each cell is snapped to the screen's pixels on its
       own, and what scrolls showed through the seam between two pins: a pin
       starts on a whole pixel, rounded down, under the one before it. At a
       fractional screen scale a scroll position ends within a pixel as well and
       the edges are softened: there it starts two pixels further in. */
    const device = (window.devicePixelRatio || 1) * scale;
    const under = (at: number) => (Math.floor(at * device + 1e-3) - (Number.isInteger(device) ? 0 : 2)) / device;
    let startWidth = 0;
    for (let i = 0; i < start; i++) {
      const at = i ? under(startWidth) : 0;
      table.style.setProperty(`--_table-pin-start-${i}`, `${at}px`);
      startWidth = at + (cells[i]?.getBoundingClientRect().width ?? 0) / scale;
    }
    /* An area of a fractional width leaves such a seam at its own edge too. */
    const edge = (scroller.getBoundingClientRect().width / scale) * device;
    let endWidth = end && Math.abs(edge - Math.round(edge)) > 1e-3 ? -1 : 0;
    for (let i = 0; i < end; i++) {
      const at = i ? under(endWidth) : endWidth;
      table.style.setProperty(`--_table-pin-end-${i}`, `${at}px`);
      endWidth = at + (cells[cells.length - 1 - i]?.getBoundingClientRect().width ?? 0) / scale;
    }
    /* Other columns in a block are other widths. */
    const key = `${start}|${end}|${blocks.count}|${pinnedKeys}`;
    if (known.current.key !== key) known.current = { key, sticking: known.current.sticking };
    const now = known.current;
    if (now.sticking.start) now.start = startWidth;
    if (now.sticking.end) now.end = endWidth;
    const sticking = blocksThatStick(now.start ?? startWidth, now.end ?? endWidth, scroller.clientWidth);
    now.sticking = sticking;
    onSticking(sticking);
    if (!sticking.start) startWidth = 0;
    if (!sticking.end && !endHeld) endWidth = 0;
    table.style.setProperty("--_table-pin-start", `${startWidth}px`);
    table.style.setProperty("--_table-pin-end", `${endWidth}px`);
    if (startWidth) scroller.style.setProperty("scroll-padding-left", `${startWidth}px`);
    if (endWidth) scroller.style.setProperty("scroll-padding-right", `${endWidth}px`);
    markUnder(scroller);
  };
  useLayoutEffect(place);
  useEffect(() => {
    const table = tableRef.current;
    if (!table || (!start && !end) || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(place);
    const cells = Array.from(columnRow(table)?.cells ?? []);
    for (const cell of [...cells.slice(0, start), ...cells.slice(cells.length - end)]) observer.observe(cell);
    /* The scroll area too: whether content lies under a block changes with its width. */
    if (table.parentElement) observer.observe(table.parentElement);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `place` reads the table afresh; the cells change with the blocks
  }, [tableRef, start, end, endHeld, blocks.count, pinnedKeys]);
  return null;
}

/* The width the scroll area shows, for what stays in view in a row spanning
   every column - the empty body's message and an open detail: centred or laid
   across a table wider than the screen it would stand half out of view. */
export function watchViewWidth(scroller: HTMLElement | null | undefined): (() => void) | undefined {
  if (!scroller) return;
  const measure = () => scroller.style.setProperty("--_table-view", `${scroller.clientWidth}px`);
  measure();
  if (typeof ResizeObserver === "undefined") return;
  const observer = new ResizeObserver(measure);
  observer.observe(scroller);
  return () => observer.disconnect();
}

export function ViewWidth({ table: tableRef }: { table: RefObject<HTMLTableElement | null> }) {
  useLayoutEffect(() => watchViewWidth(tableRef.current?.parentElement), [tableRef]);
  return null;
}

/* The lines a page holds without showing them keep the pager still; a scroll
   area of bounded height does that by itself, and held lines beyond its edge
   would be blank surface to scroll over. How much lies beyond is measured with
   all of them standing, and the held cell gives that up - it never goes below
   zero, so rows that do not fit still scroll. A filler that gave up everything
   leaves: its cell would keep the pixel of the line above it, and rows that
   fit exactly would scroll by that. */
export function HeldHeight({ table: tableRef }: { table: RefObject<HTMLTableElement | null> }) {
  const place = () => {
    const table = tableRef.current;
    const scroller = table?.parentElement;
    if (!table || !scroller) return;
    table.style.removeProperty("--_table-held-beyond");
    table.removeAttribute("data-held-none");
    const beyond = () => layoutHeight(table) - layoutHeight(scroller) + scroller.offsetHeight - scroller.clientHeight;
    const all = beyond();
    if (all <= 0) return;
    table.style.setProperty("--_table-held-beyond", `${all}px`);
    const filler = table.querySelector<HTMLElement>("tr[data-filler] > td");
    if (filler && filler.offsetHeight <= 1 && beyond() > 0) table.setAttribute("data-held-none", "");
  };
  useLayoutEffect(place);
  useEffect(() => {
    const scroller = tableRef.current?.parentElement;
    if (!scroller || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(place);
    observer.observe(scroller);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `place` reads the table afresh
  }, [tableRef]);
  return null;
}

export function Beyond({ table: tableRef, blocks }: { table: RefObject<HTMLTableElement | null>; blocks: PinBlocks }) {
  const latest = useRef(blocks);
  useLayoutEffect(() => {
    latest.current = blocks;
    const scroller = tableRef.current?.parentElement;
    if (scroller) markBeyond(scroller, blocks);
  });
  useEffect(() => {
    const table = tableRef.current;
    const scroller = table?.parentElement;
    if (!table || !scroller || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => markBeyond(scroller, latest.current));
    observer.observe(scroller);
    observer.observe(table);
    return () => observer.disconnect();
  }, [tableRef]);
  return null;
}
