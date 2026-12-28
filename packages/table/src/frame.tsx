/* The frame: the scroll area and the <table> in it. It reads the registry on
   every render, works out the layout (frameLayout.ts), wires the grid, and
   hands the body, the head and the foot their parts. */

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import { ControlSizeProvider, VisuallyHidden, announce, useDensityFor, useFormats, useWording } from "@umriss-ui/core";
import { cx } from "./cx";
import { NewRowButton } from "./toolbar";
import { useFlexWidths } from "./flexWidths";
import type { Registry } from "./registry";
import type { RowKey, TableProps } from "./types";
import { useLineMotion } from "./motion";
import { GridContext, GridFocus, useGridState } from "./grid";
import { rowLine } from "./model/gridWalk";
import { frameGrid } from "./frameGrid";
import { copyKeyHandler } from "./copyKey";
import { CurrentRowContext, chooseRow } from "./currentRow";
import { followRow, holdRowPress } from "./rowLink";
import { DEV, warnOnce } from "./dev";
import { CutValueTip } from "./cutValueTip";
import {
  useCurrentRowInView,
  useRevealedRow,
  useCutValueWarnings,
  useUnboundedVirtualWarning,
  useFocusAfterFold,
  useHeldColumnWidths,
  useHeldWidthsWhenEmpty,
  useStickyHeaderHeights,
  useVirtualPitch,
  useTabClearOfEdges,
} from "./frameEffects";
import { errorBody, newRowBody, pageFiller, renderBody } from "./frameBody";
import type { BodyContext } from "./frameBody";
import { frameLayout } from "./frameLayout";
import { awaitsFit, useFit } from "./fit";
import { holdFocus, releaseFocus, useKeptFocus } from "./keptFocus";
import { linePitch } from "./pinned";
import { FootRow, HeadRow } from "./headFoot";
import { DraftLine } from "./rowActions";
import { MatchOffer } from "./matchOffer";
import { BranchSpeech } from "./tree";
import { Beyond, HeldHeight, PinPlacement, ViewWidth } from "./scrollArea";
import { markBeyond, markStuck, markUnder } from "./scrollMarks";
import styles from "./Table.module.css";

export function Frame({
  registry,
  props: given,
  name,
}: {
  registry: Registry;
  props: TableProps<unknown, RowKey>;
  /** The three names of the table, for the <table> (ADR-0068). */
  name: { "aria-label"?: string; "aria-labelledby"?: string; "aria-describedby"?: string };
}) {
  /* A late answer makes the table busy as `loading` does. */
  const error = registry.hook?.error;
  const props = error !== undefined ? { ...given, loading: false } : registry.hook?.late || awaitsFit(registry) ? { ...given, loading: true } : given;
  const {
    selectable = false,
    stickyHeader = false,
    striped = false,
    density,
    maxHeight,
    empty,
    loading = false,
    rowProps,
    currentRow,
    onCurrentRowChange,
    rowHref,
    renderRowLink,
    grid: gridMode = false,
  } = props;

  useSyncExternalStore(registry.subscribe, registry.bodyVersion, registry.bodyVersion);
  useLayoutEffect(() => {
    registry.setBusy(given.loading ?? false);
  }, [registry, given.loading]);
  const wording = useWording();
  const formats = useFormats();
  const resolvedDensity = useDensityFor(density, "regular");
  const baseId = useId();
  const tableRef = useRef<HTMLTableElement>(null);
  /* The most lines a page of the table has shown - what a short page, an
     empty result and placeholders keep the height of (ADR-0042). Kept from an earlier render,
     as React keeps information from previous renders: set while rendering. */
  const [heldBefore, setHeldBefore] = useState(0);
  /* What one line of the table is tall, read off the column row: a constant of
     the density and the type, never a function of the rows shown. */
  const [pitch, setPitch] = useState(0);
  /* After every render: a density, a finger or a root font size changes it
     without a prop of the table changing. It settles after one more render. */
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the pitch is read after every render, by design
  useLayoutEffect(() => {
    const height = linePitch(tableRef.current);
    if (height && height !== pitch) setPitch(height);
  });
  /* A change the render does not see - the reader's root font size, a theme -
     moves the head, and the pitch with it. */
  const headSeen = useRef<HTMLTableSectionElement | null>(null);
  const headObserver = useRef<ResizeObserver | null>(null);
  useLayoutEffect(() => {
    const head = tableRef.current?.tHead ?? null;
    if (head === headSeen.current || typeof ResizeObserver === "undefined") return;
    headObserver.current?.disconnect();
    headSeen.current = head;
    if (!head) return;
    headObserver.current = new ResizeObserver(() => {
      const height = linePitch(tableRef.current);
      if (height) setPitch(height);
    });
    headObserver.current.observe(head);
  });
  useLayoutEffect(() => () => headObserver.current?.disconnect(), []);
  const grid = useGridState();
  /* Which pinned blocks stick in the width the scroll area has - measured
     (`PinPlacement`, `blocksThatStick`). */
  const [sticking, setSticking] = useState({ start: true, end: true });

  useLayoutEffect(() => {
    registry.setFrameTable(tableRef.current);
    return () => {
      registry.setFrameTable(null);
    };
  }, [registry]);

  useStickyHeaderHeights(tableRef, stickyHeader);
  useTabClearOfEdges(tableRef);
  useFocusAfterFold(registry, tableRef);
  useKeptFocus(registry, tableRef);
  useHeldColumnWidths(registry, tableRef, loading);
  useHeldWidthsWhenEmpty(tableRef);
  useFlexWidths(tableRef, registry.hook?.tableState.filtered);
  useCutValueWarnings(tableRef);
  const unnamed = !name["aria-label"] && !name["aria-labelledby"];
  useEffect(() => {
    if (DEV && unnamed) warnOnce("table-unnamed", "A table has no name. Give it `aria-label` or `aria-labelledby`: a screen reader lists tables by name, and an unnamed one is just \"table\".");
  }, [unnamed]);
  useUnboundedVirtualWarning(registry.hook?.tableState.virtual);
  useVirtualPitch(registry, tableRef);
  useFit(registry, tableRef, loading, pitch, registry.server && selectable);
  /* The anchor of a page-size change: the row with focus, and the current row. */
  const setAnchor = registry.hook?.tableState.setAnchor;
  useLayoutEffect(() => {
    setAnchor?.(() => {
      const row = tableRef.current?.contains(document.activeElement) ? (document.activeElement as Element).closest<HTMLElement>("tr[data-motion]") : null;
      return { focus: row?.dataset.motion ?? null, current: currentRow };
    });
  });
  useCurrentRowInView(registry, currentRow);
  useRevealedRow(registry);

  /* Regrouping and folding move the lines that stay; a virtual window does
     not - its rows come and go with the scroll. */
  const moving = registry.hook && !registry.hook.tableState.virtual ? registry.hook.publicSnapshot : null;
  useLineMotion(tableRef, moving ? `${moving.grouping.join("|")}#${moving.folded.join("|")}|${moving.pageSize}` : "");

  /* A selection the user changed is said as a count; one handed in and changed
     by the application is not. */
  const chosen = registry.hook?.publicSnapshot.selection;
  useEffect(() => {
    if (registry.takePicked() && gridMode && selectable && chosen && !chosen.allMatching) announce(wording.tableSelectedCount(chosen.count, formats.count(chosen.count)), tableRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of the selection is said
  }, [chosen?.selected, chosen?.except]);

  /* A sort the user changed is said with its column and direction; one handed in is not. */
  const sortKey = JSON.stringify(registry.hook?.publicSnapshot.sort ?? []);
  useEffect(() => {
    const column = registry.takeSorted();
    if (column === null) return;
    const level = registry.hook?.publicSnapshot.sort.find((s) => s.column === column);
    const label = registry.columns.ordered().find((e) => e.spec.id === column)?.spec.label ?? column;
    announce(level ? (level.direction === "asc" ? wording.sortedAscending(label) : wording.sortedDescending(label)) : wording.sortRemoved(label), tableRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of the sort is said
  }, [sortKey]);

  /* Placeholders stand where loading has nothing to keep, no row and no folded
     group: the counts and the pager then say nothing. */
  const skeleton = loading && error === undefined && !registry.hook?.publicSnapshot.visible.length && !registry.hook?.tableState.visibleLines?.length;
  useLayoutEffect(() => registry.setSkeleton(skeleton), [registry, skeleton]);

  const [branchSaid, sayBranch] = useState("");

  const hook = registry.hook;
  if (!hook) return null;

  const drafting = grid.state.editing?.row === true;
  const layout = frameLayout({ registry, hook, props, drafting, sticking });
  const { snapshot, virtual, lines, entries, grouping, dataColumns, columnCount, pins, pinned, blocks, rows, footerShown } = layout;

  // eslint-disable-next-line react-hooks/refs -- the table is read when a message is said, not while rendering
  const { lines: gridLinesNow, fresh, ids: gridIds, events: gridEvents } = frameGrid({ registry, hook, props, layout, grid, say: (message) => announce(message, tableRef.current) });
  // eslint-disable-next-line react-hooks/refs -- the table is read when a key is pressed, not while rendering
  const onCopyKey = copyKeyHandler({ registry, hook, grid, gridMode, gridLines: gridLinesNow, dataColumns, formats, wording, tableElement: () => tableRef.current });

  /* The toolbar's "New row" reaches the grid through the registry: this
     render's handler, over this render's lines. */
  registry.setAddRow(gridEvents?.addRow ?? null);

  registry.setCellFocus(gridMode
    ? {
        columns: dataColumns.map((e) => e.spec.id),
        put: (key, column) => {
          const columnIndex = gridIds.indexOf(column);
          const lineIndex = Math.max(1, gridLinesNow.findIndex((l) => l.key === rowLine(key)));
          grid.setState((s) => ({ ...s, widget: false, active: { line: rowLine(key), column, lineIndex, columnIndex } }));
          /* A cell that is open takes the focus into its editor: a key would be lost on the cell. */
          const open = grid.state.editing;
          grid.focus.wake();
          grid.focus.want(open?.line === rowLine(key) && (open.row || open.column === column) ? "editor" : "cell");
        },
      }
    : null);

  if (onCurrentRowChange && !registry.rowHeader()) {
    warnOnce("currentRowHeader", "The keyboard cannot choose a row without a row header; mark a column `rowHeader` for `onCurrentRowChange`. The pointer still can.");
  }

  if (rowHref && !registry.rowHeader()) {
    warnOnce("rowHrefHeader", "`rowHref` puts its link into the row header; mark a column `rowHeader`. Without one no row is a link.");
  }
  if (rowHref && onCurrentRowChange) {
    warnOnce("rowHrefAndCurrentRow", "`rowHref` and `onCurrentRowChange` are both given: a row with an address is a link and is not reported; only a row without one is.");
  }

  /* A page holds its height (ADR-0042). Every line is one pitch, so a page
     of the table is `pageSize` pitches whatever it shows: with a pagination
     bar, a page keeps the most lines it has shown, up to `pageSize` - a short
     last page fills up, a search or a condition that leaves three rows of
     seventy fills up to ten, an empty result keeps the same height, and a
     table that never had more than three rows stays three rows tall. A
     grouped page is `pageSize` lines as well, its repeated headers counted
     (grouping.ts, `pageLines`). */
  const pageSize = (registry.paginates() || snapshot.server) && !virtual ? snapshot.pageSize : 0;
  const shownLines = lines ? lines.length : rows.length;
  const shownNow = pageSize && !loading ? Math.min(shownLines, pageSize) : 0;
  if (shownNow > heldBefore) setHeldBefore(shownNow);
  const heldLines = Math.min(Math.max(shownNow, heldBefore, snapshot.pageCount > 1 ? pageSize : 0), pageSize);
  /* Loading over rows keeps the rows: they dim, after a moment, and take no
     pointer until the answer is in. Placeholders stand only where there is
     nothing to keep. */
  const stale = loading && shownLines > 0;

  /* In a frame the table asks its parent for the height of its held page -
     head, held lines, footer - never for the rows it shows now, so that a
     taller neighbour fills the table and a shrinking one gives the height
     back. Placeholders hold a page's worth while the first answer is on its
     way. The page asked for is the option's or the chosen size, never the
     fitted one: the frame would feed itself. Without a page there is no
     held height: the rows are the height. */
  const option = hook.tableState.chosenPageSize ?? hook.tableState.defaultPageSize;
  const askedLines = pageSize
    ? Math.min(Math.max(shownNow, heldBefore, snapshot.pageCount > 1 ? option : 0), option) || (loading && !stale ? option : 0)
    : 0;
  /* Without a page, in a frame, the totals footer stands at the frame's bottom
     edge: the table is at least the scroll area tall, and the last row of the
     body - 100% tall, in the body's own section - takes what the rows leave. */
  const footerAtEdge = registry.framed && !pageSize && footerShown && !maxHeight && error === undefined && layout.projection.filtered.length > 0;
  const heldHeight = registry.framed && pageSize && pitch && !maxHeight ? (layout.headRows + askedLines + (footerShown ? 1 : 0)) * pitch : 0;

  const body: BodyContext = {
    registry,
    hook,
    layout,
    selectable,
    gridMode,
    empty,
    rowProps,
    baseId,
    formats,
    wording,
    pageSize,
    heldLines,
    filler: pageFiller(heldLines, shownLines, pageSize, columnCount),
  };
  const shown = error !== undefined ? { body: errorBody(body, error, hook.retry), empty: true } : renderBody(body, loading, stale);

  /* Once the reader has set every column's width, the table is as wide as they
     add up to: stretched over the frame, no edge would stay where it was put.
     Declared widths alone still share the frame, and so do the others while the
     column that takes up the room is hidden. */
  const roomHidden = registry.columns.ordered().some((e) => e.spec.flex !== undefined && snapshot.widths[e.spec.id] === undefined && !dataColumns.includes(e));
  const held =
    !roomHidden &&
    dataColumns.every((e) => snapshot.widths[e.spec.id] !== undefined) && dataColumns.some((e) => snapshot.widths[e.spec.id] !== e.spec.width);

  return (
    <>
      {snapshot.server && selectable && <MatchOffer hook={hook} />}
      <div
        ref={virtual?.scrollRef}
        onScroll={(event) => {
          virtual?.onScroll();
          if (lines && stickyHeader) markStuck(event.currentTarget);
          if (blocks.start || blocks.end) markUnder(event.currentTarget);
          markBeyond(event.currentTarget, blocks);
        }}
        /* A click on text leaves the focus on <body>, outside the table, where
           Ctrl+C would never reach onCopyKey: the frame takes it. */
        tabIndex={-1}
        onKeyDown={onCopyKey}
        onAnimationEnd={(event) => (event.target as Element).removeAttribute("data-copied")}
        className={styles.scroll}
        style={
          maxHeight
            ? { maxHeight }
            : heldHeight
              ? ({ "--_table-held": `${heldHeight}px` } as CSSProperties)
              : undefined
        }
      >
        {/* Every control in the table is small: a row is one pitch tall, and a
            control of the regular size would not fit it (ADR-0042). */}
        <ControlSizeProvider size="sm">
        <table
          ref={tableRef}
          role={lines || entries ? "treegrid" : gridMode ? "grid" : undefined}
          aria-multiselectable={gridMode && selectable ? true : undefined}
          aria-colcount={gridMode ? columnCount : undefined}
          aria-readonly={gridMode && !dataColumns.some((e) => e.spec.edit !== undefined) ? true : undefined}
          onKeyDown={gridEvents?.onKeyDown}
          onFocus={(event) => {
            gridEvents?.onFocus(event);
            /* A cell of the grid finds its successor itself (`GridFocus`). */
            if (!gridEvents || !(event.target as Element).closest("[data-grid-line]")) holdFocus(registry, event);
          }}
          onClick={(event) => {
            gridEvents?.onClick(event);
            if (onCurrentRowChange) chooseRow(event, hook.rowKey, onCurrentRowChange);
            if (rowHref) followRow(event);
          }}
          onAuxClick={rowHref && followRow}
          onMouseDown={rowHref && holdRowPress}
          onBlur={(event) => {
            gridEvents?.onBlur(event);
            releaseFocus(registry, event);
          }}
          data-depth={lines ? grouping.length : undefined}
          style={lines ? ({ "--_table-header-levels": grouping.length - 1 } as CSSProperties) : undefined}
          {...name}
          /* With virtualisation not every row stands in the document; plus one
             for the header row and one for the footer row, which count per ARIA. */
          aria-rowcount={layout.numbered ? layout.rowTotal + layout.headRows + (footerShown ? 1 : 0) : undefined}
          aria-busy={loading || undefined}
          data-stale={stale || undefined}
          className={cx(
            styles.table,
            resolvedDensity === "compact" && styles.compact,
            stickyHeader && styles.sticky,
            striped && styles.striped,
            gridMode && styles.grid,
            footerAtEdge && styles.reaching,
            held && styles.ownWidth,
          )}
        >
          <HeadRow registry={registry} hook={hook} layout={layout} props={props} wording={wording} />
          {gridEvents?.note && <DraftLine message={gridEvents.note.message} columns={columnCount} wording={wording} save={gridEvents.context.save} discard={gridEvents.context.discard} />}
          <GridContext value={gridEvents ? { ...gridEvents.context, hook, wording } : null}>
            <CurrentRowContext value={{ key: currentRow, report: onCurrentRowChange && ((row) => onCurrentRowChange(hook.rowKey(row), row)), rowHref, renderRowLink }}>
              {fresh && newRowBody(body, fresh)}
              <BranchSpeech value={sayBranch}>{shown.body}</BranchSpeech>
            </CurrentRowContext>
          </GridContext>
          {footerShown && <FootRow registry={registry} hook={hook} layout={layout} gridMode={gridMode} formats={formats} wording={wording} />}
        </table>
        </ControlSizeProvider>
        {(shown.empty || gridEvents?.note) && <ViewWidth table={tableRef} />}
        {pageSize > 0 && <HeldHeight table={tableRef} />}
        <Beyond table={tableRef} blocks={blocks} />
        <CutValueTip table={tableRef} />
        <PinPlacement
          table={tableRef}
          blocks={pinned}
          endHeld={layout.endHeld}
          onSticking={(next) => setSticking((now) => (now.start === next.start && now.end === next.end ? now : next))}
          pinnedKeys={dataColumns.filter((e) => pins[e.spec.id]).map((e) => e.key).join("|")}
        />
        {gridMode && (
          <GridFocus
            table={tableRef}
            grid={grid}
            lines={gridLinesNow}
            ids={gridIds}
            editable={dataColumns.some((e) => e.spec.edit !== undefined) ? gridEvents?.editable : undefined}
            note={gridEvents?.note ? (gridEvents.note.message ?? wording.saveOrDiscardFirst) : undefined}
            outside={gridEvents?.outside}
            settle={gridEvents?.settle}
            hold={gridEvents?.hold}
            registry={registry}
          />
        )}
      </div>
      {registry.tree && (
        <VisuallyHidden aria-live="polite" aria-atomic="true">
          {branchSaid}
        </VisuallyHidden>
      )}
      {registry.rowAdding && !registry.showsToolbar() && (
        <div className={styles.newRowBar}>
          <NewRowButton registry={registry} />
        </div>
      )}
    </>
  );
}
