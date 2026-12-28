/* A body row and its cells: the selection box, the expander, a grouped row's
   span, the value cells, the actions cell and the detail line beneath. */

import { useContext, useEffect, useLayoutEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { AngleGlyph, Button, Checkbox, Spinner } from "@umriss-ui/core";
import type { FlatteningEntry, Formats, Wording } from "@umriss-ui/core";
import { cx, sideClass } from "./cx";
import type { HookSnapshot, Registry, ColumnEntry } from "./registry";
import type { RowKey, TableProps } from "./types";
import { asText, isAbsent, isBlank, isRightAligned, sideOf } from "./values";
import { sizeOf } from "./model/grouping";
import type { Line } from "./model/grouping";
import { SpanCell } from "./groupLines";
import { Absent } from "./aggregateValue";
import { watchViewWidth } from "./scrollArea";
import { pinnedCell, withEdge } from "./pinned";
import { groupEdges } from "./columnGroup";
import type { PinnedCell } from "./pinned";
import type { PinBlocks } from "./model/pinning";
import { rowLine } from "./model/gridWalk";
import { CellEditor, GridContext, NEW_LINE, useCellEditor } from "./grid";
import { RowActionsCell, RowDraftButtons } from "./rowActions";
import { BranchSpeech, TreeCellContent, detailOf } from "./tree";
import type { TreeDetail, TreeSetup } from "./tree";
import { TabStopContext } from "./virtualBody";
import { CurrentRowContext, rowOfElement } from "./currentRow";
import { addressOf } from "./rowLink";
import styles from "./Table.module.css";

/** The name of a row: the text of its row header. Without a row header its key
    - better than a box that says "not selected". */
export function rowName(
  row: unknown,
  header: ColumnEntry | undefined,
  hook: HookSnapshot,
  formats: Formats,
  wording: Wording,
): string {
  if (!header) return String(hook.rowKey(row));
  const value = header.read(row);
  if (isAbsent(value)) return wording.cellAbsentValue;
  if (isBlank(value)) return wording.blankValue;
  return asText(value, hook.writtenFormat(header, [value]), formats, wording) ?? String(hook.rowKey(row));
}

/* ====================================================================== */
/* Row, cell, footer cell                                                   */
/* ====================================================================== */

export function Row({
  row,
  index,
  absolute,
  ariaRow,
  registry,
  hook,
  columns,
  header,
  selectable,
  actions,
  blocks,
  columnCount,
  rowProps,
  baseId,
  formats,
  wording,
  line,
  tree,
  spanEntry,
  grid,
  trailing,
  fresh = false,
}: {
  /** Tree rows: where the row stands in the tree. */
  tree?: TreeSetup;
  row: unknown;
  /** Grid mode: the cells are the stops, not the row. */
  grid: boolean;
  /** The actions column stands - the row actions, a Row draft's buttons, Delete. */
  trailing: boolean;
  /** A new row (ADR-0036): no key yet, nothing to select, expand or delete. */
  fresh?: boolean;
  index: number;
  absolute: number | undefined;
  /** The ARIA row number: the place in the whole set, head rows counted. */
  ariaRow?: number;
  registry: Registry;
  hook: HookSnapshot;
  columns: readonly ColumnEntry[];
  /** In a grouped table: the row's line, whose span stands first. */
  line?: Extract<Line<unknown>, { kind: "row" }>;
  spanEntry?: ColumnEntry;
  header: ColumnEntry | undefined;
  selectable: boolean;
  actions: ReturnType<Registry["actions"]["ordered"]>;
  blocks: PinBlocks;
  columnCount: number;
  rowProps: TableProps<unknown, RowKey>["rowProps"];
  baseId: string;
  formats: Formats;
  wording: Wording;
}) {
  const tabStop = useContext(TabStopContext);
  const current = useContext(CurrentRowContext);
  const snapshot = hook.publicSnapshot;
  const key = fresh ? NEW_LINE : hook.rowKey(row);
  /* The link stands in the row header: grouped by it or with it hidden, the row
     has none and is a plain one. */
  const href = fresh || !columns.some((e) => e.spec.rowHeader) ? undefined : addressOf(current.rowHref, row);
  const name = fresh ? wording.newRow : rowName(row, header, hook, formats, wording);
  const gridLine = fresh ? NEW_LINE : rowLine(key);
  const editing = useContext(GridContext)?.editing;
  const draft = editing?.row === true && editing.line === gridLine;
  const detail = registry.detail;
  const entry = fresh ? undefined : tree?.entry(row);
  const shownDetail = fresh ? null : detailOf(registry, snapshot, row, key, entry);
  const hasDetail = shownDetail !== null;
  const open = shownDetail?.open ?? false;
  const detailContent = shownDetail?.content;
  const detailId = `${baseId}-detail-${index}`;
  const { className: rowClass, ...data } = rowProps?.(row) ?? {};

  const virtual = absolute !== undefined;
  const group = line ? (line.span ?? line.parents.at(-1))! : undefined;
  const expanderColumn = detail !== null && !tree;
  const controls = (selectable ? 1 : 0) + (expanderColumn ? 1 : 0);
  const leading = controls + (spanEntry ? 1 : 0);
  const pinAt = (at: number) => pinnedCell(blocks, at);
  const edges = groupEdges(columns);
  const opens = entry !== undefined && entry.branch && !entry.empty;
  /* A branch being loaded (null) or whose loading failed (the message). */
  const branchState = opens && entry.expanded && entry.unloaded ? hook.branchStatus.get(key) : undefined;
  const sayBranch = useContext(BranchSpeech);
  /* The words that a branch is loading, while it is. */
  const awaited = useRef<string | null>(null);
  const unloaded = entry?.unloaded;
  useEffect(() => {
    if (branchState === null) {
      awaited.current = wording.branchLoading(name);
      sayBranch(awaited.current);
    } else if (typeof branchState === "string") {
      // Failed: the alert says so, and the same words at the next try are to be a change.
      awaited.current = null;
      sayBranch("");
    } else if (awaited.current !== null && !unloaded) {
      awaited.current = null;
      sayBranch(wording.branchLoaded(name));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per change of the branch's loading
  }, [branchState, unloaded]);
  /* A row that leaves the window while its branch loads takes its words with it. */
  useEffect(
    () => () => {
      const mine = awaited.current;
      if (mine !== null) sayBranch((said) => (said === mine ? "" : said));
    },
    [sayBranch],
  );

  return (
    <>
      <tr
        {...data}
        ref={(el) => {
          if (!el) return;
          /* The element outlives a change of the row's address. */
          if (current.report && !fresh && href === undefined) rowOfElement.set(el, row);
          else rowOfElement.delete(el);
        }}
        aria-selected={grid && selectable && !fresh ? hook.isPicked(key) : undefined}
        aria-current={!fresh && current.key === key ? "true" : undefined}
        data-current={!fresh && current.key === key ? "" : undefined}
        className={cx(
          rowClass,
          virtual && styles.virtualRow,
          entry && styles.treeRow,
          opens && styles.branchRow,
          entry?.pathOnly && styles.pathRow,
        )}
        data-before-root={entry && !open && tree?.beforeRoot(key) ? "" : undefined}
        data-row={virtual ? absolute : undefined}
        data-line={line ? "row" : undefined}
        data-motion={key}
        data-selected={selectable && hook.isPicked(key) ? "" : undefined}
        data-group-first={line?.first ? "" : undefined}
        data-group={group?.path}
        aria-level={line ? line.parents.length + 1 : entry ? entry.level + 1 : undefined}
        /* A server's group whose rows are not all here: a count over the page's part would be a wrong one. */
        aria-posinset={group ? (sizeOf(group) === group.rows.length ? group.rows.indexOf(row) + 1 : undefined) : entry?.position}
        aria-setsize={group ? (sizeOf(group) === group.rows.length ? group.rows.length : undefined) : entry?.siblings}
        aria-expanded={opens ? entry.expanded : undefined}
        aria-busy={branchState === null ? true : undefined}
        data-branch={opens ? (entry.expanded ? "open" : "closed") : undefined}
        tabIndex={virtual && !grid ? (absolute === tabStop ? 0 : -1) : undefined}
        data-link={href !== undefined ? "" : undefined}
        data-grid-line={grid ? gridLine : undefined}
        data-draft={draft ? "" : undefined}
        data-even={virtual && absolute % 2 === 1 ? "" : undefined}
        aria-rowindex={ariaRow}
      >
        {fresh && Array.from({ length: controls + (spanEntry ? 1 : 0) }, (_, i) => (
          <td key={i} className={cx(styles.td, i < controls && styles.control, pinAt(i).className)} style={pinAt(i).style} />
        ))}
        {!fresh && selectable && (
          <td
            className={cx(styles.td, styles.control, pinAt(0).className)}
            style={pinAt(0).style}
            onMouseDown={(event) => event.shiftKey && event.preventDefault()}
          >
            <Checkbox
              aria-label={wording.selectRow(name)}
              checked={hook.isPicked(key)}
              onChange={(event) => hook.pick(key, (event.nativeEvent as MouseEvent).shiftKey === true)}
              onKeyDown={(event) => {
                /* A click from the keyboard carries Shift unreliably: the key is read itself. */
                if (event.key !== " " || !event.shiftKey) return;
                event.preventDefault();
                hook.pick(key, true);
              }}
              onKeyUp={(event) => event.key === " " && event.shiftKey && event.preventDefault()}
            />
          </td>
        )}
        {!fresh && expanderColumn && (
          <td className={cx(styles.td, styles.control, pinAt(controls - 1).className)} style={pinAt(controls - 1).style}>
            {hasDetail && (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={open ? detailId : undefined}
                aria-label={open ? wording.collapseRowNamed(name) : wording.expandRowNamed(name)}
                className={cx(styles.expander, open && styles.expanderOpen)}
                onClick={() => snapshot.toggleRow(key)}
              >
                <AngleGlyph />
              </button>
            )}
          </td>
        )}
        {line && line.span && (
          <SpanCell
            line={{ ...line, span: line.span }}
            entry={spanEntry}
            selectable={selectable}
            pin={pinAt(controls)}
            hook={hook}
            formats={formats}
            wording={wording}
          />
        )}
        {columns.map((e, i) => (
          <Cell
            key={e.key}
            entry={e}
            row={row}
            kind={registry.kindOf(e, hook.rows)}
            format={registry.shownFormat(e, hook.rows, formats.timeZone)}
            pin={withEdge(pinAt(leading + i), edges.has(e))}
            formats={formats}
            wording={wording}
            line={gridLine}
            isCurrent={!fresh && current.key === key}
            href={href}
            rowName={name}
            width={snapshot.widths[e.spec.id]}
            tree={
              entry && e === tree?.column
                ? { setup: tree, entry, detail: hasDetail && !opens ? { open, toggle: () => snapshot.toggleRow(key) } : undefined }
                : undefined
            }
          />
        ))}
        {trailing && (
          <ActionsTd
            draft={draft}
            actions={fresh ? [] : actions}
            row={row}
            name={name}
            wording={wording}
            line={gridLine}
            pin={pinAt(columnCount - 1)}
          />
        )}
      </tr>
      {branchState !== undefined && (
        <DetailRow
          id={`${baseId}-branch-${index}`}
          group={group?.path}
          gridLine={undefined}
          beforeRoot={undefined}
          colSpan={columnCount}
          entry={entry}
        >
          <div className={styles.branchLine}>
            {branchState === null ? (
              <span role="status" aria-live="off" className={styles.branchLoading}>
                <Spinner size={14} aria-hidden="true" />
                {wording.branchLoading(name)}
              </span>
            ) : (
              <>
                <span role="alert">{branchState}</span>
                <Button size="sm" variant="ghost" onClick={() => hook.retryBranch(key)}>
                  {wording.tryAgain}
                </Button>
              </>
            )}
          </div>
        </DetailRow>
      )}
      {open && (
        <DetailRow
          id={detailId}
          group={group?.path}
          gridLine={grid ? `detail:${key}` : undefined}
          beforeRoot={entry && tree?.beforeRoot(key) ? "" : undefined}
          colSpan={columnCount}
          entry={entry}
        >
          {detailContent}
        </DetailRow>
      )}
    </>
  );
}

/* The row's last cell; a Row draft's buttons stand in it, and what the row
   carries at rest holds its height, unseen, under them. */
function ActionsTd({
  draft,
  actions,
  row,
  name,
  wording,
  line,
  pin,
}: {
  draft: boolean;
  actions: ReturnType<Registry["actions"]["ordered"]>;
  row: unknown;
  name: string;
  wording: Wording;
  line: string;
  pin: PinnedCell;
}) {
  return (
    <td className={cx(styles.td, styles.actionsCell, pin.className, draft && styles.editing)} style={pin.style}>
      {draft ? (
        <>
          <RowDraftButtons name={name} wording={wording} />
          {/* What the row carries at rest holds its height, unseen, under the draft's buttons. */}
          <span className={styles.held} aria-hidden="true">
            <RowActionsCell actions={actions} row={row} name={name} wording={wording} line={line} />
          </span>
        </>
      ) : (
        <RowActionsCell actions={actions} row={row} name={name} wording={wording} line={line} />
      )}
    </td>
  );
}

/* The line under an open row that holds its detail; in a tree it hangs on the
   row's level. */
function DetailRow({
  id,
  group,
  gridLine,
  beforeRoot,
  colSpan,
  entry,
  children,
}: {
  id: string;
  group: string | undefined;
  gridLine: string | undefined;
  beforeRoot: string | undefined;
  colSpan: number;
  entry: FlatteningEntry<unknown, RowKey> | undefined;
  children: ReactNode;
}) {
  const cell = useRef<HTMLTableCellElement>(null);
  useLayoutEffect(() => watchViewWidth(cell.current?.closest("table")?.parentElement), []);
  useLayoutEffect(() => watchDetail(cell.current!.firstElementChild!), []);
  /* Where a tree's column begins: the rail hangs under its fold, wherever columns stand before it. */
  useLayoutEffect(() => {
    const own = cell.current;
    const tree = own?.parentElement?.previousElementSibling?.querySelector(`.${styles.treeCell}`)?.closest("th, td");
    if (!own || !(tree instanceof HTMLElement)) return;
    own.style.setProperty("--_table-tree-at", `${tree.offsetLeft + parseFloat(getComputedStyle(tree).paddingLeft)}px`);
  });
  return (
    <tr id={id} className={styles.detailRow} data-group={group} data-grid-line={gridLine} data-before-root={beforeRoot}>
      <td
        ref={cell}
        colSpan={colSpan}
        className={cx(styles.detailCell, entry && styles.treeDetail)}
        style={entry ? ({ "--_table-tree-level": entry.level } as CSSProperties) : undefined}
      >
        <div className={styles.detailView}>{entry ? <div className={styles.treeDetailRail}>{children}</div> : children}</div>
      </td>
    </tr>
  );
}

/* A detail scrolls only while what it holds is wider than it: a scroll area
   cuts a menu or a suggestion list that reaches out below it. Asked when a size
   or the content changes, not when something opens over the detail - and in the
   next frame: the answer changes the detail's height, which inside the
   observer's own call is an error event on the window. */
function watchDetail(view: Element) {
  const measure = () => {
    view.toggleAttribute("data-wide", false);
    view.toggleAttribute("data-wide", view.scrollWidth > view.clientWidth);
  };
  measure();
  if (typeof ResizeObserver === "undefined") return;
  let frame = 0;
  const later = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(measure);
  };
  const sizes = new ResizeObserver(later);
  for (const element of [view, ...view.children]) sizes.observe(element);
  const content = new MutationObserver(later);
  content.observe(view, { childList: true, characterData: true, subtree: true });
  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    content.disconnect();
  };
}

function Cell({
  entry,
  row,
  kind,
  format,
  pin,
  formats,
  wording,
  line,
  isCurrent,
  href,
  rowName,
  tree,
  width,
}: {
  /** The row's address: the row header's content is then a link to it. */
  href: string | undefined;
  /** The row is the application's current row. */
  isCurrent: boolean;
  /** Tree rows: this cell carries the indent and the fold. */
  tree?: { setup: TreeSetup; entry: FlatteningEntry<unknown, RowKey>; detail?: TreeDetail };
  entry: ColumnEntry;
  row: unknown;
  kind: ReturnType<Registry["kindOf"]>;
  /** The format the cell is written in: the column's own, or the day alone for a column of midnights. */
  format: ReturnType<Registry["shownFormat"]>;
  pin: PinnedCell;
  formats: Formats;
  wording: Wording;
  /** The line the cell stands in - what an edit names it by. */
  line: string;
  /** The row's name, for its editor's. */
  rowName: string;
  /** The column's width - given, dragged or fitted: its value is that wide,
      never wider and never narrower. */
  width: number | undefined;
}) {
  const { spec } = entry;
  const value = entry.read(row);
  const rightAligned = isRightAligned(kind, spec.rightAligned);
  const editor = useCellEditor(line, spec.id);
  /* A cell that edits says so under the pointer (ADR-0036): a text cursor over
     what is typed, a pointer over what is picked. */
  const gridMode = useContext(GridContext) !== null;
  const editKind = !gridMode || spec.edit === undefined ? undefined : spec.edit === "text" || spec.edit === "number" ? "type" : "pick";

  let content: ReactNode;
  if (isAbsent(value)) {
    /* children is not called for an absent value - that is what its parameter
       is typed without null for. */
    const own = typeof spec.absent === "function" ? (spec.absent as (z: unknown) => ReactNode)(row) : spec.absent;
    content = own ?? <Absent wording={wording} />;
  } else if (spec.presentation) {
    content = (spec.presentation as (w: unknown, z: unknown) => ReactNode)(value, row);
  } else {
    content = asText(value, format, formats, wording);
  }
  /* One line, whatever the value is (ADR-0042): the box neither wraps nor
     grows the row, and what does not fit ends in an ellipsis that the tip
     completes. Beneath an editor it stays, unseen, to hold the cell's size. */
  const text = typeof content === "string";
  content = (
    <div
      className={cx(styles.value, text && styles.valueText, (width !== undefined || spec.flex !== undefined) && styles.sized, editor && styles.editingValue)}
      /* Contained, the box answers the layout with the column's width less its
         cell's padding (Table.module.css, `.sized`): the value neither widens
         the column nor lets a narrow page squeeze it. A flex column's share is
         its head's alone (flexWidths.ts): its values answer with nothing. */
      style={width !== undefined ? ({ "--_table-width": `${width}px` } as CSSProperties) : undefined}
      aria-hidden={editor ? true : undefined}
    >
      {content}
    </div>
  );
  /* A row with an address has a link in its header, in a grid too. Otherwise
     a native table reaches the row by the keyboard through its header, which
     is then a button; a grid walks its cells and Enter reports instead. The
     table's own controls of the cell - a tree's fold - stand beside it. */
  const { report, renderRowLink } = useContext(CurrentRowContext);
  if (spec.rowHeader && href !== undefined) {
    content = renderRowLink ? (
      renderRowLink({ href, className: styles.rowLink!, children: content }, row)
    ) : (
      <a href={href} className={styles.rowLink}>
        {content}
      </a>
    );
  } else if (spec.rowHeader && report && !gridMode) {
    content = (
      <button type="button" className={styles.rowButton} aria-current={isCurrent ? "true" : undefined} onClick={() => report(row)}>
        {content}
      </button>
    );
  }
  if (tree) content = <TreeCellContent {...tree} name={rowName} wording={wording}>{content}</TreeCellContent>;

  const Tag = spec.rowHeader ? "th" : "td";
  return (
    <Tag
      scope={spec.rowHeader ? "row" : undefined}
      /* The fold's own label is not part of the row's name. */
      aria-label={spec.rowHeader && tree ? rowName : undefined}
      className={cx(styles.td, rightAligned && styles.numeric, sideClass(sideOf(kind, spec.rightAligned, spec.align)), spec.rowHeader && styles.rowHeader, pin.className, editor && styles.editing)}
      style={pin.style}
      data-edit={editKind}
      data-editing={editor ? spec.id : undefined}
    >
      {editor && <CellEditor entry={entry} row={row} rowName={rowName} grid={editor} />}
      {content}
    </Tag>
  );
}
