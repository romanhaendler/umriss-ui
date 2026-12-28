/* A head cell: its label, the sort button, the filter button and the grip
   that drags or fits the column's width. */

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { useTimeZoneLabel } from "@umriss-ui/core";
import { isCut } from "./cutValueTip";
import { cx, sideClass } from "./cx";
import { ColumnFilterButton } from "./filter";
import { filterOf } from "./columnFilter";
import { contentWidth } from "./flexWidths";
import type { HookSnapshot, Registry, ColumnEntry } from "./registry";
import type { PinnedCell } from "./pinned";
import { isDateFormat, isRightAligned, sideOf } from "./values";
import { layoutScale } from "./pinned";
import styles from "./Table.module.css";

export function HeaderCell({
  entry,
  registry,
  hook,
  gridMode,
  pin,
}: {
  entry: ColumnEntry;
  registry: Registry;
  hook: HookSnapshot;
  gridMode: boolean;
  pin: PinnedCell;
}) {
  const { spec } = entry;
  const snapshot = hook.publicSnapshot;
  const kind = registry.sideKind(entry, hook.rows);
  const rightAligned = isRightAligned(kind, spec.rightAligned);
  const sortable = registry.isSortable(entry, hook.rows);
  const id = spec.id;
  const levelIndex = snapshot.sort.findIndex((s) => s.column === id);
  const direction = levelIndex === -1 ? undefined : snapshot.sort[levelIndex]!.direction;
  const rank = snapshot.sort.length > 1 && levelIndex !== -1 ? levelIndex + 1 : undefined;
  const width = snapshot.widths[id];
  const MIN = 48;
  /* A width, declared or dragged, ends the flex. */
  const flexing = spec.flex !== undefined && width === undefined;

  /* Every column takes the width it is drawn with, before one of them changes:
     with the others still theirs to find, the layout would hand out the spare
     room anew and the edge would leave the pointer. The last `flex` column to
     the right stays one and takes up the room, so that the table goes on
     filling its frame. Answers the way back. */
  const holdDrawn = (cell: HTMLTableCellElement) => {
    const scale = layoutScale(cell.closest("table"));
    const heads = Array.from(cell.closest("thead")!.querySelectorAll<HTMLElement>("th[data-column]"));
    const filling = heads.slice(heads.indexOf(cell) + 1).filter((th) => th.dataset.flex !== undefined).at(-1);
    const drawn = heads.filter((th) => th !== filling).map((th) => {
      const column = th.dataset.column!;
      return { column, before: snapshot.widths[column], width: th.getBoundingClientRect().width / scale };
    });
    /* The resized column first: the view lists it first. */
    drawn.sort((a, b) => Number(b.column === id) - Number(a.column === id));
    /* What has no box is not drawn and keeps what it had: never a width of 0. */
    for (const { column, width } of drawn) if (width > 0) snapshot.setWidth(column, width);
    return () => drawn.forEach(({ column, before }) => snapshot.setWidth(column, before));
  };

  /* The pointer gesture runs at the grip, not over React state - taken over
     from Th in @umriss-ui/core, with the same two guarantees: a drag does not
     sort, and a second pointer neither moves nor ends it. */
  const dragFrom = (event: ReactPointerEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    event.preventDefault();
    const grip = event.currentTarget;
    const cell = grip.closest("th");
    if (!cell) return;
    const startX = event.clientX;
    /* The pointer and the box are in drawn px, the width in laid-out ones. */
    const scale = layoutScale(cell.closest("table"));
    const startWidth = cell.getBoundingClientRect().width / scale;
    const pointer = event.pointerId;
    let undo: (() => void) | undefined;
    /* A flex column's minimum ends with its flex, once a width is set: the drag keeps it. */
    const least = Math.max(MIN, spec.flex !== undefined ? (spec.minWidth ?? 0) : 0);
    grip.setPointerCapture(pointer);
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointer || (!undo && e.clientX === startX)) return;
      undo ??= holdDrawn(cell);
      snapshot.setWidth(id, Math.max(least, startWidth + (e.clientX - startX) / scale));
    };
    const stop = () => {
      grip.removeEventListener("pointermove", onMove);
      grip.removeEventListener("pointerup", onEnd);
      grip.removeEventListener("pointercancel", onEnd);
      document.removeEventListener("keydown", onKey, true);
      if (grip.hasPointerCapture(pointer)) grip.releasePointerCapture(pointer);
    };
    const onEnd = (e: PointerEvent) => {
      if (e.pointerId === pointer) stop();
    };
    /* Escape takes the drag back: the widths the columns had before it. */
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      undo?.();
      stop();
    };
    grip.addEventListener("pointermove", onMove);
    grip.addEventListener("pointerup", onEnd);
    grip.addEventListener("pointercancel", onEnd);
    document.addEventListener("keydown", onKey, true);
  };

  const measureAndSet = (cell: HTMLTableCellElement | null) => {
    const widest = cell ? contentWidth(cell) : 0;
    if (widest > 0) snapshot.setWidth(id, Math.max(MIN, widest + 1));
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLTableCellElement>) => {
    /* The filter panel is a portal: its keys reach the head through React, and are the panel's. */
    if (!spec.resizable || !event.altKey || !event.currentTarget.contains(event.target as Node)) return;
    const wider = event.key === "ArrowRight";
    const narrower = event.key === "ArrowLeft";
    const toContent = event.key === "Home";
    if (!wider && !narrower && !toContent) return;
    event.preventDefault();
    const cell = event.currentTarget;
    if (toContent) {
      measureAndSet(cell);
      return;
    }
    const now = cell.getBoundingClientRect().width / layoutScale(cell.closest("table"));
    const step = event.shiftKey ? 32 : 8;
    holdDrawn(cell);
    snapshot.setWidth(id, Math.max(MIN, now + (wider ? step : -step)));
  };

  /* The zone's name after the text of a column that writes instants, where the
     reader's zone is another: part of the head's accessible name. */
  const zone = useTimeZoneLabel();
  const text = (
    <>
      {spec.label}
      {zone !== null && isDateFormat(spec.format) && (
        <span className={styles.zoneLabel}> {zone}</span>
      )}
    </>
  );

  /* A head nothing else makes a tab stop is one while its label is cut, or
     the keyboard could not call up the tip that shows it whole. The grid
     walks its heads itself. */
  const labelRef = useRef<HTMLSpanElement>(null);
  /* The head is named by its label: left to its content it would carry the
     filter button's name too, read before every cell of the column. */
  const labelId = useId();
  const [cut, setCut] = useState(false);
  const still = !sortable && !spec.resizable && !gridMode;
  useEffect(() => {
    const box = labelRef.current;
    if (!still || !box || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setCut(isCut(box)));
    observer.observe(box);
    return () => observer.disconnect();
  }, [still, spec.label, zone]);

  const label = sortable ? (
    <button
      type="button"
      className={cx(styles.sortButton, styles.headLine)}
      onClick={(event: ReactMouseEvent) => {
        registry.markSorted(id);
        snapshot.toggleSort(id, event.shiftKey || event.metaKey);
      }}
    >
      <span id={labelId} className={styles.headLabel}>{text}</span>
      {rank !== undefined && (
        <span className={styles.sortRank} aria-hidden="true">
          {rank}
        </span>
      )}
      <span className={cx(styles.sortIndicator, direction && styles.sortActive)} aria-hidden="true">
        {direction ? (
          <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true" className={cx(styles.sortArrow, direction === "desc" && styles.sortArrowDesc)}>
            <path d="M2.2 6.2 5 3.4l2.8 2.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          /* Drawn in the nominal box and set in the 12 pixels the indicator
             takes, so that the head does not move. */
          <svg viewBox="0 0 10 10" width="10" height="12" aria-hidden="true">
            <path d="M2.8 3.7 5 1.5l2.2 2.2M2.8 6.3 5 8.5l2.2-2.2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
    </button>
  ) : (
    <span className={styles.headLine}>
      <span ref={labelRef} id={labelId} className={styles.headLabel}>{text}</span>
    </span>
  );

  const ariaSort = direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none";
  /* A list filter needs values with a text form; a filter of one's own knows
     itself what it offers. */
  const withFilter = filterOf(spec.filter) !== undefined && !(spec.filter === "list" && kind === "other");

  return (
    <th
      scope="col"
      data-column={id}
      aria-labelledby={labelId}
      aria-sort={sortable ? ariaSort : undefined}
      tabIndex={(spec.resizable && !sortable) || (still && cut) ? 0 : undefined}
      onKeyDown={handleKeyDown}
      data-flex={flexing ? spec.flex : undefined}
      className={cx(styles.th, rightAligned && styles.numeric, sideClass(sideOf(kind, spec.rightAligned, spec.align)), (width !== undefined || (flexing && spec.minWidth !== undefined)) && styles.sized, pin.className)}
      style={{
        ...(width !== undefined ? { width } : {}),
        ...(flexing && spec.minWidth !== undefined ? { minWidth: spec.minWidth } : {}),
        ...pin.style,
      }}
    >
      {withFilter ? (
        <span className={styles.thFlex}>
          {label}
          <ColumnFilterButton entry={entry} registry={registry} hook={hook} />
        </span>
      ) : (
        label
      )}
      {spec.resizable && (
        <span
          role="presentation"
          className={styles.grip}
          onPointerDown={dragFrom}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => {
            event.stopPropagation();
            measureAndSet(event.currentTarget.closest("th"));
          }}
        />
      )}
    </th>
  );
}
