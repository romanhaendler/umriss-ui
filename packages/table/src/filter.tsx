/* Filters: the funnel in the header, the panel of a column filter and the
   conditions in the table toolbar.

   How a filter asks and checks it says itself (columnFilter.tsx). Here stands
   what the table does the same for every filter: the funnel in the header, the
   panel with its footer, the values it hands the input, and the conditions. The
   application's pre-filter appears nowhere. */

import { useId, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { Button, Popover, Tag, TagGroup, Tooltip, useFormats, useWording } from "@umriss-ui/core";
import { cx } from "./cx";
import { warnOnce } from "./dev";
import type { HookSnapshot, Registry, ColumnEntry } from "./registry";
import type { RowFilter } from "./rowFilter";
import { description, filterOf, isBuiltIn, occurringValues, readsNoValues } from "./columnFilter";
import styles from "./Table.module.css";

/** The panel of a column's filter, at an anchor - the funnel in the header or
    the condition in the toolbar. */
export function FilterPanel({
  entry,
  registry,
  hook,
  anchor,
  align,
  focus,
  open,
  setOpen,
  panelId,
}: {
  entry: ColumnEntry;
  registry: Registry;
  hook: HookSnapshot;
  anchor: RefObject<HTMLElement | null>;
  /** The anchor's edge the panel lines up with: `end` under the funnel at
      the end of a header cell, `start` under a condition, which stands at
      the start of the toolbar. */
  align: "start" | "end";
  /** Where the focus goes after "done"; without a statement to the anchor. */
  focus?: RefObject<HTMLElement | null>;
  open: boolean;
  setOpen: (open: boolean) => void;
  panelId: string;
}) {
  const wording = useWording();
  const formats = useFormats();
  const { id, label } = entry.spec;
  /* The values of the admitted rows - not of the filtered ones, otherwise a
     choice would vanish the moment one makes it, and not of all of them,
     otherwise the filter would betray what the pre-filter hides. */
  const { filterOptions } = hook;
  const offered = filterOptions?.(id);
  /* Only an open panel computes them (a closed funnel would on every live update); the pass that closes it
     keeps its list, so that a closing popover does not flash empty. */
  const [wasOpen, setWasOpen] = useState(open);
  const [closedWith, setClosedWith] = useState<ReturnType<typeof occurringValues>>({ values: [], absent: false });
  const skip = readsNoValues(filterOf(entry.spec.filter));
  const computed = useMemo(
    () => (skip || (!open && !wasOpen) ? null : offered ? occurringValues(offered, (value) => value, formats) : occurringValues(hook.admitted, entry.read, formats)),
    [skip, open, wasOpen, offered, hook.admitted, entry, formats],
  );
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open && computed !== null) setClosedWith(computed);
  }
  const { values, absent } = computed ?? closedWith;
  const filter = filterOf(entry.spec.filter);
  /* In server mode the table holds one page: the values it could offer are
     the page's, and a value that occurs only on page nine  would not be offered. */
  if (hook.publicSnapshot.server && !offered && entry.spec.filter === "list") {
    warnOnce(
      `server-filter-options:${id}`,
      `The list filter of "${id}" offers only the values of the page in server mode; \`filterOptions\` gives it the server's.`,
    );
  }
  if (!filter) return null;

  const snapshot = hook.publicSnapshot;
  const Input = filter.Input;
  const env = isBuiltIn(filter)
    ? { absentOccurs: absent, format: hook.writtenFormat(entry, values), kind: registry.kindOf(entry, hook.rows) }
    : {};

  const close = () => {
    setOpen(false);
    (focus ?? anchor).current?.focus();
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      anchorRef={anchor}
      align={align}
      role="dialog"
      aria-label={wording.filterColumn(label)}
      id={panelId}
      className={styles.filterPanel}
    >
      <Input
        condition={snapshot.conditions[id] ?? null}
        setCondition={(condition) => snapshot.setFilter(id, condition)}
        values={values}
        column={{ id, label }}
        {...env}
      />
      <div className={styles.filterFooter}>
        {/* Not `disabled`: the focus stays on it when it has just taken the condition away. */}
        <Button
          size="sm"
          variant="ghost"
          className={styles.filterReset}
          aria-disabled={(snapshot.conditions[id] ?? null) === null || undefined}
          onClick={() => snapshot.setFilter(id, null)}
        >
          {wording.filterReset}
        </Button>
        <Button size="sm" onClick={close}>
          {wording.filterDone}
        </Button>
      </div>
    </Popover>
  );
}

/** The funnel in the header of a column with a filter. */
export function ColumnFilterButton({
  entry,
  registry,
  hook,
}: {
  entry: ColumnEntry;
  registry: Registry;
  hook: HookSnapshot;
}) {
  const wording = useWording();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const { id, label } = entry.spec;
  const active = id in hook.publicSnapshot.conditions;

  return (
    <>
      <Tooltip content={wording.filterHint}>
        {/* No `ref` here: the tooltip takes the button's. The button is taken
            from the click instead - the only way the panel opens. */}
        <button
          type="button"
          className={cx(styles.filterButton, active && styles.filterActive)}
          aria-label={active ? wording.filterColumnActive(label) : wording.filterColumn(label)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={(event) => {
            button.current = event.currentTarget;
            setOpen(!open);
          }}
        >
          <svg viewBox="0 0 14 14" width="13" height="13" aria-hidden="true">
            <path
              d="M1.8 2.6h10.4L8.3 7.5v3.4l-2.6 1.1V7.5L1.8 2.6z"
              fill={active ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </Tooltip>
      <FilterPanel
        entry={entry}
        registry={registry}
        hook={hook}
        anchor={button}
        align="end"
        open={open}
        setOpen={setOpen}
        panelId={panelId}
      />
    </>
  );
}

/* The conditions in the table toolbar: one tag per
   condition, whose content is a button that opens the panel of its filter - at
   the condition, because the funnel may be scrolled away or its column hidden -
   and whose cross lifts it. The tag has only the one button for removing; the
   second one therefore stands inside it. */
export function Conditions({ registry, hook }: { registry: Registry; hook: HookSnapshot }) {
  const wording = useWording();
  const formats = useFormats();
  /* A row filter's condition stands here only with a `describe`: without one
     the application's control is where it shows. */
  type Item = { id: string; text: string } & ({ rowFilter: RowFilter<unknown, unknown> } | { entry: ColumnEntry });
  const list = Object.entries(hook.publicSnapshot.conditions).flatMap(([id, condition]): Item[] => {
    const rowFilter = hook.rowFilters.get(id);
    if (rowFilter) return rowFilter.describe ? [{ id, rowFilter, text: rowFilter.describe(condition) }] : [];
    const entry = registry.columnById(id);
    const filter = entry ? filterOf(entry.spec.filter) : undefined;
    if (!entry || !filter) return [];
    const format = hook.writtenFormat(entry, Array.isArray(condition) ? condition : []);
    const env = { formats, wording, format, kind: registry.kindOf(entry, hook.rows) };
    return [{ id, entry, text: description(filter, condition, env) }];
  });
  if (list.length === 0) return null;

  return (
    <TagGroup data-table-tool aria-label={wording.conditions} className={styles.conditions}>
      {list.map((item) =>
        "rowFilter" in item ? (
          <Tag
            key={item.id}
            className={styles.condition}
            onRemove={() => hook.publicSnapshot.setFilter(item.id, null)}
            removeLabel={wording.removeConditionNamed(item.rowFilter.label, item.text)}
          >
            <span className={styles.filterLabel}>{item.rowFilter.label}</span>
            <span className={styles.filterValue}>{item.text}</span>
          </Tag>
        ) : (
          <Condition key={item.id} entry={item.entry} text={item.text} registry={registry} hook={hook} />
        ),
      )}
    </TagGroup>
  );
}

function Condition({
  entry,
  text,
  registry,
  hook,
}: {
  entry: ColumnEntry;
  text: string;
  registry: Registry;
  hook: HookSnapshot;
}) {
  const wording = useWording();
  const [open, setOpen] = useState(false);
  const tag = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const { id, label } = entry.spec;
  return (
    <>
      <Tag
        ref={tag}
        className={styles.condition}
        onRemove={() => hook.publicSnapshot.setFilter(id, null)}
        removeLabel={wording.removeConditionNamed(label, text)}
      >
        <button
          ref={button}
          type="button"
          className={styles.conditionButton}
          aria-label={wording.editConditionNamed(label, text)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => setOpen(!open)}
        >
          <span className={styles.filterLabel}>{label}</span>
          <span className={styles.filterValue}>{text}</span>
        </button>
      </Tag>
      <FilterPanel
        entry={entry}
        registry={registry}
        hook={hook}
        anchor={tag}
        align="start"
        focus={button}
        open={open}
        setOpen={setOpen}
        panelId={panelId}
      />
    </>
  );
}
