/* The focus of a control that takes itself away - "Reset", the last tag of the
   toolbar, an action that removes its own row. It would fall to the body, and
   the next Tab would begin at the top of the page. */

import { useLayoutEffect } from "react";
import type { FocusEvent as ReactFocusEvent, RefObject } from "react";
import type { Registry } from "./registry";

/** Notes the control that has the focus, in the toolbar or in the table - from their `onFocus`, which a menu opened there reaches too. */
export function holdFocus(registry: Registry | null, event: ReactFocusEvent<HTMLElement>) {
  registry?.holdFocus({ element: event.target, home: event.currentTarget });
}

/** Forgets it where the focus leaves on its own - not with the window, where the control stays the active one. */
export function releaseFocus(registry: Registry | null, event: ReactFocusEvent<HTMLElement>) {
  if (document.activeElement !== event.target) registry?.holdFocus(null);
}

/** A held control that left the document hands the focus to the first button of its toolbar, where the caller's parts
    stand, otherwise to the table's scroll area. Never to a text field: a phone would open its keyboard. */
export function useKeptFocus(registry: Registry, tableRef: RefObject<HTMLTableElement | null>) {
  useLayoutEffect(() => {
    const home = registry.takeLostFocus();
    if (!home || document.activeElement !== document.body) return;
    const parts = home.isConnected && home !== tableRef.current ? home.firstElementChild : null;
    const next = parts?.querySelector<HTMLElement>("button:not(:disabled)") ?? tableRef.current?.parentElement;
    next?.focus({ preventScroll: true });
  });
}
