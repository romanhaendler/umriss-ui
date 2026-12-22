/* What the rows read from the table's frame about being chosen: the current row
   (ADR-0071) - the application's key, marked on its row, and the click that
   reports a choice - and the rows' addresses, which rowLink.ts follows. */

import { createContext } from "react";
import type { MouseEvent, ReactNode } from "react";
import { FOCUSABLE } from "./gridKeys";
import type { RowKey, RowLinkProps } from "./types";

/** What a row reads: the key to mark, how a choice of a row is reported -
    absent when the table does not report - and the rows' addresses. */
export const CurrentRowContext = /* @__PURE__ */ createContext<{
  key: RowKey | null | undefined;
  report: ((row: unknown) => void) | undefined;
  rowHref?: (row: unknown) => string | undefined;
  renderRowLink?: (props: RowLinkProps, row: unknown) => ReactNode;
}>({ key: undefined, report: undefined });

/** The row object of each body row's element, set while the table reports.
    A group header, a detail, the footer and a new-row draft are never in it. */
export const rowOfElement = /* @__PURE__ */ new WeakMap<Element, unknown>();

/** The row a click landed in, when it is inside this table and not on one of
    the row's controls. */
export function rowOfClick(event: MouseEvent<HTMLTableElement>): HTMLTableRowElement | undefined {
  const target = event.target;
  if (!(target instanceof Element)) return undefined;
  const tr = target.closest("tr");
  if (!tr || !event.currentTarget.contains(tr)) return undefined;
  /* A cell is a focusable stop in grid mode, a virtual row is one anywhere:
     neither is a control. A label is the box of a checkbox. */
  const control = target.closest(`${FOCUSABLE}, label`);
  if (control && control !== tr && control.tagName !== "TD" && control.tagName !== "TH" && tr.contains(control)) return undefined;
  return tr;
}

/** A primary click on a body row, outside the controls of the row. */
export function chooseRow(
  event: MouseEvent<HTMLTableElement>,
  rowKey: (row: unknown) => RowKey,
  report: (key: RowKey, row: unknown) => void,
) {
  const tr = event.button === 0 ? rowOfClick(event) : undefined;
  if (!tr || !rowOfElement.has(tr)) return;
  const row = rowOfElement.get(tr);
  report(rowKey(row), row);
}
