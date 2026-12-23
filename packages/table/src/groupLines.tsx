/* The lines of a grouped table (ADR-0029).

   A group header heads a group of an outer level: its value and count in the
   first cell, stretched over every leading column without an aggregate, then
   the group's aggregates in their columns. The innermost level is a span: its
   grouping column stands first and shows the value on the group's first row -
   a cell in every row, never a `rowspan`, because a spanning cell could not be
   cut by a page or a virtual window. Folded, a span is one line.

   Relations: a group header is exactly one row high, every level has one fold slot of
   20 px, and a line is only as strong as the boundary it draws. */

import { useRef } from "react";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { Checkbox, announce } from "@umriss-ui/core";
import type { Formats, Wording } from "@umriss-ui/core";
import { cx, sideClass } from "./cx";
import { AggregateValue, aggregateIsNumeric, aggregateSide } from "./aggregateValue";
import { useCountTo } from "./motion";
import type { ColumnEntry, HookSnapshot } from "./registry";
import { aggregate, periodText, sizeOf } from "./model/grouping";
import type { Line, RowGroup } from "./model/grouping";
import { asText } from "./values";
import { pinnedCell, withEdge } from "./pinned";
import { groupEdges } from "./columnGroup";
import type { PinnedCell } from "./pinned";
import type { PinBlocks } from "./model/pinning";
import { groupLineLayout } from "./model/gridWalk";
import styles from "./Table.module.css";

/** A group's value as text - for the fold's name and wherever no presentation
    stands. */
export function groupText(entry: ColumnEntry | undefined, value: unknown, formats: Formats, wording: Wording, hook: HookSnapshot): string {
  if (value === undefined) return wording.groupNoValue;
  const spec = entry?.spec;
  if (spec?.group && value instanceof Date) return periodText(spec.group, value, formats, wording, formats.timeZone);
  const format = !entry || spec?.ownGroupValue ? undefined : hook.writtenFormat(entry, [value]);
  return asText(value, format, formats, wording) ?? String(value);
}

/** A group's value as it appears: through the column's presentation where the
    group is the column's own value, otherwise as text. */
function GroupValue({ entry, group, formats, wording, hook }: { entry: ColumnEntry | undefined; group: RowGroup<unknown>; formats: Formats; wording: Wording; hook: HookSnapshot }) {
  const spec = entry?.spec;
  if (group.value !== undefined && spec?.presentation && !spec.ownGroupValue && !spec.group) {
    return <>{(spec.presentation as (v: unknown, z: unknown) => ReactNode)(group.value, group.rows[0])}</>;
  }
  return <>{groupText(entry, group.value, formats, wording, hook)}</>;
}

/** The fold of a group - of every group, one of a single row as well. The
    arrows fold as in a tree: left folds, or goes to the group around it;
    right unfolds. */
function Fold({
  group,
  parent,
  entry,
  open,
  hook,
  formats,
  wording,
}: {
  group: RowGroup<unknown>;
  /** The group around it, for the left arrow. */
  parent: RowGroup<unknown> | undefined;
  entry: ColumnEntry | undefined;
  open: boolean;
  hook: HookSnapshot;
  formats: Formats;
  wording: Wording;
}) {
  const name = groupText(entry, group.value, formats, wording, hook);
  const count = formats.count(sizeOf(group));
  const toggle = (at: Element) => {
    announce(open ? wording.groupFolded(name) : wording.groupOpened(name), at);
    hook.publicSnapshot.toggleFold(group.path);
  };
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    /* With Alt the arrows fold or unfold every group of the level, as Alt-click does. */
    if (event.altKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      foldSiblings(group, event.key === "ArrowLeft", hook);
      return;
    }
    if (event.key === "ArrowRight" && !open) {
      event.preventDefault();
      toggle(event.currentTarget);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (open) toggle(event.currentTarget);
      else if (parent) {
        const table = event.currentTarget.closest("table");
        const target = Array.from(table?.querySelectorAll<HTMLButtonElement>("[data-fold-path]") ?? []).find(
          (b) => b.dataset.foldPath === parent.path,
        );
        target?.focus();
      }
    }
  };
  return (
    <button
      type="button"
      className={cx(styles.fold, !open && styles.foldClosed)}
      data-fold-path={group.path}
      aria-expanded={open}
      aria-label={open ? wording.foldGroup(name, count) : wording.unfoldGroup(name, count)}
      onKeyDown={handleKeyDown}
      onClick={(event) => {
        if (!event.altKey) return toggle(event.currentTarget);
        foldSiblings(group, open, hook);
      }}
    >
      <FoldMark />
    </button>
  );
}

/** A group header's count, counting to its new value while the user filters. */
function Count({ value, formats }: { value: number; formats: Formats }) {
  const node = useRef<HTMLSpanElement>(null);
  useCountTo(node, value, formats.count);
  return (
    <span ref={node} className={styles.groupCount}>
      {formats.count(value)}
    </span>
  );
}

/** The box that selects every row of a group - checked when all are,
    indeterminate when some are. */
function GroupCheckbox({ group, entry, hook, formats, wording }: { group: RowGroup<unknown>; entry: ColumnEntry | undefined; hook: HookSnapshot; formats: Formats; wording: Wording }) {
  const { selection, server } = hook.publicSnapshot;
  /* A server's group holds rows the table does not: its box chooses the group,
     as a state in the request's terms, not the page's part of it. */
  if (server) {
    const chosen = hook.chosenGroup?.path === group.path;
    return (
      <Checkbox
        aria-label={wording.selectGroup(groupText(entry, group.value, formats, wording, hook))}
        checked={chosen && hook.chosenGroup!.except.length === 0}
        indeterminate={chosen && hook.chosenGroup!.except.length > 0}
        onCheckedChange={() => hook.chooseGroup(chosen ? null : { path: group.path, count: sizeOf(group) })}
      />
    );
  }
  const keys = group.rows.map(hook.rowKey);
  const chosen = keys.filter((k) => selection.isSelected(k)).length;
  const all = chosen === keys.length;
  return (
    <Checkbox
      aria-label={wording.selectGroup(groupText(entry, group.value, formats, wording, hook))}
      checked={all}
      indeterminate={chosen > 0 && !all}
      onCheckedChange={() => {
        for (const key of keys) if (selection.isSelected(key) === all) selection.toggle(key);
      }}
    />
  );
}

/* Alt on a fold folds - or unfolds - every group of its level. */
function foldSiblings(group: RowGroup<unknown>, open: boolean, hook: HookSnapshot) {
  const snapshot = hook.publicSnapshot;
  const siblings: RowGroup<unknown>[] = [];
  const walk = (groups: readonly RowGroup<unknown>[]) => {
    for (const g of groups) {
      if (g.level === group.level) siblings.push(g);
      else walk(g.groups);
    }
  };
  walk(hook.tableState.groups ?? []);
  for (const g of siblings) {
    if (snapshot.folded.includes(g.path) === open) continue;
    snapshot.toggleFold(g.path);
  }
}

/** The span cell of a row - its value on the group's first row only. */
export function SpanCell({
  line,
  entry,
  selectable,
  pin,
  hook,
  formats,
  wording,
}: {
  line: Extract<Line<unknown>, { kind: "row" }> & { span: RowGroup<unknown> };
  entry: ColumnEntry | undefined;
  selectable: boolean;
  pin: PinnedCell;
  hook: HookSnapshot;
  formats: Formats;
  wording: Wording;
}) {
  const group = line.span;
  return (
    <td className={cx(styles.td, styles.spanCell, pin.className)} style={pin.style}>
      {line.first && (
        <span className={styles.spanValue}>
          {selectable && (
            <span className={styles.spanSelect}>
              <GroupCheckbox group={group} entry={entry} hook={hook} formats={formats} wording={wording} />
            </span>
          )}
          <Fold group={group} parent={line.parents.at(-1)} entry={entry} open hook={hook} formats={formats} wording={wording} />
          <span className={styles.spanText} title={groupText(entry, group.value, formats, wording, hook)}>
            <GroupValue entry={entry} group={group} formats={formats} wording={wording} hook={hook} />
            {line.continued && <span className={styles.continued}>{wording.groupContinued}</span>}
          </span>
          <span className={styles.groupCount}>{formats.count(sizeOf(group))}</span>
        </span>
      )}
    </td>
  );
}

/** A group header or a folded span: one line for a whole group. */
export function GroupLine({
  line,
  index,
  absolute,
  ariaRow,
  spanEntry,
  levelEntry,
  columns,
  controlColumns,
  blocks,
  selectable,
  hasActions,
  total,
  siblings,
  depth,
  hook,
  formats,
  wording,
  grid,
}: {
  line: Extract<Line<unknown>, { kind: "header" | "folded" }>;
  /** Grid mode: the line names itself for the walk. */
  grid: boolean;
  /** Whether the first control column is the selection's. */
  selectable: boolean;
  /** The groups beside it, itself included - for its position. */
  siblings: readonly RowGroup<unknown>[];
  /** How many levels the grouping has. */
  depth: number;
  index: number;
  absolute: number | undefined;
  /** The ARIA row number: the place in the whole set, head rows counted. */
  ariaRow?: number;
  spanEntry: ColumnEntry | undefined;
  /** The column or group key of the group's level. */
  levelEntry: ColumnEntry | undefined;
  columns: readonly ColumnEntry[];
  controlColumns: number;
  /** The pinned blocks of the table, in cells of its head row. */
  blocks: PinBlocks;
  hasActions: boolean;
  /** The filtered set - what a share is a share of. */
  total: readonly unknown[];
  hook: HookSnapshot;
  formats: Formats;
  wording: Wording;
}) {
  const { group } = line;
  const header = line.kind === "header";
  const open = header && !hook.publicSnapshot.folded.includes(group.path);
  /* The leading run without an aggregate carries the label or the count; the
     arithmetic is the walk's too (`groupLineLayout`). */
  const { lead, labelColumns, countColumns } = groupLineLayout({
    controls: controlColumns,
    span: spanEntry !== undefined,
    aggregates: columns.map((e) => e.spec.aggregate !== undefined),
    actions: hasActions,
    blocks,
  });
  const rest = columns.slice(lead);
  const edges = groupEdges(columns);
  const before = controlColumns + (spanEntry ? 1 : 0);
  const pinAt = (first: number, last = first) => pinnedCell(blocks, first, last);
  const filler = (columnsCovered: number) =>
    lead - columnsCovered > 0 && <td className={styles.td} colSpan={lead - columnsCovered} />;
  /* One share bar per group header, under the first sum: the figure groups are
     compared by. A bar under every sum would be decoration, not a statement.
     A server's table has no filtered set to divide by. */
  const shareColumn = columns.find((e) => e.spec.aggregate === "sum" && e.spec.share !== false);
  const virtual = absolute !== undefined;

  const label = (
    <span className={styles.groupLabel}>
      <Fold group={group} parent={line.parents.at(-1)} entry={levelEntry} open={open} hook={hook} formats={formats} wording={wording} />
      <span className={styles.groupValue}>
        <GroupValue entry={levelEntry} group={group} formats={formats} wording={wording} hook={hook} />
      </span>
      <Count value={sizeOf(group)} formats={formats} />
      {header && line.continued && <span className={styles.continued}>{wording.groupContinued}</span>}
    </span>
  );

  const partly = hook.publicSnapshot.server && hook.publicSnapshot.pageCount > 1;
  return (
    <tr
      className={cx(header ? styles.groupHeader : styles.groupFolded, virtual && styles.virtualRow)}
      data-line={line.kind}
      data-level={group.level}
      data-motion={absolute !== undefined || !(header && line.continued) ? `${line.kind}:${group.path}` : undefined}
      data-continued={header && line.continued ? "" : undefined}
      data-group-first={header ? undefined : ""}
      data-group={group.path}
      data-grid-line={grid ? `${line.kind}:${group.path}` : undefined}
      data-row={virtual ? absolute : undefined}
      aria-rowindex={ariaRow}
      data-index={index}
      style={header ? ({ "--_table-header-level": group.level } as CSSProperties) : undefined}
      aria-level={header ? group.level + 1 : depth}
      aria-expanded={open}
      /* With pages of a server's groups, the siblings here are the page's only. */
      aria-posinset={partly ? undefined : siblings.indexOf(group) + 1 || undefined}
      aria-setsize={partly ? undefined : siblings.length || undefined}
    >
      {Array.from({ length: controlColumns }, (_, i) => (
        <td key={`c${i}`} className={cx(styles.td, styles.control, pinAt(i).className)} style={pinAt(i).style}>
          {i === 0 && selectable && header && (
            <GroupCheckbox group={group} entry={levelEntry} hook={hook} formats={formats} wording={wording} />
          )}
        </td>
      ))}
      {header ? (
        <>
          <td
            className={cx(styles.td, pinAt(controlColumns, before + labelColumns - 1).className)}
            colSpan={(spanEntry ? 1 : 0) + labelColumns}
            style={{
              ...pinAt(controlColumns, before + labelColumns - 1).style,
              paddingLeft: `calc(var(--u-space-3) + ${group.level * 20}px)`,
            }}
          >
            {label}
          </td>
          {filler(labelColumns)}
        </>
      ) : (
        <>
          <td className={cx(styles.td, styles.spanCell, pinAt(controlColumns).className)} style={pinAt(controlColumns).style}>
            <span className={styles.spanValue}>
              {selectable && (
                <span className={styles.spanSelect}>
                  <GroupCheckbox group={group} entry={spanEntry} hook={hook} formats={formats} wording={wording} />
                </span>
              )}
              <Fold group={group} parent={line.parents.at(-1)} entry={spanEntry} open={false} hook={hook} formats={formats} wording={wording} />
              <span className={styles.spanText}>
                <GroupValue entry={spanEntry} group={group} formats={formats} wording={wording} hook={hook} />
              </span>
              <span className={styles.groupCount}>{formats.count(sizeOf(group))}</span>
            </span>
          </td>
          {countColumns > 0 && (
            <td
              className={cx(styles.td, styles.foldedCount, pinAt(before, before + countColumns - 1).className)}
              style={pinAt(before, before + countColumns - 1).style}
              colSpan={countColumns}
            >
              {wording.entries(sizeOf(group), formats.count(sizeOf(group)))}
            </td>
          )}
          {filler(countColumns)}
        </>
      )}
      {rest.map((entry, i) => (
        <AggregateCell
          key={entry.key}
          pin={withEdge(pinAt(before + lead + i), edges.has(entry))}
          entry={entry}
          group={group}
          share={header && entry === shareColumn && !hook.publicSnapshot.server}
          total={total}
          hook={hook}
          formats={formats}
          wording={wording}
        />
      ))}
      {hasActions && (
        <td className={cx(styles.td, pinAt(blocks.count - 1).className)} style={pinAt(blocks.count - 1).style} />
      )}
    </tr>
  );
}

/* The sum a share bar divides by: once per filtered set, column and the
   function the column reads its values with. */
const wholes = new WeakMap<readonly unknown[], Map<ColumnEntry, { reader: unknown; sum: unknown }>>();
function wholeOf(entry: ColumnEntry, total: readonly unknown[]): unknown {
  let byEntry = wholes.get(total);
  if (!byEntry) wholes.set(total, (byEntry = new Map()));
  let hit = byEntry.get(entry);
  if (!hit || hit.reader !== entry.spec.value) {
    hit = { reader: entry.spec.value, sum: aggregate({ id: entry.spec.id, read: entry.read, aggregate: "sum" }, total) };
    byEntry.set(entry, hit);
  }
  return hit.sum;
}

function AggregateCell({
  entry,
  pin,
  group,
  share,
  total,
  hook,
  formats,
  wording,
}: {
  pin: PinnedCell;
  entry: ColumnEntry;
  group: RowGroup<unknown>;
  share: boolean;
  total: readonly unknown[];
  hook: HookSnapshot;
  formats: Formats;
  wording: Wording;
}) {
  const { spec } = entry;
  if (!spec.aggregate) return <td className={cx(styles.td, pin.className)} style={pin.style} />;
  let bar: ReactNode = null;
  if (share && spec.aggregate === "sum" && spec.share !== false) {
    const whole = wholeOf(entry, total);
    const part = group.aggregates[spec.id];
    if (typeof whole === "number" && whole > 0 && typeof part === "number" && part > 0) {
      const share = Math.min(1, part / whole);
      bar = (
        <span className={styles.shareBar} style={{ width: `${Math.max(2, Math.round(share * 64))}px` }} aria-hidden="true" />
      );
    }
  }
  /* A server's group has the value it was given, over rows the table does not hold - the
     footer's way: aligned by the page's rows, the value taken as it is. */
  const served = group.size !== undefined;
  const value = { value: group.aggregates[spec.id] };
  const rows = served ? total : group.rows;
  const written = <AggregateValue entry={entry} rows={rows} {...(served ? { given: value } : { known: value })} hook={hook} formats={formats} wording={wording} />;
  return (
    <td className={cx(styles.td, aggregateIsNumeric(entry, rows, served ? undefined : value) && styles.numeric, sideClass(aggregateSide(entry, rows, served ? undefined : value)), styles.aggregateCell, pin.className)} style={pin.style} data-aggregate={typeof spec.aggregate === "function" ? "own" : spec.aggregate}>
      {bar ? (
        <span className={styles.shareHost}>
          {written}
          {bar}
        </span>
      ) : (
        written
      )}
    </td>
  );
}

/** The fold's chevron - a group's and a tree row's, one glyph for "a level
    opens here". */
export function FoldMark() {
  return (
    <svg viewBox="0 0 10 10" width="12" height="12" aria-hidden="true">
      <path d="M2.5 3.75 5 6.25 7.5 3.75" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
