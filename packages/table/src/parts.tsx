/* The parts the hook hands out: Table, Column, RowDetail, RowActions, Action, GroupKey.
   They come into being ONCE per hook call and keep their identity - a new
   identity per render would remount every column (Ticket 02). The state of the
   table they read from the registry, which the hook writes on every pass.

   The table renders its rows itself. Because everything that makes up a column
   stands in one element, it applies hiding and reordering to header, body and
   footer at once - the error this package exists for (reordered in the model,
   left standing on screen) can no longer be written that way. */

import { useContext, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import { DEV, warnDeprecated, warnOnce } from "./dev";
import { TableToolbar } from "./toolbar";
import { HeadingContext } from "./columnGroup";
import type { Heading } from "./columnGroup";
import { TableContext } from "./context";
import type { TableContextValue } from "./context";
import type { Registry, ColumnSpec } from "./registry";
import { link } from "./registry";
import type { RowKey, TableProps } from "./types";
import { Frame } from "./frame";
import { useFramed } from "./framed";
import styles from "./Table.module.css";

/* The props the table reads itself: what is left of its props is the frame's
   rest (ADR-0068). */
const OWN = [
  "selectable", "stickyHeader", "stickyRowHeader", "striped", "density", "maxHeight", "empty", "loading",
  "rowProps", "groupable", "grid", "onCellEdit", "editMode", "onRowSave", "onRowAdd", "newRow", "onRowDelete", "currentRow", "onCurrentRowChange", "rowHref", "renderRowLink",
] as const satisfies readonly (keyof TableProps<unknown, RowKey>)[];

/* A prop that is neither listed above nor a div attribute, the ref, the
   children or a name taken out in `Table` would reach the frame's <div>; the
   compiler refuses it here. */
type Unlisted = Exclude<keyof TableProps<unknown, RowKey>, keyof HTMLAttributes<HTMLDivElement> | "ref" | "children" | (typeof OWN)[number]>;
true satisfies [Unlisted] extends [never] ? true : Unlisted;

/* The props as they arrive at runtime. The types at the call site (types.ts) are
   stricter; here only what is there counts. */
interface RuntimeColumnProps {
  id?: string;
  value: string | ((row: never) => unknown);
  label: string;
  children?: unknown;
  absent?: ColumnSpec["absent"];
  format?: ColumnSpec["format"];
  aggregate?: ColumnSpec["aggregate"];
  aggregateLabel?: string;
  share?: boolean;
  rowHeader?: boolean;
  numeric?: boolean;
  align?: "start" | "center" | "end";
  width?: number;
  flex?: number;
  minWidth?: number;
  pin?: ColumnSpec["pin"];
  resizable?: boolean;
  sortable?: boolean;
  firstSort?: ColumnSpec["firstSort"];
  searchable?: boolean;
  filter?: ColumnSpec["filter"];
  sortValue?: (value: never) => unknown;
  exportValue?: (value: never) => unknown;
  groupValue?: (value: never) => unknown;
  group?: ColumnSpec["group"];
  groupable?: boolean;
  edit?: ColumnSpec["edit"];
  editOptions?: readonly unknown[];
  validate?: ColumnSpec["validate"];
}

interface RuntimeGroupKeyProps {
  id?: string;
  value: string | ((row: never) => unknown);
  label: string;
  groupValue?: (value: never) => unknown;
  group?: ColumnSpec["group"];
}

interface RuntimeActionProps {
  children: string;
  bulk?: boolean;
  tone?: "default" | "danger";
  disabled?: boolean | ((row: never) => boolean);
  hidden?: boolean | ((row: never) => boolean);
  onSelect: (target: never) => void;
}

export interface Parts {
  Table: (props: TableProps<unknown, RowKey>) => ReactNode;
  Column: (props: RuntimeColumnProps) => ReactNode;
  RowDetail: (props: { children: (row: never) => ReactNode }) => ReactNode;
  RowActions: (props: { children: ReactNode; pinned?: boolean; pin?: boolean }) => ReactNode;
  Action: (props: RuntimeActionProps) => ReactNode;
  GroupKey: (props: RuntimeGroupKeyProps) => ReactNode;
  GroupBy: (props: RuntimeGroupKeyProps) => ReactNode;
}

function specFrom(props: RuntimeColumnProps, heading: Heading | null): ColumnSpec {
  const field = typeof props.value === "string" ? props.value : undefined;
  let id = props.id ?? field;
  if (id === undefined) {
    warnOnce(`without-id:${props.label}`, `The column "${props.label}" has a computed value but no id. Its label serves as the id.`);
    id = props.label;
  }
  if (props.children !== undefined && typeof props.children !== "function") {
    warnOnce(`children:${id}`, `The children of the column "${id}" are not a function and are passed over.`);
  }
  if (props.aggregateLabel !== undefined && props.aggregate !== undefined && typeof props.aggregate !== "function") {
    warnOnce(`aggregate-label:${id}`, `\`aggregateLabel\` of the column "${id}" is ignored: a built-in kind's word is the wording's.`);
  }
  return {
    id,
    label: props.label,
    heading: heading ?? undefined,
    value: props.value,
    presentation: typeof props.children === "function" ? (props.children as ColumnSpec["presentation"]) : undefined,
    absent: props.absent,
    format: props.format,
    aggregate: props.aggregate,
    aggregateLabel: typeof props.aggregate === "function" ? props.aggregateLabel : undefined,
    share: props.share,
    rowHeader: props.rowHeader === true,
    rightAligned: props.numeric,
    align: props.align === "start" || props.align === "center" || props.align === "end" ? props.align : undefined,
    width: props.width,
    flex: props.flex,
    minWidth: props.minWidth,
    pin: props.pin === "start" || props.pin === "end" ? props.pin : undefined,
    resizable: props.resizable === true,
    sortable: props.sortable,
    firstSort: props.firstSort,
    searchable: props.searchable,
    filter: props.filter,
    ownSortValue: props.sortValue,
    ownExportValue: props.exportValue,
    ownGroupValue: props.groupValue,
    group: props.group,
    groupable: props.groupable,
    edit: props.edit,
    editOptions: props.editOptions,
    validate: props.validate,
  };
}

/* What every registering part does after its render: take its entry out when it
   unmounts, and on every commit make sure it stands (the Strict Mode's second
   mount removed it in between), check the order against the DOM where the part
   has a place in an order, and report. */
function useRegistered(registry: Registry, key: string, remove: () => void, ensure: () => void, ordered: boolean) {
  useLayoutEffect(
    () => () => {
      remove();
      registry.commit();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the cleanup runs on unmount only (or a new key), never on a new closure
    [key],
  );
  useLayoutEffect(() => {
    ensure();
    if (ordered) registry.checkOrder();
    registry.commit();
  });
}

export function buildParts(registry: Registry): Parts {
  /* ---------------------------------------------------------------- Column */

  function Column(props: RuntimeColumnProps): ReactNode {
    const key = useId();
    const surrounding = useContext(TableContext);
    const spec = specFrom(props, useContext(HeadingContext));
    // Writes idempotently (registry.ts, guarantee 1).
    registry.registerColumn(key, spec);

    useRegistered(registry, key, () => registry.removeColumn(key), () => {
      registry.ensureColumn(key, spec);
    }, true);

    if (DEV && surrounding && surrounding.registry !== registry) {
      warnOnce(
        `foreign:${spec.id}`,
        `The column "${spec.id}" comes from a different useTable call than the table it stands in. It reads the rows of its own hook.`,
      );
    }
    return <span hidden data-umriss-column={key} />;
  }

  /* ------------------------------------------------------------- RowDetail */

  function RowDetail({ children }: { children: (row: never) => ReactNode }): ReactNode {
    const key = useId();
    registry.registerDetail(key, children);
    useRegistered(registry, key, () => registry.removeDetail(key), () => {
      if (!registry.detail) registry.registerDetail(key, children);
    }, false);
    return null;
  }

  /* ------------------------------------------------------ RowActions, Action */

  function RowActions({ children, pinned, pin }: { children: ReactNode; pinned?: boolean; pin?: boolean }): ReactNode {
    const key = useId();
    if (pin !== undefined) warnDeprecated("RowActions pin", "pinned");
    const sticks = pinned ?? pin ?? true;
    registry.registerActionGroup(key, sticks);
    useRegistered(registry, key, () => registry.removeActionGroup(key), () => {
      registry.registerActionGroup(key, sticks);
    }, false);
    return <>{children}</>;
  }

  function Action(props: RuntimeActionProps): ReactNode {
    const key = useId();
    const spec = {
      label: props.children,
      bulk: props.bulk === true,
      tone: props.tone ?? "default",
      disabled: props.disabled,
      hidden: props.hidden,
      onSelect: props.onSelect,
    } as const;
    registry.registerAction(key, spec);
    useRegistered(registry, key, () => registry.removeAction(key), () => {
      registry.ensureAction(key, spec);
    }, true);
    return <span hidden data-umriss-action={key} />;
  }

  /* -------------------------------------------------------------- GroupKey */

  function GroupKey(props: RuntimeGroupKeyProps): ReactNode {
    const key = useId();
    const field = typeof props.value === "string" ? props.value : undefined;
    const id = props.id ?? field ?? props.label;
    const spec: ColumnSpec = {
      id,
      label: props.label,
      value: props.value,
      rowHeader: false,
      resizable: false,
      ownGroupValue: props.groupValue,
      group: props.group,
      groupable: true,
    };
    // Writes idempotently (registry.ts, guarantee 1).
    registry.registerGroupKey(key, spec);
    useRegistered(registry, key, () => registry.removeGroupKey(key), () => {
      registry.ensureGroupKey(key, spec);
    }, true);
    return <span hidden data-umriss-groupkey={key} />;
  }

  function GroupBy(props: RuntimeGroupKeyProps): ReactNode {
    warnDeprecated("GroupBy", "GroupKey");
    return GroupKey(props);
  }

  /* ----------------------------------------------------------------- Table */

  function Table(props: TableProps<unknown, RowKey>): ReactNode {
    // All idempotent (registry.ts, guarantee 1).
    registry.beginPass();
    if (props.stickyRowHeader !== undefined) warnDeprecated("Table stickyRowHeader", 'pin="start" on the row-header column');
    registry.setStickyRowHeader(props.stickyRowHeader === true);
    registry.setTableGroupable(props.groupable !== false);
    registry.setRowAdding(props.grid === true && props.onRowAdd !== undefined);
    /* The frame takes ref, class, style and the rest; the three names go to
       the <table> (ADR-0068). What the table itself reads is taken out first. */
    const {
      ref, className, style, children,
      "aria-label": label, "aria-labelledby": labelledBy, "aria-describedby": describedBy,
      ...others
    } = props;
    const rest: Record<string, unknown> = { ...others };
    for (const key of OWN) delete rest[key];
    const name = { "aria-label": label, "aria-labelledby": labelledBy, "aria-describedby": describedBy };
    const childrenRef = useRef<HTMLDivElement>(null);
    const [footerTarget, setFooterTarget] = useState<HTMLDivElement | null>(null);

    useFramed(registry, childrenRef, Boolean(props.maxHeight));

    useLayoutEffect(() => {
      registry.children = childrenRef.current;
      registry.checkOrder();
      registry.commit();
    });

    const contextValue = useMemo<TableContextValue>(() => ({ registry, footerTarget }), [footerTarget]);

    return (
      <TableContext value={contextValue}>
        <div {...rest} ref={ref} className={cx(styles.frame, className)} style={style} data-bounded={props.maxHeight ? "" : undefined}>
          <div ref={childrenRef} className={styles.children}>
            {children}
          </div>
          {/* After the children: toolbar and frame read the columns that
              registered in this pass - and the toolbar knows whether a table
              toolbar already stood among them. */}
          <OwnToolbar registry={registry} />
          <Frame registry={registry} props={props} name={name} />
          <div ref={setFooterTarget} className={styles.footerTarget} />
        </div>
      </TableContext>
    );
  }

  const parts: Parts = { Table, Column, RowDetail, RowActions, Action, GroupKey, GroupBy };
  link(Table, registry);
  return parts;
}

/* The table toolbar the table puts up itself when it has a search or a column
   filter and no toolbar stands. It carries only conditions,
   the ratio and the way back. */
function OwnToolbar({ registry }: { registry: Registry }) {
  useSyncExternalStore(registry.subscribe, registry.bodyVersion, registry.bodyVersion);
  if (!registry.hook || !registry.needsOwnToolbar()) return null;
  return <TableToolbar registry={registry} own />;
}
