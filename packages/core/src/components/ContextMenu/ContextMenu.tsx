import { fixedOrigin } from "../../lib/portalTarget";
import type { PortalTarget } from "../../lib/portalTarget";
import { useCallback, useInsertionEffect, useLayoutEffect, useRef, useState } from "react";
import { activeIn } from "../../lib/activeIn";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { Popover } from "../Popover";
import { keepFocus } from "../../lib/keepFocus";
import { MENU_ITEMS, MenuContext, handleMenuKeyDown } from "../Menu/Menu";
import { givingBack } from "../../lib/focusReturn";
import styles from "../Menu/Menu.module.css";

/* ------------------------------------------------------------------ */
/* ContextMenu – the menu of a point.                                 */
/* ------------------------------------------------------------------ */

interface ContextMenuBase {
  /** Accessible name of the menu: what it acts on. A context menu has no
      trigger whose label could name it. */
  "aria-label"?: string;
  /** Whether the menu stands. Controlled, like `Popover`: a right-click
      opens it only because the caller says so. */
  open: boolean;
  /** Reports every wish to change the state – an entry chosen, Escape, an
      outside click. */
  onOpenChange: (open: boolean) => void;
  /** Where the menu opens, in client coordinates – the point that
      `useContextMenuTrigger` hands to its callback (right-click, context-menu
      key or long press), or any `clientX` and `clientY` of your own. At a window edge the panel
      flips and clamps as every popover does. */
  position: { x: number; y: number };
  /** The entries – `MenuItem` and `MenuSeparator`, as in `Menu`. */
  children: ReactNode;
}

/** The props of `ContextMenu`. The menu is named by what it acts on - it has
    no trigger whose label could name it: `aria-label` is required. */
export type ContextMenuProps = ContextMenuBase & {
  /** Accessible name of the menu: what it acts on. */
  "aria-label": string;
};

/**
 * A menu that opens at a point instead of under a trigger – for a right-click
 * on something that is not a button: a canvas, a row, a subtask. Open it with
 * `useContextMenuTrigger`, which also covers the context-menu key and a long
 * press, the only way on iOS.
 *
 * It hangs from an invisible anchor that stands at the point, so the one
 * popover does the placing, the dismissal and the portal. The focus goes to
 * the first entry and, on closing, back to where it was when the menu opened.
 */
export function ContextMenu({ open, onOpenChange, position, "aria-label": name, children }: ContextMenuProps) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const returnRef = useRef<HTMLElement | null>(null);

  /* The focus is noted in the commit that opens the menu, before the first
     entry takes it: opened again, the panel arrives in that same commit, and
     only an insertion effect runs before its ref. */
  useInsertionEffect(() => {
    if (!open) return;
    const active = activeIn(anchorRef.current);
    returnRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
  }, [open]);

  /* On to the first entry as soon as the panel stands. An effect on `open`
     would run too early: the popover finds its portal target in an effect of
     its own, and the panel arrives a pass later. */
  const panelRef = useRef<HTMLDivElement | null>(null);
  const attachPanel = useCallback((node: HTMLDivElement | null) => {
    panelRef.current = node;
    if (!node) return;
    const stop = keepFocus(node, MENU_ITEMS);
    node.querySelector<HTMLButtonElement>(MENU_ITEMS)?.focus();
    return stop;
  }, []);

  /* The popover measures on opening, scroll and resize, not when its anchor
     moves: another point while it stands is another panel. Only while open, or a
     caller resetting the point on closing would cut the exit off. */
  const [point, setPoint] = useState(position);
  /* Each opening is a panel of its own as well: in a transformed place the anchor has moved with the page
     since, and a panel that stands already would measure before it is put back. */
  const [wasOpen, setWasOpen] = useState(open);
  const [opening, setOpening] = useState(0);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpening(opening + 1);
  }
  // `Object.is`: a NaN is never equal to itself, and the render would set the point for ever.
  if (open && !(Object.is(point.x, position.x) && Object.is(point.y, position.y))) setPoint(position);

  /* The point is the window's: where the anchor's surroundings are zoomed or
     transformed it is written in their pixels. Before the popover measures, and
     only while open: closed, the anchor keeps its place, so that the menu opened
     there again is measured against it. */
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!open || !anchor?.parentNode) return;
    // The parent may be a shadow root.
    const { x, y, scale } = fixedOrigin(anchor.parentNode as PortalTarget);
    anchor.style.left = `${(position.x - x) / scale}px`;
    anchor.style.top = `${(position.y - y) / scale}px`;
  });

  const close = () => {
    onOpenChange(false);
    givingBack(() => returnRef.current?.focus({ preventScroll: true }));
  };

  return (
    <>
      <span
        ref={anchorRef}
        data-context-menu-anchor=""
        aria-hidden="true"
        style={{ position: "fixed", width: 0, height: 0, pointerEvents: "none" }}
      />
      <Popover
        key={`${opening},${point.x},${point.y}`}
        open={open}
        onOpenChange={onOpenChange}
        anchorRef={anchorRef}
        focusRef={returnRef}
        offset={0}
        role="menu"
        aria-label={name}
        className={styles.panel}
        /* With no entry to take the focus it stays where it was: a Tab from there closes too. */
        closeOnTabOut
      >
        <div
          ref={attachPanel}
          className={styles.content}
          onKeyDown={(event: ReactKeyboardEvent<HTMLDivElement>) => handleMenuKeyDown(event, panelRef.current, close)}
          /* A right-click on the menu itself is not one for the system's menu. */
          onContextMenu={(event) => event.preventDefault()}
        >
          <MenuContext value={{ close }}>{children}</MenuContext>
        </div>
      </Popover>
    </>
  );
}
