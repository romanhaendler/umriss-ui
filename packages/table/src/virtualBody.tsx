/* The body's fillers: placeholder rows while loading, the rows that hold a
   page's height, and the virtualised body with its tab stop. */

import { createContext, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { useFormats, useWording } from "@umriss-ui/core";
import type { VirtualRows } from "@umriss-ui/core";
import { cx, sideClass } from "./cx";
import styles from "./Table.module.css";

export function LoadingRows({ columns, sides = [], rows = 4, box }: { columns: number; sides?: readonly ("start" | "center" | "end")[]; rows?: number; /** The column a selection box will stand in. */ box?: number }) {
  const widths = [72, 48, 60, 40, 56, 64];
  return (
    <>
      {Array.from({ length: rows }, (_, z) => (
        <tr key={z} aria-hidden="true">
          {Array.from({ length: columns }, (_, s) => (
            <td key={s} className={cx(styles.td, sides[s] && sideClass(sides[s]!))}>
              {s === box ? (
                <span className={cx(styles.skeleton, styles.skeletonBox)} />
              ) : (
                <span className={styles.skeleton} style={{ width: `${widths[(z + s) % widths.length]}%` }} />
              )}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/* Taken over from TableVirtualBody in @umriss-ui/core: two
   filler rows keep the scrollbar at its full length, the arrow keys wander over
   rows that are not rendered yet - scroll first, then focus - and exactly one
   row carries the tab stop. */

export const TabStopContext = /* @__PURE__ */ createContext<number>(0);

export function FillerRow({ height, colSpan }: { height: number | string; colSpan: number }) {
  if (typeof height === "number" && height <= 0) return null;
  return (
    <tr aria-hidden="true" data-filler="" className={styles.fillerRow}>
      <td colSpan={colSpan} style={{ height }} />
    </tr>
  );
}

export function VirtualBody({
  virtual,
  colSpan,
  children,
}: {
  virtual: VirtualRows;
  colSpan: number;
  children: ReactNode;
}) {
  const { count, fillerBefore, fillerAfter, showRow } = virtual;
  const wanted = useRef<number | null>(null);
  const [tabStop, setTabStop] = useState(0);
  const wording = useWording();
  const formats = useFormats();
  /* Paper gets the rows in the document alone, and says which they are. */
  const partial = virtual.from > 0 || virtual.to < count;

  const focusRow = (body: HTMLTableSectionElement, index: number) => {
    wanted.current = index;
    setTabStop(index);
    showRow(index);
    requestAnimationFrame(() => {
      body.querySelector<HTMLElement>(`[data-row="${index}"]`)?.focus();
    });
  };

  const tabStopInWindow = tabStop >= virtual.from && tabStop < virtual.to ? tabStop : virtual.from;

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLTableSectionElement>) => {
    const target = event.target as HTMLElement;
    /* A popover a cell opened is a portal: its keys reach the body through React, and are the popover's. */
    if (event.defaultPrevented || count === 0 || !event.currentTarget.contains(target)) return;
    const row = target.closest<HTMLElement>("[data-row]");
    /* Only on the row itself: inside an input element the arrows belong to the
       element. */
    if (row && target !== row) return;
    const current = row ? Number(row.dataset.row) : (wanted.current ?? -1);
    let next: number | null = null;
    if (event.key === "ArrowDown") next = Math.min(count - 1, current + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, current - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    if (next === null || next === current) return;
    event.preventDefault();
    focusRow(event.currentTarget, next);
  };

  return (
    <tbody
      className={styles.virtualBody}
      onKeyDown={handleKeyDown}
      onFocus={(event) => {
        const row = (event.target as HTMLElement).closest<HTMLElement>("[data-row]");
        if (row) setTabStop(Number(row.dataset.row));
      }}
    >
      <TabStopContext value={tabStopInWindow}>
        <FillerRow height={fillerBefore} colSpan={colSpan} />
        {children}
        <FillerRow height={fillerAfter} colSpan={colSpan} />
        {partial && (
          <tr aria-hidden="true" data-filler="" className={styles.printedRange}>
            <td colSpan={colSpan}>
              {wording.pageRange(virtual.from + 1, virtual.to, count, { from: formats.count(virtual.from + 1), to: formats.count(virtual.to), total: formats.count(count) })}
            </td>
          </tr>
        )}
      </TabStopContext>
    </tbody>
  );
}
