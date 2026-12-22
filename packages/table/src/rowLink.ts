/* A row that leads to a page of its own (ADR-0084): the row header holds a real
   link, and a click elsewhere in the row is passed on to it. */

import type { MouseEvent as ReactMouseEvent } from "react";
import { rowOfClick } from "./currentRow";
import { warnOnce } from "./dev";

/* Core's `lib/safeTarget`, which core does not export: only these schemes pass,
   so `javascript:`, `vbscript:` and `data:` never become a link. */
const SAFE_PROTOCOLS = ["http:", "https:", "mailto:", "tel:"];

/** The row's address, when `rowHref` gives one that may be followed. */
export function addressOf(rowHref: ((row: unknown) => string | undefined) | undefined, row: unknown): string | undefined {
  const href = rowHref?.(row);
  if (href === undefined) return undefined;
  try {
    const base = typeof document === "undefined" ? "http://localhost/" : document.baseURI;
    if (SAFE_PROTOCOLS.includes(new URL(href, base).protocol)) return href;
  } catch {
    // Not an address at all: refused below.
  }
  warnOnce("rowHrefScheme", "`rowHref` gave an address with an unsafe scheme; only http, https, mailto, tel and relative addresses become a link.");
  return undefined;
}

/** The row header's link of the row a click landed in - outside the row's
    controls and the link itself. A cell that edits and a row in its draft keep
    their clicks. */
function linkOfClick(event: ReactMouseEvent<HTMLTableElement>): HTMLAnchorElement | undefined {
  const tr = rowOfClick(event);
  if (!tr || tr.closest("table") !== event.currentTarget || tr.hasAttribute("data-draft")) return undefined;
  if ((event.target as Element).closest("[data-edit], [data-editing]")) return undefined;
  return tr.querySelector<HTMLAnchorElement>(':scope > th[scope="row"] a[href]') ?? undefined;
}

/** `click` and `auxclick` on the table. The primary button clicks the link with
    the same modifier keys, so a router's handler on it sees them from anywhere
    in the row; Ctrl, Cmd, Shift and the middle button open a new tab. */
export function followRow(event: ReactMouseEvent<HTMLTableElement>) {
  if (event.defaultPrevented || event.button > 1) return;
  const link = linkOfClick(event);
  if (!link) return;
  if (event.button === 1) {
    window.open(link.href, "_blank", "noopener");
    return;
  }
  /* The end of a drag over the row's text: the reader selects, not navigates. */
  const selection = window.getSelection();
  const tr = link.closest("tr")!;
  if (selection && !selection.isCollapsed && (tr.contains(selection.anchorNode) || tr.contains(selection.focusNode))) return;
  const { ctrlKey, metaKey, shiftKey, altKey } = event;
  const click = new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey, metaKey, shiftKey, altKey });
  /* Not every engine opens a tab for a dispatched click - WebKit follows it in
     place -, so with these keys the table opens it, unless a handler on the way,
     a router's, has taken the click. */
  const openTab = (seen: Event) => {
    if (seen !== click || seen.defaultPrevented) return;
    seen.preventDefault();
    window.open(link.href, "_blank", "noopener");
  };
  if (ctrlKey || metaKey || shiftKey) window.addEventListener("click", openTab);
  link.dispatchEvent(click);
  window.removeEventListener("click", openTab);
}

/** Shift would stretch a text selection to the click, Ctrl and Cmd select the
    whole cell in Firefox, and the middle button would start autoscrolling: none
    of it happens where the row is a link. */
export function holdRowPress(event: ReactMouseEvent<HTMLTableElement>) {
  const held = event.button === 0 && (event.shiftKey || event.ctrlKey || event.metaKey);
  if ((event.button === 1 || held) && linkOfClick(event)) event.preventDefault();
}
