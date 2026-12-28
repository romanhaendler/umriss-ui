/* rowlessParts.tsx - the parts that touch no row ("unbound" in the docs): Toolbar, Search, ColumnMenu, Export, Pagination. They need no binding - placed
   inside a table they read that one, outside they take `of={t}`.

   Export hands text to `onExport`; without it, it triggers the download.
   Empty and loading are props of the table (`empty`, `loading`), not parts:
   they are states of the one body. */

import { Fragment, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, useId } from "react";
import type { HTMLAttributes, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { AngleGlyph, Button, Checkbox, EndGlyph, GripGlyph, IconButton, Input, Popover, Select, Tooltip, VisuallyHidden, announce, useFormats, useWording } from "@umriss-ui/core";
import type { ButtonProps, InputProps, RefProp } from "@umriss-ui/core";
import { cx } from "./cx";
import { useConnection } from "./context";
import { warnOnce } from "./dev";
import { TableToolbar } from "./toolbar";
import { useToolbarSize } from "./toolbarSize";
import type { ToolbarSize } from "./toolbarSize";
import { GroupingChoice, FoldChoice } from "./groupingChoice";
import type { PartKind, Registry } from "./registry";
import { dropPlace } from "./columnDrag";
import { orderColumns } from "./model/tableModel";
import { rowsOf } from "./model/grouping";
import type { ExportFormat, TableRef } from "./types";
import { csv, safeFileName } from "./export";
import type { Pin } from "./model/pinning";
import styles from "./Table.module.css";

/** Registers a part at its table for as long as it stands: first during the
    render - idempotently (registry.ts, guarantee 1) - so that the table knows
    what stands there already in the first frame, and then once more from the
    layout effect, which also deregisters it. */
function useRegistration(registry: Registry | undefined, kind: PartKind) {
  const key = useId();
  registry?.register(kind, key);
  useLayoutEffect(() => {
    if (!registry) return;
    registry.register(kind, key);
    registry.commit();
    return () => {
      registry.remove(kind, key);
      registry.commit();
    };
  }, [registry, kind, key]);
}

/* ---------------------------------------------------------------- Toolbar */

/** The props of `Toolbar`. */
export interface ToolbarProps extends Omit<HTMLAttributes<HTMLDivElement>, "children">, RefProp<HTMLDivElement> {
  /** Search, column menu, export – on the left in the table toolbar, before the conditions. */
  children?: ReactNode;
  /** Classes on the table toolbar. */
  className?: string;
  /** The size of every control the table puts into it - search, column menu,
      export, "reset", the bulk actions -: `sm` or `md`. A
      control of your own takes the same size by its own prop. */
  size?: ToolbarSize;
  /** The table, when the table toolbar does not stand inside it. If it then
      stands behind the table in the tree, it registers only after the first
      frame – until then a table with a search or a column filter shows its own
      toolbar. Placed before the table, there is no such change. */
  of?: TableRef;
}

/** The table toolbar: on the left whatever one puts into it, and the conditions
    of the column filters; on the right the ratio of the filtered set to all
    rows and "reset" as long as something restricts, and the count of the
    selection with the bulk actions. A table with a search or a column filter
    has one, even where none stands; where one stands, there is no second. */
export function Toolbar({ children, className, size = "sm", of, ref, ...rest }: ToolbarProps) {
  const connection = useConnection(of, "Toolbar");
  // A toolbar that has been put there registers, so that the table puts up none of its own.
  useRegistration(connection?.registry, "toolbar");
  const registry = connection?.registry;

  return (
    <TableToolbar registry={registry ?? null} className={className} size={size} frame={{ ...rest, ref }}>
      {children}
    </TableToolbar>
  );
}

/* ----------------------------------------------------------------- Search */

/** The props of `Search`. */
export interface SearchProps
  extends Omit<InputProps, "size" | "type" | "value" | "onChange" | "clearable" | "onClear" | "children" | "invalid" | "numeric" | "start" | "end"> {
  /** The placeholder in the field.
      @default the wording's "Search…" */
  placeholder?: string;
  /** Accessible name.
      @default the wording's "Search table" */
  "aria-label"?: string;
  /** Classes on the field. */
  className?: string;
  /** The size of the part: `sm` or `md`.
      @default the size of the toolbar it stands in, `"sm"` outside one */
  size?: ToolbarSize;
  /** Take the rest of the toolbar's line: the parts after the search - column menu, export - stand at its end.
      @default false */
  grow?: boolean;
  /** The table, when the part does not stand inside it: the return value of `useTable`. */
  of?: TableRef;
}

/** The table's search field: one text over every column that searches, in
    the table toolbar. With a search the table puts up a toolbar of its own
    where none stands. Outside the table it needs `of`. In server mode typing is
    reported to `onRequest` after a pause of 300 ms without a keystroke; Enter,
    an emptied field, `setSearch` and any other change of the request report at once. */
export function Search({ placeholder, "aria-label": name, className, size: own, grow, of, ...rest }: SearchProps) {
  const connection = useConnection(of, "Search");
  const size = useToolbarSize(own);
  const wording = useWording();
  /* With a search the table puts up a table toolbar when none stands - the
     ratio of the filtered set needs a place. */
  useRegistration(connection?.registry, "search");
  if (!connection) return null;
  const { snapshot } = connection;
  return (
    <Input
      data-table-tool
      autoComplete="off"
      enterKeyHint="search"
      {...rest}
      size={size}
      type="search"
      className={cx(grow && styles.searchGrow, className)}
      value={snapshot.search}
      onChange={(event) => {
        connection.registry.markTyped(event.target.value !== "");
        snapshot.setSearch(event.target.value);
      }}
      onKeyDown={(event) => {
        rest.onKeyDown?.(event);
        if (event.key === "Enter") {
          /* The search is live: Enter only reports it at once, and submits no form around the table. */
          event.preventDefault();
          connection.registry.settleSearch(true);
        }
      }}
      clearable
      placeholder={placeholder ?? wording.tableSearchPlaceholder}
      aria-label={name ?? wording.tableSearchLabel}
    />
  );
}

/* ------------------------------------------------------------- ColumnMenu */

/** The props of `ColumnMenu`. */
export interface ColumnMenuProps extends Omit<ButtonProps, "size" | "children" | "onClick" | "variant" | "loading"> {
  /** The size of the part: `sm` or `md`.
      @default the size of the toolbar it stands in, `"sm"` outside one */
  size?: ToolbarSize;
  /** The table, when the part does not stand inside it: the return value of `useTable`. */
  of?: TableRef;
}

/** Show and hide columns and arrange them. Every control is a real control -
    a box or a button -, so it is reachable without a pointer; after a move the
    focus stays on the button that was pressed. A pointer also drags an entry
    by its grip; the buttons stay the keyboard's route. */
export function ColumnMenu({ size: own, of, ref, ...rest }: ColumnMenuProps) {
  const connection = useConnection(of, "ColumnMenu");
  const size = useToolbarSize(own);
  const wording = useWording();
  const formats = useFormats();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  // The caller's ref reaches the trigger; the panel anchors to the same element.
  useImperativeHandle(ref, () => button.current!);
  const list = useRef<HTMLUListElement>(null);
  const panelId = useId();
  /* Which button gets the focus back after a move or a pin: the key itself,
     or where it is disabled now its neighbour. The element wanders to its new
     place in the DOM, and an element that has been moved loses the focus in
     the browser. */
  const [focusAfter, setFocusAfter] = useState<{ id: string; key: string; otherwise?: string } | null>(null);

  useLayoutEffect(() => {
    if (!focusAfter || !list.current) return;
    /* The search goes over the children, not over a selector: an id may
       contain characters a selector would want escaped first. */
    const entry = Array.from(list.current.children).find(
      (child) => (child as HTMLElement).dataset.column === focusAfter.id,
    );
    const wanted = entry?.querySelector<HTMLButtonElement>(focusAfter.key);
    const other = focusAfter.otherwise ? entry?.querySelector<HTMLButtonElement>(focusAfter.otherwise) : undefined;
    (wanted && !wanted.disabled ? wanted : other)?.focus();
  }, [focusAfter]);

  /* The drag of one entry by its grip. `dy` is the pointer's travel in the
     scroller's content coordinates, so that scrolling while held moves the
     entry with the list; `step` is the room one entry makes for another. */
  const [drag, setDrag] = useState<{ from: number; place: number; dy: number; step: number } | null>(null);
  const dragging = useRef<{
    from: number;
    lo: number;
    hi: number;
    boxes: { top: number; bottom: number }[];
    start: number;
    clientY: number;
    scroller: HTMLElement;
    timer?: number;
  } | null>(null);
  const cancelDrag = () => {
    window.clearInterval(dragging.current?.timer);
    dragging.current = null;
    setDrag(null);
  };
  const isDragging = drag !== null;
  /* While a drag runs, Escape cancels it and goes no further: the popover
     would close the menu. */
  useEffect(() => {
    if (!isDragging) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      cancelDrag();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [isDragging]);
  useEffect(() => () => window.clearInterval(dragging.current?.timer), []);

  if (!connection) return null;
  const { registry, snapshot } = connection;
  const hook = registry.hook!;
  const ordered = registry.inPinOrder(orderColumns(registry.modelColumns(hook.rows, hook.formats, hook.wording), snapshot.order));
  const pins = registry.pins();
  const headingOf = (id: string) => registry.columnById(id)?.spec.heading;
  /* A column moves inside its block: past the edge of a block it would only
     be put back where its pin keeps it. It stays in its group too. */
  const together = (a: string, b: string) => pins[a] === pins[b] && headingOf(a)?.id === headingOf(b)?.id;
  const movable = (index: number, step: -1 | 1) => {
    const target = ordered[index + step];
    return target !== undefined && together(target.id, ordered[index]!.id);
  };

  const move = (index: number, step: -1 | 1) => {
    const ids = ordered.map((s) => s.id);
    const target = index + step;
    if (!movable(index, step)) return;
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    reorder(ids, index, target);
    const [key, otherwise] = step < 0 ? ["forward", "backward"] : ["backward", "forward"];
    setFocusAfter({ id: ordered[index]!.id, key: `[data-direction="${key}"]`, otherwise: `[data-direction="${otherwise}"]` });
  };

  /* The order as it is now, and the moved column's place in it, said aloud. */
  const reorder = (ids: string[], from: number, to: number) => {
    snapshot.setOrder(ids);
    const column = ordered[from]!;
    const places = { from: from + 1, to: to + 1, of: ids.length };
    announce(
      wording.columnMoved(column.label ?? column.id, places.from, places.to, places.of, {
        from: formats.count(places.from),
        to: formats.count(places.to),
        of: formats.count(places.of),
      }),
      button.current,
    );
  };

  const pointerAt = (d: NonNullable<typeof dragging.current>) =>
    d.clientY - d.scroller.getBoundingClientRect().top + d.scroller.scrollTop;

  const track = () => {
    const d = dragging.current!;
    const at = pointerAt(d);
    const step = d.hi > d.lo ? d.boxes[d.lo + 1]!.top - d.boxes[d.lo]!.top : 0;
    setDrag({ from: d.from, place: dropPlace(d.boxes, at, d.from, d.lo, d.hi), dy: at - d.start, step });
  };

  const gripDown = (event: ReactPointerEvent<HTMLElement>, index: number) => {
    if (event.button !== 0 || dragging.current || !list.current) return;
    const scroller = list.current.parentElement!;
    const origin = scroller.getBoundingClientRect().top - scroller.scrollTop;
    const boxes = Array.from(list.current.querySelectorAll("[data-column]")).map((child) => {
      const box = child.getBoundingClientRect();
      return { top: box.top - origin, bottom: box.bottom - origin };
    });
    let lo = index;
    let hi = index;
    while (lo > 0 && together(ordered[lo - 1]!.id, ordered[index]!.id)) lo--;
    while (hi < ordered.length - 1 && together(ordered[hi + 1]!.id, ordered[index]!.id)) hi++;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const d = { from: index, lo, hi, boxes, start: event.clientY - origin, clientY: event.clientY, scroller, timer: 0 };
    dragging.current = d;
    /* Held within the edge of the scroller, the list scrolls. */
    d.timer = window.setInterval(() => {
      const rect = scroller.getBoundingClientRect();
      const edge = 24;
      const speed = d.clientY < rect.top + edge ? -8 : d.clientY > rect.bottom - edge ? 8 : 0;
      const before = scroller.scrollTop;
      scroller.scrollTop += speed;
      if (scroller.scrollTop !== before) track();
    }, 16);
    track();
  };

  const gripMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!dragging.current) return;
    dragging.current.clientY = event.clientY;
    track();
  };

  const gripUp = () => {
    const d = dragging.current;
    if (!d) return;
    const to = dropPlace(d.boxes, pointerAt(d), d.from, d.lo, d.hi);
    cancelDrag();
    if (to === d.from) return;
    const ids = ordered.map((s) => s.id);
    ids.splice(to, 0, ids.splice(d.from, 1)[0]!);
    reorder(ids, d.from, to);
  };

  /* Where an entry stands while the drag runs: the dragged one follows the
     pointer, the others between its place and the drop place make room. */
  const shift = (index: number) => {
    if (!drag) return 0;
    if (index === drag.from) return drag.dy;
    if (drag.place > drag.from && index > drag.from && index <= drag.place) return -drag.step;
    if (drag.place < drag.from && index < drag.from && index >= drag.place) return drag.step;
    return 0;
  };

  /* A pin key pins to its side, or unpins where the column is pinned there
     already - two keys for three wishes, and the one that is on says so in the
     accent. */
  const pinKey = (id: string, label: string, side: Pin) => {
    const on = pins[id] === side;
    return (
      <Tooltip content={on ? wording.unpinHint : side === "start" ? wording.pinToStartHint : wording.pinToEndHint}>
        <button
          type="button"
          className={cx(styles.move, on && styles.pinOn)}
          data-pin={side}
          aria-label={on ? wording.unpinColumn(label) : side === "start" ? wording.pinColumnToStart(label) : wording.pinColumnToEnd(label)}
          onClick={() => {
            snapshot.setPin(id, on ? null : side);
            const said = on ? wording.columnUnpinned : side === "start" ? wording.columnPinnedToStart : wording.columnPinnedToEnd;
            announce(said(label), button.current);
            setFocusAfter({ id, key: `[data-pin="${side}"]` });
          }}
        >
          <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
            <path
              d={side === "start" ? "M2 1.5v7M8.5 5H4.5M6 3.5 4.5 5 6 6.5" : "M8 1.5v7M1.5 5h4M4 3.5 5.5 5 4 6.5"}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </Tooltip>
    );
  };

  return (
    <>
      <Button
        data-table-tool
        {...rest}
        ref={button}
        size={size}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(!open)}
      >
        {wording.columns}
      </Button>
      <Popover
        open={open}
        onOpenChange={setOpen}
        anchorRef={button}
        /* The toolbar puts its parts at its start: the panel lines up with the
           button's start edge, and flips where there is no room. */
        align="start"
        role="dialog"
        aria-label={wording.arrangeColumns}
        id={panelId}
        className={styles.columnsPanel}
      >
        <ul ref={list} className={styles.columnsList} data-dragging={isDragging || undefined} aria-label={wording.arrangeColumns}>
          {ordered.map((column, index) => {
            const label = column.label ?? column.id;
            const offset = shift(index);
            const heading = headingOf(column.id);
            const opens = heading && heading.id !== headingOf(ordered[index - 1]?.id ?? "")?.id;
            return (
              <Fragment key={column.id}>
              {opens && <li className={styles.columnsGroup}>{heading.label}</li>}
              <li
                className={styles.columnsEntry}
                data-column={column.id}
                data-lifted={drag?.from === index || undefined}
                style={offset ? { transform: `translateY(${offset}px)` } : undefined}
              >
                <span
                  className={styles.columnGrip}
                  data-grip=""
                  aria-hidden="true"
                  onPointerDown={(event) => gripDown(event, index)}
                  onPointerMove={gripMove}
                  onPointerUp={gripUp}
                  onPointerCancel={cancelDrag}
                  onLostPointerCapture={cancelDrag}
                >
                  <GripGlyph />
                </span>
                <Checkbox
                  label={label}
                  checked={!snapshot.hidden.includes(column.id)}
                  /* The row header names the row and stays. */
                  disabled={column.hideable === false}
                  onCheckedChange={() => {
                    snapshot.toggleColumn(column.id);
                    announce((snapshot.hidden.includes(column.id) ? wording.columnShown : wording.columnHidden)(label), button.current);
                  }}
                />
                <Tooltip content={wording.columnForwardHint}>
                  <button
                    type="button"
                    className={styles.move}
                    data-direction="forward"
                    aria-label={wording.columnForward(label)}
                    disabled={!movable(index, -1)}
                    onClick={() => move(index, -1)}
                  >
                    <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
                      <path d="M2 6.5 5 3.5l3 3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </Tooltip>
                <Tooltip content={wording.columnBackwardHint}>
                  <button
                    type="button"
                    className={styles.move}
                    data-direction="backward"
                    aria-label={wording.columnBackward(label)}
                    disabled={!movable(index, 1)}
                    onClick={() => move(index, 1)}
                  >
                    <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
                      <path d="M2 3.5 5 6.5l3-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </Tooltip>
                {pinKey(column.id, label, "start")}
                {pinKey(column.id, label, "end")}
              </li>
              </Fragment>
            );
          })}
        </ul>
        <Button size="sm" className={styles.fitAll} onClick={snapshot.autoSizeColumns}>
          {wording.fitAllColumns}
        </Button>
        <GroupingChoice registry={registry} hook={hook} />
        <FoldChoice registry={registry} hook={hook} />
      </Popover>
    </>
  );
}

/* ----------------------------------------------------------------- Export */

/** The props of `Export`: by default a CSV file is downloaded; with
    `onExport` the text is handed over instead. */
export interface ExportProps<R = string>
  extends Omit<ButtonProps, "size" | "children" | "onClick" | "variant" | "loading"> {
  /** What is written: `csv`, or a format of your own.
      @default csv */
  format?: ExportFormat<R>;
  /** File name of the download.
      @default the base of the wording's "table.csv" with the format's extension */
  filename?: string;
  /** Gets what the format wrote instead of triggering a file. */
  onExport?: (content: R) => void;
  /** The button's text.
      @default the wording's export label */
  label?: ReactNode;
  /** The size of the part: `sm` or `md`.
      @default the size of the toolbar it stands in, `"sm"` outside one */
  size?: ToolbarSize;
  /** The table, when the part does not stand inside it: the return value of `useTable`. */
  of?: TableRef;
}

/** Writes the filtered set in the visible columns and their order – with the
    values, not with their presentation. In server mode the table holds one
    page of the server's, so it writes that page, and its button says so;
    with `exportRows` it asks the application for every row of the current
    request instead and writes those. */
export function Export<R = string>({ format: given, filename, onExport, label, size: own, of, ...rest }: ExportProps<R>) {
  const connection = useConnection(of, "Export");
  const size = useToolbarSize(own);
  const wording = useWording();
  const [busy, setBusy] = useState(false);
  /* The state is read late: two clicks in one tick both see it false. */
  const running = useRef(false);
  const [failure, setFailure] = useState<string | null>(null);
  if (!connection) return null;
  const { snapshot, registry } = connection;
  const all = registry.hook?.exportRows;
  /* Without a format the text is the CSV, and `R` is `string`. */
  /* Sound: `R` defaults to `string`, which is what `csv` writes. */
  const format = given ?? (csv as unknown as ExportFormat<R>);

  const deliver = (content: R) => {
    if (onExport) {
      onExport(content);
      announce(wording.exportDone);
      return;
    }
    const url = URL.createObjectURL(new Blob([content as BlobPart], { type: format.mime }));
    const anchor = document.createElement("a");
    anchor.href = url;
    const fallback = `${wording.exportFileName.replace(/\.[^.]*$/, "")}.${format.extension}`;
    anchor.download = safeFileName(filename ?? fallback, fallback);
    anchor.click();
    /* Not at once: some browsers (Safari among them) fetch the address only
       after the click has returned, and a revoked one yields no file. */
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    announce(wording.exportDone);
  };

  /* The package's own errors name their wording; a caller's format or `onExport` keeps its message. */
  const fail = (error: unknown) => {
    const { wordingKey, message } = (error instanceof Error ? error : {}) as { wordingKey?: "exportTooManyRows" | "exportTooManyColumns" | "exportFailed"; message?: string };
    setFailure(wordingKey ? wording[wordingKey] : message || wording.exportFailed);
  };
  /* A format, or an `onExport`, may throw: more rows than a sheet holds, a value of your own. */
  const write = (rows?: readonly unknown[]) => {
    try {
      deliver(snapshot.exportAs(format, rows));
    } catch (error) {
      fail(error);
    }
  };

  const exportFile = () => {
    setFailure(null);
    if (!all || !snapshot.request) {
      write();
      return;
    }
    if (running.current) return;
    running.current = true;
    setBusy(true);
    const done = () => {
      running.current = false;
      setBusy(false);
    };
    /* The request of the click goes out and its rows are written, whatever the
       table has moved on to meanwhile. */
    const { request } = snapshot;
    new Promise<readonly unknown[]>((resolve) => resolve(all(request))).then(
      (rows) => {
        done();
        write(rows);
      },
      (error: unknown) => {
        done();
        fail(error);
      },
    );
  };

  return (
    <>
      <Button {...rest} data-table-tool size={size} onClick={exportFile} disabled={rest.disabled || busy} aria-busy={busy || undefined}>
        {label ?? (snapshot.server && !all ? wording.exportPageLabel : wording.exportLabel)}
      </Button>
      {busy && (
        <VisuallyHidden>
          <span role="status">{wording.exporting}</span>
        </VisuallyHidden>
      )}
      {failure && <span data-table-tool role="alert">{failure}</span>}
    </>
  );
}

/* ------------------------------------------------------------- Pagination */

/** The props of `Pagination`. */
export interface PaginationProps extends Omit<HTMLAttributes<HTMLElement>, "children">, RefProp<HTMLElement> {
  /** The selectable page sizes. */
  pageSizes?: readonly number[];
  /** Classes on the pagination bar. */
  className?: string;
  /** The table, when the part does not stand inside it: the return value of `useTable`. */
  of?: TableRef;
}

/** The pagination bar. Inside the table it stands underneath it, wherever it
    stands in the JSX; a virtualised table does not page, and then it is not
    there. Without it the table does not page but shows all filtered rows –
    `pageSize` holds as soon as a pagination bar stands. Whoever places it
    outside the table puts it before the table: after it, it registers only
    after the first frame. */
export function Pagination({ pageSizes = [10, 25, 50], className, of, ...rest }: PaginationProps) {
  const connection = useConnection(of, "Pagination");
  const wording = useWording();
  const formats = useFormats();
  // Only with a pagination bar does the table page.
  useRegistration(connection?.registry, "pagination");

  if (connection?.registry.tree) {
    warnOnce("tree-pagination", "`Pagination` is passed over with `childRows`: a page cut through a branch tears rows from their parent. A large tree uses `virtual`.");
  }
  const current = connection?.snapshot;
  // The rows this page holds: 13-24 of 120; 0-0 of 0 for none.
  const count = current?.rowCount ?? 0;
  /* A grouped page is cut by lines, headers counted: its rows are found in
     all the rows, not by the page number. */
  const projection = connection?.registry.projection();
  const onPage = projection?.visible ?? [];
  const before = !projection?.lines || current?.server ? -1 : rowsOf(projection.lines).indexOf(onPage[0] as never);
  const from = !current || count === 0 ? 0 : before >= 0 ? before + 1 : (current.page - 1) * current.pageSize + 1;
  const to = !current ? 0 : before >= 0 ? before + onPage.length : Math.min(current.page * current.pageSize, count);
  const rangeText = current && !connection?.registry.skeleton
    ? wording.pageRange(from, to, count, { from: formats.count(from), to: formats.count(to), total: formats.count(count) })
    : "";
  /* Set by a step of the pager: the new range is spoken once the page has
     changed. A page size change or a resize moves the page too, and says nothing.
     The region stands in the bar from the start and empty - a region that
     appears with its text is often not heard - and is a status once a step is
     near: the focus on a step, or the step itself. After that it shows the
     range the bar shows - after a shrink of the data too. */
  const stepped = useRef(false);
  const [spoken, setSpoken] = useState<string | null>(null);
  useEffect(() => {
    if (!stepped.current) return;
    stepped.current = false;
    setSpoken(rangeText);
  }, [current?.page]); // eslint-disable-line react-hooks/exhaustive-deps -- spoken once per page step; `rangeText` is that render's

  /* A step that lands on an edge, or an edge that comes to it with fewer rows,
     disables the button with the focus, and it would fall to the body: it moves
     to the nearest step still enabled, on a single page to the page size. The
     button is remembered: a browser may take the focus from it as it is disabled. */
  const steps = useRef<HTMLSpanElement>(null);
  const focused = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const buttons = Array.from(steps.current?.querySelectorAll("button") ?? []);
    const at = buttons.indexOf(focused.current as HTMLButtonElement);
    if (at < 0 || !buttons[at]!.disabled) return;
    focused.current = null;
    if (document.activeElement !== buttons[at] && document.activeElement !== document.body) return;
    const near = buttons
      .map((button, index) => ({ button, index }))
      .filter(({ button }) => !button.disabled)
      .sort((a, b) => Math.abs(a.index - at) - Math.abs(b.index - at))[0];
    (near?.button ?? steps.current?.parentElement?.querySelector("select"))?.focus();
  });
  if (!connection || connection.snapshot.virtual || connection.registry.tree) return null;
  const { snapshot } = connection;
  /* "Fit" stands while no size is chosen, in a frame that cuts its page. */
  const chosen = connection.registry.hook?.tableState.chosenPageSize ?? null;
  const fitOffered = connection.registry.framed;
  const fitting = fitOffered && chosen === null;
  const sizes = fitting || pageSizes.includes(snapshot.pageSize)
    ? pageSizes
    : [...pageSizes, snapshot.pageSize].sort((a, b) => a - b);
  const goTo = (page: number) => {
    if (connection.registry.pageHold) return connection.registry.pageHold();
    stepped.current = true;
    setSpoken((words) => words ?? "");
    snapshot.setPage(page);
  };
  const atFirst = snapshot.page <= 1;
  const atLast = snapshot.page >= snapshot.pageCount;
  const status = wording.pageOfPages(snapshot.page, snapshot.pageCount, {
    page: formats.count(snapshot.page),
    total: formats.count(snapshot.pageCount),
  });

  const bar = (
    <nav {...rest} aria-label={wording.pagination} className={cx(styles.pagination, className)}>
      <span>{rangeText}</span>
      <VisuallyHidden role={spoken === null ? undefined : "status"} aria-live="polite" aria-atomic="true">
        {spoken && rangeText}
      </VisuallyHidden>
      <div className={styles.paginationControls}>
        <label className={styles.pageSize}>
          {wording.rows}
          <Select
            size="sm"
            /* As wide as the longest size offered */
            chars={Math.max(...sizes.map((size) => String(size).length), ...(fitOffered ? [wording.fit.length] : []))}
            value={fitting ? "fit" : snapshot.pageSize}
            onChange={(event) => connection.registry.pageHold ? connection.registry.pageHold() : snapshot.setPageSize(event.target.value === "fit" ? "fit" : Number(event.target.value))}
            aria-label={wording.rowsPerPage}
          >
            {fitOffered && <option value="fit">{wording.fit}</option>}
            {sizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </Select>
        </label>
        {/* The four steps and the page wrap as one: a step alone on a line
            of its own, split from its pair, read as a control of its own. */}
        <span
          className={styles.pageSteps}
          ref={steps}
          onFocus={(event) => {
            focused.current = event.target;
            setSpoken((words) => words ?? "");
          }}
          onBlur={({ target }) => {
            if (!(target as HTMLButtonElement).disabled && document.activeElement !== target) focused.current = null;
          }}
        >
          <IconButton size="sm" disabled={atFirst} aria-label={wording.firstPage} onClick={() => goTo(1)}>
            <EndGlyph className={styles.turned} />
          </IconButton>
          <IconButton size="sm" disabled={atFirst} aria-label={wording.previousPage} onClick={() => goTo(snapshot.page - 1)}>
            <AngleGlyph className={styles.turned} />
          </IconButton>
          {/* Before the first rows it says nothing and holds its place, so that nothing beside it moves. */}
          <span className={styles.paginationStatus} data-holds={connection.registry.skeleton ? status : undefined}>
            {connection.registry.skeleton ? "" : status}
          </span>
          <IconButton size="sm" disabled={atLast} aria-label={wording.nextPage} onClick={() => goTo(snapshot.page + 1)}>
            <AngleGlyph />
          </IconButton>
          <IconButton size="sm" disabled={atLast} aria-label={wording.lastPage} onClick={() => goTo(snapshot.pageCount)}>
            <EndGlyph />
          </IconButton>
        </span>
      </div>
    </nav>
  );

  if (!connection.inside) return bar;
  return connection.footerTarget ? createPortal(bar, connection.footerTarget) : null;
}
