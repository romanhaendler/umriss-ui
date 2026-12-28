import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { activeIn } from "../../lib/activeIn";
import type { CSSProperties, FocusEvent, ReactNode, RefObject } from "react";
import { createPortal, flushSync } from "react-dom";
import { cx } from "../../lib/cx";
import { SurfaceSizeReset } from "../../lib/controlSize";
import { FormFieldBoundary } from "../FormField";
import { followAnchor } from "../../lib/followAnchor";
import { clippedAway, computePosition, motionOrigin, visibleViewport } from "./position";
import type { PopoverAlign, PopoverPosition, Side } from "./position";
import styles from "./Popover.module.css";
import { usePortalTarget } from "../../lib/provider";
import { FOREIGN_MODAL, absoluteOrigin, fixedOrigin, isShadowRoot, portalTargetFor, schemeFor } from "../../lib/portalTarget";
import type { PortalTarget } from "../../lib/portalTarget";
import { usePresence } from "../../lib/motion";
import { firstTabStop, focusNearest, lastTabStop, stopsBefore } from "../../lib/firstTabStop";
import { givingBack, noteOpener } from "../../lib/focusReturn";
import { isCovered, isTopSurface, openSurface } from "../../lib/openStack";

/* What Safari's Tab stops at without its "every item" setting. */
const FIELDS =
  'input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="hidden"], :disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]';

/* A surface opened from inside a panel belongs to it: the panel portals
   elsewhere, so the DOM cannot tell, and the React tree does. Each open
   popover registers its "contains" with the popover around it, at any depth. */
const ParentPanel = createContext<((contains: (node: Node) => boolean) => () => void) | null>(null);

/* Whether the window holds the anchor in place while the page scrolls: it or an
   ancestor is fixed, or sticky and stuck to the window just now. A sticky box
   stuck to a scroller of its own still moves with the page. */
function heldByWindow(anchor: Element): boolean {
  const view = anchor.ownerDocument.defaultView;
  if (!view) return false;
  let stuck = false;
  for (let node: Element | null = anchor; node && node !== anchor.ownerDocument.body; node = node.parentElement) {
    const style = view.getComputedStyle(node);
    if (style.position === "fixed") return true;
    if (stuck && /auto|scroll|hidden/.test(style.overflowY)) stuck = false;
    if (style.position === "sticky") {
      const rect = node.getBoundingClientRect();
      // "auto" reads as NaN, which compares as false.
      stuck ||= rect.top <= parseFloat(style.top) + 0.5 || rect.bottom >= view.innerHeight - parseFloat(style.bottom) - 0.5;
    }
  }
  return stuck;
}

/** Why a popover asks to close: Escape, a click outside, a scroll
    (`hideOnScroll`), the anchor clipped away by a scrolling container or gone
    from the page, a Tab
    out of the panel (`closeOnTabOut`). */
export type PopoverCloseReason = "escape" | "outside" | "scroll" | "clipped" | "tab";

/** The props of `Popover`. */
export interface PopoverProps {
  /** Whether the surface stands. Controlled: the popover never opens itself. */
  open: boolean;
  /** Reports every wish to change the state – outside click, Escape,
      scrolling. Whether it closes as a result is the caller's decision. A
      wish to close carries its `PopoverCloseReason`. */
  onOpenChange: (open: boolean, reason?: PopoverCloseReason) => void;
  /** Trigger the panel hangs from (the reference for the position). */
  anchorRef: RefObject<HTMLElement | null>;
  /**
   * Element that receives the focus on closing. Needed where the anchor is
   * a non-focusable shell and the actual trigger sits inside it.
   *
   * @default anchorRef
   * @experimental for builders of composite fields; a minor release may change it.
   */
  focusRef?: RefObject<HTMLElement | null>;
  /** Further elements whose click does not count as an outside click (e.g. the clear ×).
      @experimental for builders of composite fields; a minor release may change it. */
  insideRefs?: ReadonlyArray<RefObject<HTMLElement | null>>;
  /** Where the surface points as long as there is room. Where there is none,
      it flips to the other side and clamps to the edge of the window. */
  align?: PopoverAlign;
  /** Distance between trigger and surface, in pixels. */
  offset?: number;
  /** "anchor" takes over the width of the trigger, a number fixes it. */
  width?: "anchor" | "auto" | number;
  /** Minimum width when the width comes from the anchor. */
  minWidth?: number;
  /** Give the focus back to the trigger on closing. */
  restoreFocus?: boolean;
  /** Close on scrolling instead of travelling along – for tooltips. */
  hideOnScroll?: boolean;
  /**
   * Role of the surface. `"none"` where an inner element carries the role.
   *
   * @default "dialog"
   */
  role?: "dialog" | "listbox" | "menu" | "tooltip" | "none";
  /** Accessible name of the surface. Needed as soon as it carries a `role`:
      a named role without a name is a riddle for a screen reader. Left out,
      the anchor names the surface. */
  "aria-label"?: string;
  /** Fixed id of the surface – for `aria-controls` on the trigger. */
  id?: string;
  /** Additional class on the surface. */
  className?: string;
  /** A Tab past the last control of the panel, or a Shift+Tab before its first, closes it and
      moves on from the anchor, so that the focus never falls to the page's end. A surface
      opened from inside the panel belongs to it: tabbing into or back from it is not out.
      `false` keeps the panel open.
      @default true */
  closeOnTabOut?: boolean;
  /** Runs when the focus leaves any element of the surface (it bubbles from
      the panel and from what is portalled out of it).
      @experimental for builders of composite fields; a minor release may change it. */
  onBlur?: (event: FocusEvent<HTMLDivElement>) => void;
  /** What stands in the surface. */
  children: ReactNode;
}

/**
 * The one closable, anchored surface. It owns: the portal, the position
 * including clamping and flipping, the outside click, Escape with focus
 * return, travelling along on scroll, stacking order, entrance from its motion
 * origin and exit.
 *
 * Two things it takes off the callers' hands:
 *
 * - It portals into the nearest <dialog> ancestor of the anchor, otherwise
 *   into the body. A menu in a modal would land behind the dialog otherwise,
 *   because a portal at the body does not reach the top layer.
 * - It resets the FormField context inside the panel. Without that, form
 *   elements in the panel inherit the field id of the trigger, and a click on
 *   their label closes the panel.
 */
export function Popover({
  open,
  onOpenChange,
  anchorRef,
  focusRef,
  insideRefs,
  align = "start",
  offset,
  width = "auto",
  minWidth,
  restoreFocus = true,
  hideOnScroll = false,
  role: roleProp,
  "aria-label": name,
  id,
  className,
  closeOnTabOut = true,
  onBlur,
  children,
}: PopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const role = roleProp === "none" ? undefined : (roleProp ?? "dialog");
  const generatedId = useId();
  const panelId = id ?? generatedId;
  const anchorNameId = useId();
  const registerInParent = useContext(ParentPanel);
  const nested = useRef(new Set<(node: Node) => boolean>());
  const registerNested = useCallback((contains: (node: Node) => boolean) => {
    nested.current.add(contains);
    return () => void nested.current.delete(contains);
  }, []);
  const insideRefsRef = useRef(insideRefs);
  useEffect(() => {
    insideRefsRef.current = insideRefs;
  });
  const [position, setPosition] = useState<(PopoverPosition & { glued: boolean }) | null>(null);
  /* Portal target, set in an effect: no ref may be read during the render. */
  const [target, setTarget] = useState<PortalTarget | null>(null);
  /* Read once at opening, with the target. */
  const [colorScheme, setColorScheme] = useState<string | undefined>();
  const portalTarget = usePortalTarget();
  /* In the body the panel is absolute: the browser scrolls it with the page
     and it never trails - unless the anchor stands still under the scroll.
     Every other target keeps the fixed box. */
  const inBody = !!target && !isShadowRoot(target) && target === target.ownerDocument.body;
  /* The side the panel stands on is its preferred side for the next measure:
     it switches only when that side runs out, not when the first has room again. */
  const sideRef = useRef<Side>("bottom");
  /* Closed, it stays for its exit - inert, and no longer listening. */
  const present = usePresence(open, panelRef, "--u-duration-exit-fast");
  const closing = present && !open;
  /* Every opening starts anew, also one during the exit: its content mounts and
     takes the focus as on the first, and the panel has no place until it is
     measured - at its last one, that focus would scroll the page there. */
  const [opening, setOpening] = useState({ open, count: 0 });
  if (opening.open !== open) {
    setOpening({ open, count: opening.count + (open ? 1 : 0) });
    if (open) setPosition(null);
  }

  /* The way of the Tab under way, 0 for none or for one already dealt with. */
  const tabbed = useRef(0);
  /* The tab stops before the anchor, read while it stands: for one that has left the page. */
  const stopsRef = useRef<HTMLElement[]>([]);
  /* The anchor's element beside them: React empties `anchorRef` before an unmounting popover can look. */
  const heldRef = useRef<Element | null>(null);

  const close = useCallback(
    (returnFocus: boolean, reason: PopoverCloseReason) => {
      /* A panel closed by scrolling takes the focus it holds with it: that goes back to the trigger. */
      const panel = panelRef.current;
      const orphaned = (reason === "scroll" || reason === "clipped") && !!panel && panel.contains(activeIn(panel));
      onOpenChange(false, reason);
      // Never scrolling: the page may have been scrolled away from the trigger on purpose.
      if ((returnFocus || orphaned) && restoreFocus) {
        givingBack(() => {
          (focusRef ?? anchorRef).current?.focus({ preventScroll: true });
          /* A trigger that is gone took nothing: the nearest tab stop before where it stood. */
          if (orphaned && panel.contains(activeIn(panel))) focusNearest(stopsRef.current);
        });
      }
    },
    [onOpenChange, restoreFocus, anchorRef, focusRef],
  );
  /* Read through a ref: a fresh `onOpenChange` per render must not rebuild the
     listeners, which would move this panel above a nested one in the open stack. */
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  /* Measure and set before painting, so the clamping holds from the first
     opening: before the panel is in the document its size would measure zero. */
  const measure = useCallback(() => {
    const anchor = anchorRef.current;
    const anchorRect = anchor?.getBoundingClientRect();
    const panel = panelRef.current;
    if (!anchor || !anchorRect || !panel) return;
    /* Lifting the previous cut below would drop how far the panel is scrolled. */
    const scrolled = panel.scrollTop;

    /* A fixed box counts from an ancestor that transforms (a foreign dialog
       centred by a translate), not from the window; an absolute one from the
       body's containing block, scroll included. All geometry here is in
       viewport pixels; what is written is divided by the box's scale (CSS
       `zoom`), or it would be scaled a second time. */
    // shortcut: an anchor in a nested scrolling container still trails that container's scroll, fix by following it per frame.
    const glued = inBody && !heldByWindow(anchor);
    const origin = glued ? absoluteOrigin(target as HTMLElement) : fixedOrigin(target!);
    const px = (value: number) => `${value / origin.scale}px`;

    /* Width first and immediately: it influences the wrapping and thereby the
       height that is measured next. */
    if (width === "anchor") {
      /* `minWidth` is a CSS length already. */
      panel.style.width = `${minWidth ? Math.max(anchorRect.width / origin.scale, minWidth) : anchorRect.width / origin.scale}px`;
    } else if (typeof width === "number") {
      panel.style.width = `${width}px`;
    }


    /* Never wider than the visible part of the window: on a pinch-zoomed
       page that is narrower than the 100vw the stylesheet limits it to. */
    const viewport = visibleViewport();
    panel.style.setProperty("--_room", px(viewport.width - 16));
    /* For a stylesheet that grows its panel from the anchor's width on; capped
       as well, because a minimum wins over the maximum. */
    panel.style.setProperty("--_anchor", px(Math.min(anchorRect.width, viewport.width - 16)));
    /* The previous cut goes first, or a panel cut to its room measures as if
       it fitted: back to the visible part of the window (the stylesheet's
       100dvh is the layout viewport's). Set by hand like the width: it must
       hold before the height is read. */
    panel.style.maxHeight = px(viewport.height - 16);

    // The exact size, not offsetWidth/-Height: those round.
    const size = panel.getBoundingClientRect();
    /* The entry animation scales the panel from 0.96, and the rectangle is
       taken while it runs: without dividing the scale out, a tall panel is
       placed as if it were smaller and sticks out of the window at the bottom. */
    const transform = getComputedStyle(panel).transform;
    const scale = transform && transform !== "none" ? new DOMMatrixReadOnly(transform).a : 1;
    const next = computePosition(
      anchorRect,
      { width: size.width / scale, height: size.height / scale },
      viewport,
      { align, offset, side: sideRef.current },
    );
    if (next.maxHeight !== undefined) panel.style.maxHeight = px(next.maxHeight);
    panel.scrollTop = scrolled;
    sideRef.current = next.side;
    /* Whole pixels: text in a panel at a fractional place blurs and wavers. */
    const top = Math.round(next.top - origin.y) / origin.scale;
    const left = Math.round(next.left - origin.x) / origin.scale;
    /* The same place keeps the same state: nothing re-renders, nothing moves. */
    /* `maxHeight` goes on into the panel's style, so in its pixels. */
    if (next.maxHeight !== undefined) next.maxHeight /= origin.scale;
    setPosition((prev) =>
      prev && prev.top === top && prev.left === left && prev.side === next.side && prev.align === next.align && prev.maxHeight === next.maxHeight && prev.glued === glued
        ? prev
        : { ...next, top, left, glued },
    );
  }, [anchorRef, align, offset, width, minWidth, target, inBody]);

  useLayoutEffect(() => {
    if (!open) return;
    /* Dialog, then the setting, then the body (`portalTargetFor`). It reads
       the DOM, so it runs in the effect. */
    sideRef.current = "bottom";
    const next = portalTargetFor(anchorRef.current, portalTarget);
    setTarget(next);
    setColorScheme(schemeFor(anchorRef.current, next));
  }, [open, anchorRef, portalTarget]);

  useLayoutEffect(() => {
    if (!open || !target) return;
    // Runs before painting, so the position never flickers.
    measure();
  }, [open, target, measure]);

  useEffect(() => {
    if (!open) return;

    const self = { element: () => panelRef.current };
    const leaveStack = openSurface(self);
    const isInside = (node: Node): boolean =>
      /* Any tip counts as inside: it stands outside the panel it belongs to, and one
         that only repeats its trigger's name is not tied to it by anything. */
      !!(node as Element).closest?.('[role="tooltip"]') ||
      panelRef.current?.contains(node) ||
      [...nested.current].some((contains) => contains(node)) ||
      anchorRef.current?.contains(node) ||
      (insideRefsRef.current ?? []).some((ref) => ref.current?.contains(node));

    /* An outside click does not take the focus back – the pointer is elsewhere already. Only a press that
       moves no focus (a `preventDefault`, as on a field's cross) leaves it in the panel that goes. */
    const handlePointerDown = (event: MouseEvent) => {
      /* The first node of the composed path: inside a shadow root `target` is
         retargeted to the host, which no ref contains. */
      if (isInside(event.composedPath()[0] as Node) || isCovered(self)) return;
      const panel = panelRef.current;
      /* A press on the field's own label is a second press on the field: it closes, keeps the focus
         there, and the label's click does not open again. */
      const label = [anchorRef, focusRef]
        .flatMap((ref) => Array.from((ref?.current as HTMLInputElement | null)?.labels ?? []))
        .find((each) => each.contains(event.composedPath()[0] as Node));
      if (label) {
        event.preventDefault();
        const swallow = (click: Event) => click.preventDefault();
        label.addEventListener("click", swallow, { once: true });
        const view = label.ownerDocument.defaultView ?? window;
        view.addEventListener("mouseup", () => setTimeout(() => label.removeEventListener("click", swallow)), { once: true, capture: true });
        closeRef.current(true, "outside");
        return;
      }
      closeRef.current(event.defaultPrevented && !!panel && panel.contains(activeIn(panel)), "outside");
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      // While an input method composes, Escape drops its candidate.
      if (event.key !== "Escape" || event.isComposing || !isTopSurface(self)) return;
      /* Escape closes the panel and nothing more: the same key is a dialog's
         close request. */
      event.preventDefault();
      closeRef.current(true, "escape");
    };
    /* A foreign dialog listens for Escape in the capture phase of the
       document and would close with the panel. The window's capture comes
       first: the key is taken there, before anything else sees it. */
    const claimKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !isTopSurface(self)) return;
      event.stopPropagation();
      handleKeyDown(event);
    };

    // One recomputation per frame instead of one per scroll event.
    let requested = 0;
    const reposition = () => {
      if (requested) return;
      requested = requestAnimationFrame(() => {
        requested = 0;
        /* An anchor scrolled out of a clipping container leaves the panel
           floating over the page: it closes. */
        if (anchorRef.current && clippedAway(anchorRef.current)) closeRef.current(false, "clipped");
        /* In this frame, not the next: a sticky anchor that starts or stops
           sticking turns the panel from absolute to fixed with it. */
        else flushSync(measure);
      });
    };
    const handleScroll = (event: Event) => {
      /* A scroll inside the panel moves nothing the position depends on; a
         re-measure would drop its cut and jump it back to its top. */
      if (event.target instanceof Node && panelRef.current?.contains(event.target)) return;
      if (hideOnScroll) closeRef.current(false, "scroll");
      else reposition();
    };
    /* The on-screen keyboard and a zoom change the visible part of the window
       without a scroll or resize of the window itself: the keyboard comes up
       only after the field has the focus and the panel already stands. */
    /* The anchor's own document and window: in an iframe the global ones
       are the top page's. */
    const doc = anchorRef.current?.ownerDocument ?? document;
    const win = doc.defaultView ?? window;
    const visualViewport = win.visualViewport;
    const inForeignModal = !!anchorRef.current?.closest(FOREIGN_MODAL);

    /* Safari's Tab skips buttons, so it leaves a panel from a field before
       the last stop, where the panel's own keys cannot see it. What a Tab
       brings outside closes the panel too; one that left the panel is sent on
       from the anchor: forward to the next field, back to the trigger. */
    /* Where the Tab was pressed is noted with it: on the way past the page's
       end the focus reports no element it came from. */
    tabbed.current = 0;
    let left = false;
    const noteTab = (event: Event) => {
      const key = event as KeyboardEvent;
      tabbed.current = key.key !== "Tab" ? 0 : key.shiftKey ? -1 : 1;
      const from = event.composedPath()[0] as Node;
      /* From the body it is the same way on. */
      if (from !== doc.body) {
        left = !!panelRef.current?.contains(from) || [...nested.current].some((contains) => contains(from));
      }
    };
    const handleFocusOut = (event: globalThis.FocusEvent) => {
      const anchor = anchorRef.current;
      if (!tabbed.current || !anchor || isInside(event.composedPath()[0] as Node) || isCovered(self)) return;
      const way = tabbed.current;
      tabbed.current = 0;
      closeRef.current(false, "tab");
      if (!left) return;
      const trigger = (focusRef ?? anchorRef).current;
      if (way < 0) {
        trigger?.focus();
        return;
      }
      const after = [...doc.querySelectorAll<HTMLElement>(FIELDS)].filter(
        (el) =>
          el.tabIndex >= 0 &&
          !anchor.contains(el) &&
          !panelRef.current?.contains(el) &&
          anchor.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING,
      );
      /* Nearest first, and the trigger where no field follows. */
      focusNearest([...(trigger ? [trigger] : []), ...after.reverse()]);
    };
    if (closeOnTabOut) {
      doc.addEventListener("keydown", noteTab, true);
      doc.addEventListener("mousedown", noteTab, true);
      doc.addEventListener("focusin", handleFocusOut);
    }

    const unregister = registerInParent?.(isInside);
    doc.addEventListener("mousedown", handlePointerDown);
    doc.addEventListener("keydown", handleKeyDown);
    if (inForeignModal) win.addEventListener("keydown", claimKeyDown, true);
    win.addEventListener("scroll", handleScroll, true);
    win.addEventListener("resize", handleScroll);
    visualViewport?.addEventListener("resize", reposition);
    visualViewport?.addEventListener("scroll", reposition);
    return () => {
      visualViewport?.removeEventListener("resize", reposition);
      visualViewport?.removeEventListener("scroll", reposition);
      unregister?.();
      leaveStack();
      doc.removeEventListener("keydown", noteTab, true);
      doc.removeEventListener("mousedown", noteTab, true);
      doc.removeEventListener("focusin", handleFocusOut);
      doc.removeEventListener("mousedown", handlePointerDown);
      doc.removeEventListener("keydown", handleKeyDown);
      win.removeEventListener("keydown", claimKeyDown, true);
      win.removeEventListener("scroll", handleScroll, true);
      win.removeEventListener("resize", handleScroll);
      if (requested) cancelAnimationFrame(requested);
    };
    // insideRefs deliberately not in the dependencies: it is read through a ref
    // so that a fresh array per render does not rebind the listeners.
  }, [open, anchorRef, focusRef, measure, hideOnScroll, closeOnTabOut, registerInParent]);

  const standing = present && !!target;

  /* What moves or resizes without a scroll. */
  useEffect(() => {
    const panel = panelRef.current;
    const anchor = anchorRef.current;
    if (!open || !standing || !panel || !anchor) return;
    stopsRef.current = stopsBefore(anchor);
    heldRef.current = anchor;
    return followAnchor(anchor, panel, measure, () => closeRef.current(false, "clipped"));
  }, [open, standing, anchorRef, measure]);

  /* Unmounted with its anchor (a row that leaves) there is nothing left to
     close: the focus the panel or the anchor held goes to the tab stop before.
     Looked at after the commit - in the cleanup all of it still stands. */
  useLayoutEffect(
    () => () => {
      const panel = panelRef.current;
      const anchor = heldRef.current;
      if (!panel || !anchor || !(panel.contains(activeIn(panel)) || anchor.contains(activeIn(anchor)))) return;
      const doc = anchor.ownerDocument;
      const stops = stopsRef.current;
      queueMicrotask(() => {
        if (!anchor.isConnected && (!doc.activeElement || doc.activeElement === doc.body)) focusNearest(stops);
      });
    },
    [],
  );

  /* For a dialog opened from inside this panel: where its focus goes once the
     panel is gone. */
  useEffect(() => {
    if (standing && panelRef.current) noteOpener(panelRef.current, (focusRef ?? anchorRef).current);
  });

  /* A dialog takes the focus in: the first tab stop, else the panel
     itself - unless its content placed the focus already. Children's effects
     run before this one, so their own focusing has happened. */
  useEffect(() => {
    const panel = panelRef.current;
    if (!standing || !open || role !== "dialog" || !panel) return;
    const active = activeIn(panel);
    if (active && panel.contains(active)) return;
    (firstTabStop(panel) ?? panel).focus({ preventScroll: true });
  }, [standing, open, role]);

  /* The anchor says it has a panel, and which: only where it does not say so
     already (a field's own attributes win). */
  useEffect(() => {
    const anchor = anchorRef.current;
    if (!open || !role || !anchor || anchor.getAttribute("aria-hidden") === "true") return;
    const added = ["aria-expanded", "aria-controls"].filter((name) => !anchor.hasAttribute(name));
    if (added.includes("aria-expanded")) anchor.setAttribute("aria-expanded", "true");
    if (added.includes("aria-controls")) anchor.setAttribute("aria-controls", panelId);
    return () => added.forEach((name) => anchor.removeAttribute(name));
  }, [open, role, anchorRef, panelId]);

  /* A surface with a role and no name of its own is named by its anchor. */
  const namedByAnchor = !!role && !name;
  const [anchorId, setAnchorId] = useState<string | undefined>();
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!open || !namedByAnchor || !anchor) return;
    const given = !anchor.id;
    if (given) anchor.id = anchorNameId;
    setAnchorId(anchor.id);
    return () => {
      if (given) anchor.removeAttribute("id");
    };
  }, [open, namedByAnchor, anchorRef, anchorNameId]);

  if (!standing) return null;

  return createPortal(
    <div
      key={opening.count}
      ref={panelRef}
      id={panelId}
      role={role}
      /* Focusable by script, so a dialog without a control can take the focus. */
      tabIndex={role === "dialog" ? -1 : undefined}
      aria-label={name}
      aria-labelledby={namedByAnchor ? anchorId : undefined}
      className={cx(styles.panel, className)}
      onBlur={onBlur}
      onKeyDown={
        closeOnTabOut
          ? (event) => {
              const panel = panelRef.current;
              /* Prevented: the content, or a panel opened from inside this one, took the Tab. */
              if (event.key !== "Tab" || !panel || event.defaultPrevented) return;
              /* A nested panel that closed on this Tab has handed the focus to its trigger in
                 here already: the Tab goes on from there. */
              const active = activeIn(panel);
              const at = active && panel.contains(active) ? active : (event.target as Element);
              const edge = event.shiftKey ? firstTabStop(panel) : lastTabStop(panel);
              if (at !== edge && !(at === panel && (event.shiftKey || !edge))) return;
              /* Forward: the browser's own Tab then goes on from the anchor. Back: the anchor itself. */
              if (event.shiftKey) event.preventDefault();
              /* Dealt with here: the focus moving on is not a second Tab out. */
              tabbed.current = 0;
              onOpenChange(false, "tab");
              (focusRef ?? anchorRef).current?.focus();
            }
          : undefined
      }
      data-closing={closing || undefined}
      /* A panel that is leaving is gone for assistive technology at once: its
         fade is for the eye. `inert` takes it out of reach, `aria-hidden` out
         of the tree - a second dialog beside the one opening would be read. */
      inert={closing}
      aria-hidden={closing || undefined}
      style={{
        /* Fixed until the first measurement: unplaced at 0,0 of the page, a field
           focused inside it would scroll the page to its top. */
        position: position?.glued ? "absolute" : undefined,
        top: position?.top ?? 0,
        left: position?.left ?? 0,
        colorScheme,
        /* The motion origin, computed here and drawn by the stylesheet. */
        "--_origin": position ? motionOrigin(position.side, position.align) : undefined,
        /* Not shown before the first measurement. Transparent and not
           `visibility: hidden`: a hidden panel takes no focus. */
        opacity: position ? undefined : 0,
      } as CSSProperties}
    >
      {/* A surface of its own: no field and no size from the place it was
          opened from (ADR-0041). */}
      <FormFieldBoundary>
        <SurfaceSizeReset>
          <ParentPanel.Provider value={registerNested}>{children}</ParentPanel.Provider>
        </SurfaceSizeReset>
      </FormFieldBoundary>
    </div>,
    target,
  );
}
