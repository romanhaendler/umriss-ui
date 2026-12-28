/* The table toolbar.

   On the left, whatever one puts into it, and the conditions of the column
   filters in the order in which they were set; on the right the ratio of the
   filtered set to the rows the pre-filter admits, the way back and, as long as
   a selection exists, its count and the bulk actions.

   The toolbar is the one place where a condition appears, and it stands there
   before anything restricts: a row of its own that came into being with the
   first keystroke would push the table down and, on clearing, up again.
   The search has no condition - its field shows it already - but it
   counts, and "reset" clears it. The ratio stands in a status that remains in
   the document even when empty: a screen reader announces changes only to a
   region it already knows. */

import { useLayoutEffect, useRef } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { Button, ControlSizeProvider, useFormats, useWording } from "@umriss-ui/core";
import type { RefProp } from "@umriss-ui/core";
import { resetSearchAndFilters } from "./export";
import { holdFocus, releaseFocus } from "./keptFocus";
import { holds } from "./rowActions";
import type { AllMatching, RowKey } from "./types";
import { cx } from "./cx";
import { Conditions } from "./filter";
import { GroupingTag } from "./groupingChoice";
import { ToolbarSizeContext, useToolbarSize } from "./toolbarSize";
import type { ToolbarSize } from "./toolbarSize";
import type { Registry } from "./registry";
import styles from "./Table.module.css";

/* Something of the caller's that is drawn in the line - also in one wrapper with a tool, or in one without a box.
   A search field is a tool with its frame, and a tool's popover takes no room in the line. */
function isCallers(element: Element): boolean {
  if (element.matches("[data-table-tool]") || element.querySelector(":scope > input[data-table-tool]")) return false;
  if (["absolute", "fixed"].includes(getComputedStyle(element).position)) return false;
  const within = Array.from(element.children);
  return (!element.querySelector("[data-table-tool]") && element.getClientRects().length > 0) || within.some(isCallers);
}

/* Where the selection's line has no room beside the tools, it takes their
   place and the toolbar keeps the height it had without it: a line of its own
   would move the rows down under the finger that ticks the next one. A part
   that holds the focus stays, with all the others. Only the library's own tools give way (`data-table-tool`):
   a caller's control may be there for the selection, and then the line takes a second one. Asked of the layout:
   the selection is first taken out of the flow (not hidden, which would drop a focus on it) to learn that height. */
function fitSelection(bar: HTMLElement) {
  bar.removeAttribute("data-selection-instead");
  bar.style.removeProperty("--_table-toolbar-held");
  if (Array.from(bar.firstElementChild!.children).some(isCallers)) return;
  const focused = document.activeElement;
  if (!bar.querySelector("[data-selection]") || (bar.contains(focused) && !focused!.closest("[data-selection]"))) return;
  bar.setAttribute("data-selection-instead", "asked");
  const without = bar.getBoundingClientRect().height;
  bar.removeAttribute("data-selection-instead");
  if (bar.getBoundingClientRect().height <= without + 1) return;
  /* A property of its own: the caller's `style` may hold a `min-height`. */
  bar.style.setProperty("--_table-toolbar-held", `${without}px`);
  bar.setAttribute("data-selection-instead", "shown");
}

/** "New row" (ADR-0036): opens an empty Row draft above the rows of a grid
    with `onRowAdd` - in the toolbar, or beneath the table without one. */
export function NewRowButton({ registry }: { registry: Registry }) {
  const wording = useWording();
  const size = useToolbarSize();
  return (
    <Button size={size} variant="secondary" onClick={() => registry.addRow?.()}>
      {wording.newRow}
    </Button>
  );
}

export function TableToolbar({
  registry,
  className,
  children,
  own = false,
  size = "sm",
  frame,
}: {
  registry: Registry | null;
  className?: string;
  children?: ReactNode;
  /** The toolbar the table puts up itself: it carries only conditions, the
      ratio and the way back. The selection and its bulk actions belong to a
      toolbar somebody put there - otherwise a control nobody provided for
      would appear with the first tick. */
  own?: boolean;
  /** The size of the controls in it (toolbarSize.ts). */
  size?: ToolbarSize;
  /** The rest and the ref of a `Toolbar`, for its element. */
  frame?: HTMLAttributes<HTMLDivElement> & RefProp<HTMLDivElement>;
}) {
  const wording = useWording();
  const formats = useFormats();
  const hook = registry?.hook ?? null;
  const rightRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bar = rightRef.current?.parentElement;
    if (bar) fitSelection(bar);
  });
  const connected = hook !== null;
  useLayoutEffect(() => {
    const bar = rightRef.current?.parentElement;
    if (!bar || typeof ResizeObserver === "undefined") return;
    /* The width only: the height is what the fit itself changes. */
    let width = bar.clientWidth;
    const observer = new ResizeObserver(() => {
      if (bar.clientWidth === width) return;
      width = bar.clientWidth;
      fitSelection(bar);
    });
    observer.observe(bar);
    return () => observer.disconnect();
  }, [connected]);

  let conditions: ReactNode = null;
  let right: ReactNode = null;
  if (registry && hook) {
    const snapshot = hook.publicSnapshot;
    const restricted = snapshot.search !== "" || Object.keys(snapshot.conditions).length > 0;
    /* The selection WITHIN the filtered set - the same set the user sees and
       the one "select all" acts on. What lies outside stays selected but is
       not treated along with it: a button that does more than it announces is
       the worst kind of button. An empty selection holds no row and says so
       without a pass over the filtered set. */
    const group = snapshot.server && !own ? hook.chosenGroup : null;
    const selected = own || group || snapshot.selection.count === 0
      ? []
      : (hook.selectedRows ?? snapshot.filtered.filter((row) => snapshot.selection.isSelected(hook.rowKey(row))));
    /* In server mode "all that match" is a state, not rows: the count is the
       server's less the exceptions, and an action gets the request instead. */
    const all = snapshot.server && snapshot.selection.allMatching && !own;
    const selectedTotal = group ? group.count - group.except.length : all ? (hook.matches ?? 0) - snapshot.selection.except.size : selected.length;
    const chosen = all || group !== null;
    const bulkActions = registry.hasRowActions() ? registry.actions.ordered().filter((a) => a.spec.bulk) : [];

    conditions = (
      <>
        <GroupingTag registry={registry} hook={hook} />
        <Conditions registry={registry} hook={hook} />
      </>
    );
    /* Holding nothing but the empty ratio, the group leaves the flow. Said
       here, not by `:has(:empty)` in the style: a browser that does not ask
       that again when the ratio's text comes keeps the group out of the flow. */
    const idle = !restricted && selectedTotal === 0 && !registry.rowAdding;
    right = (
      <div ref={rightRef} data-selection-only={(!restricted && !registry.rowAdding) || undefined} className={cx(styles.toolbarGroup, idle && styles.toolbarGroupIdle)}>
        <span role="status" className={styles.filteredCount}>
          {!restricted || registry.skeleton
            ? ""
            : snapshot.server
              ? /* The server counts the matches only; a total beside them would be a second request. */
                hook.matches === null ? "" : wording.entries(hook.matches, formats.count(hook.matches))
              : wording.filteredOfTotal(formats.count(snapshot.filtered.length), formats.count(hook.tableState.total ?? hook.admitted.length), hook.tableState.total ?? hook.admitted.length)}
        </span>
        {restricted && (
          <Button size={size} variant="ghost" onClick={() => resetSearchAndFilters(snapshot)}>
            {wording.resetAll}
          </Button>
        )}
        {selectedTotal > 0 && (
          <>
            <span data-selection className={styles.toolbarInfo}>{wording.selectedCount(selectedTotal, formats.count(selectedTotal))}</span>
            {bulkActions.map(({ key, spec }) => {
              /* Acts on the selected rows where it is shown and enabled. In server
                 mode "all that match" has no rows to ask, so only the booleans count. */
              const applies = chosen ? undefined : selected.filter((row) => !holds(spec.hidden, row) && !holds(spec.disabled, row));
              if (chosen ? holds(spec.hidden) : selected.every((row) => holds(spec.hidden, row))) return null;
              const count = applies?.length;
              const label = count !== undefined && count < selected.length
                ? `${spec.label} (${wording.ofSelected(formats.count(count), formats.count(selected.length))})`
                : spec.label;
              return (
                <Button
                  key={key}
                  data-selection
                  size={size}
                  variant={spec.tone === "danger" ? "danger" : "secondary"}
                  disabled={chosen ? holds(spec.disabled) : count === 0}
                  onClick={() =>
                    (spec.onSelect as (rows: readonly unknown[] | AllMatching<RowKey>) => void)(
                      group
                        ? { request: snapshot.request!, except: [...group.except], group: group.path }
                        : all
                          ? { request: snapshot.request!, except: [...snapshot.selection.except] }
                          : applies!,
                    )}
                >
                  {label}
                </Button>
              );
            })}
          </>
        )}
        {registry.rowAdding && <NewRowButton registry={registry} />}
      </div>
    );
  }

  return (
    <ToolbarSizeContext value={size}>
      {/* The controls a caller puts in take the toolbar's size as well - a
          select or a multiselect of one's own stands level with the search
          without a word (ADR-0041). */}
      <ControlSizeProvider size={size}>
        <div
          {...frame}
          onFocus={(event) => {
            frame?.onFocus?.(event);
            holdFocus(registry, event);
          }}
          onBlur={(event) => {
            frame?.onBlur?.(event);
            releaseFocus(registry, event);
          }}
          className={cx(styles.toolbar, size === "md" && styles.toolbarMd, className)}
        >
          <div className={styles.toolbarGroup}>
            {children}
            {conditions}
          </div>
          {right}
        </div>
      </ControlSizeProvider>
    </ToolbarSizeContext>
  );
}
