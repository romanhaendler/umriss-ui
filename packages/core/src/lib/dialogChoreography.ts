/* The entrance and exit of a native <dialog> - in one place.

   The routine is small and it is delicate: `showModal()` on opening, on
   closing first the reverse choreography and then `close()`, and under reduced
   motion no choreography at all. Whoever writes it a second time above all
   writes the duration down twice, and then the two windows trail for
   different lengths.

   Internal. The library offers Modal and CommandPalette, not the mechanics
   they share - the same decision as for `computePosition`. */

import { activeIn } from "./activeIn";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, RefObject, SyntheticEvent } from "react";
import { FOCUSABLE, firstTabStop, focusNearest, stopsBefore } from "./firstTabStop";
import { givingBack, noteOpener, openerChain } from "./focusReturn";
import { isTopSurface, openSurface } from "./openStack";
import type { OpenSurface } from "./openStack";
import { lockScroll, unlockScroll } from "./scrollLock";
import { durationFrom, prefersReducedMotion } from "./motion";

/* The last pointer press, for an opener that took no focus: WebKit does not
   focus a button a mouse pressed, so `activeElement` is the body then - or the
   dialog the button stands in. Watched from the moment this module loads: the
   press that opens the first dialog comes before any dialog exists. This is why
   the listeners stand at module load, not when the first dialog opens: WebKit's
   focus return needs the press from the very first one. A key
   press ends it: the focus is then the opener's own. */
let lastPressTarget: Element | null = null;
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", (e) => (lastPressTarget = (e.composedPath()[0] ?? e.target) as Element | null), true);
  document.addEventListener("keydown", () => (lastPressTarget = null), true);
}
function openerToRestore(dialog: HTMLDialogElement): HTMLElement | null {
  const active = activeIn(dialog);
  const press = lastPressTarget?.closest(FOCUSABLE) as HTMLElement | null | undefined;
  const none = !active || active === document.body || active === document.documentElement;
  if (press?.isConnected && (none || (active !== press && active.contains(press)))) return press;
  return none ? null : (active as HTMLElement);
}

export interface DialogChoreography {
  /** Belongs on the <dialog> element. */
  dialogRef: RefObject<HTMLDialogElement | null>;
  /** Is this dialog the surface in front? Only then does a press on its
      backdrop close it. */
  isTop: () => boolean;
  /**
   * Are the dialog's children to be in the tree? True from the moment
   * `showModal()` has made the dialog visible until the exit has ended, so
   * React's own `autoFocus` focuses a visible field. A closed dialog keeps no
   * state of its children.
   */
  mounted: boolean;
  /** Is the exit running? Belongs on a data attribute the styles read. */
  closing: boolean;
  /**
   * Belongs on the <dialog> element's `onClose` - instead of the caller's
   * `onClose`. It lets the close event through when the browser closed the
   * dialog, and swallows it when the choreography did: the gesture that
   * triggered the closing has then already reported it. A dialog the browser
   * closed is shown again where `open` stays true.
   */
  onDialogClose: (event?: SyntheticEvent<HTMLDialogElement>) => void;
  /**
   * Belongs on the <dialog> element's `onCancel`. Escape runs through the same
   * choreography instead of closing hard. Where the browser does not permit
   * the cancel - a second Escape without user activation - it closes itself;
   * `onDialogClose` reports that, and nothing is reported here.
   */
  onDialogCancel: (event: SyntheticEvent<HTMLDialogElement>) => void;
  /**
   * Belongs on the <dialog> element's `onKeyDown`. A synthetic Escape - one a
   * test tool dispatches, which the browser never turns into a cancel - runs
   * the same choreography as the native cancel.
   */
  onDialogKeyDown: (event: KeyboardEvent<HTMLDialogElement>) => void;
}

/**
 * Keeps a <dialog> in step with an `open` prop.
 *
 * `exit` is the time the window stays standing after being dismissed, so
 * that the reverse choreography can run - as a number of milliseconds or as
 * the name of a token read off the dialog while closing. The token is the
 * usual case: the duration then stands only once, and the stylesheet that
 * draws the motion and this hook that waits for its end cannot drift apart.
 * `0` means no exit, the window is gone in the same frame.
 *
 * Reduced motion always takes the same path as `0`.
 *
 * `onClose` is the caller's listener. It is called through `onDialogClose`
 * exactly when the browser closed - every gesture reports itself beforehand,
 * and a second time through the close event would be a duplicate report
 */
export function useDialogChoreography(
  open: boolean,
  exit: number | `--${string}`,
  onClose: () => void,
): DialogChoreography {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  const [mounted, setMounted] = useState(false);
  /* Set immediately before our own `close()`, cleared when its event arrives.
     Not reset on opening: in the browser the close event comes in a later
     task, and a quick reopen in between would otherwise turn it into a
     report. `close()` is only called on an open dialog, so the event is
     certain to come. */
  const closedByUs = useRef(false);

  /* Where the focus goes back to. Remembered on opening: the platform's own
     return fails for a dialog that unmounts, and for an opener that took no
     focus. Then what opened the opener's own surface, and the tab stops before
     the outermost: for an opener that is gone by the time the dialog closes. */
  const openers = useRef<{ chain: HTMLElement[]; stops: HTMLElement[] }>({ chain: [], stops: [] });
  /* This dialog's place among the open surfaces, and what takes it off. */
  const surface = useRef<OpenSurface>({ element: () => dialogRef.current, modal: true });
  const leaveStack = useRef<(() => void) | null>(null);
  /* The document locked, told at opening: a dialog that unmounts has left it. */
  const locked = useRef<Document | null>(null);
  /* Counts the closings by the browser: `open` may still be true afterwards,
     and the effect below then shows the dialog again. */
  const [closedByBrowser, setClosedByBrowser] = useState(0);

  const release = () => {
    leaveStack.current?.();
    leaveStack.current = null;
    if (locked.current) {
      unlockScroll(locked.current);
      locked.current = null;
    }
  };
  /* The focus goes back when the close left it on the body, in the dialog, or
     on what holds an opener. */
  const returnFocus = (dialog: HTMLDialogElement) => {
    const { chain, stops } = openers.current;
    const active = activeIn(dialog);
    /* The platform may hand it to what stands around an opener that took
       none: the dialog or panel the pressed button is in. */
    const around = !!active && active !== dialog && chain.some((from) => from !== active && active.contains(from));
    if (!chain.length || !(!active || active === document.body || dialog.contains(active) || around)) return;
    givingBack(() => {
      for (const target of chain) {
        if (!target.isConnected) continue;
        target.focus();
        /* An opener the confirmed action disabled refuses the focus. */
        if (target.matches(":disabled")) return focusNearest(stopsBefore(target));
        if (activeIn(target) === target) return;
      }
      focusNearest(stops);
    });
  };
  /* Closes an open dialog and gives the page back: scroll and focus. */
  const closeNow = (dialog: HTMLDialogElement) => {
    if (dialog.open) {
      closedByUs.current = true;
      /* The platform gives the focus back as well. */
      givingBack(() => dialog.close());
    }
    release();
    returnFocus(dialog);
  };

  /* A close or cancel from a dialog nested inside this one - a React child
     whose events bubble through the React tree - is not this dialog's. */
  const own = (event?: SyntheticEvent<HTMLDialogElement>) => !event || event.target === event.currentTarget;

  const onDialogClose = (event?: SyntheticEvent<HTMLDialogElement>) => {
    if (!own(event)) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      release();
      returnFocus(dialog);
    }
    if (closedByUs.current) {
      closedByUs.current = false;
      return;
    }
    onClose();
    setClosedByBrowser((count) => count + 1);
  };

  const onDialogCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (!own(event) || !event.cancelable) return;
    event.preventDefault();
    onClose();
  };

  const isTop = () => isTopSurface(surface.current);

  const onDialogKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== "Escape" || event.nativeEvent.isTrusted || event.defaultPrevented || !isTop()) return;
    if ((event.target as Element).closest("dialog") !== event.currentTarget) return;
    event.preventDefault();
    onClose();
  };

  const openNow = (dialog: HTMLDialogElement) => {
    if (!dialog.open) {
      const opener = openerToRestore(dialog);
      const chain = opener ? openerChain(opener) : [];
      openers.current = { chain, stops: chain.length ? stopsBefore(chain.at(-1)!) : [] };
      noteOpener(dialog, opener);
      dialog.showModal();
    }
    leaveStack.current ??= openSurface(surface.current);
    if (!locked.current) {
      locked.current = dialog.ownerDocument;
      lockScroll(locked.current);
    }
  };

  /* The state the platform cannot keep: a dialog whose React tree is hidden
     (`<Activity mode="hidden">`, a Suspense that suspends again) or removed
     stays open and blocks the page, and nothing in the tree closes it. This
     layout effect closes it when the tree goes and opens it again when the
     tree returns; `open` is read through a ref, as the effect runs once per
     showing and not per change. */
  const openRef = useRef(open);
  useLayoutEffect(() => {
    openRef.current = open;
  });
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (openRef.current) openNow(dialog);
    return () => closeNow(dialog);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      /* Deliberate: the effect mirrors the open/closed state of the <dialog>;
         the exit choreography has to be reset before showModal() runs. */
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setClosing(false);
      openNow(dialog);
      /* The children mount only now: a field with `autoFocus` focuses itself
         on mounting, which needs the dialog visible. */
      setMounted(true);
      return;
    }

    if (!dialog.open) {
      setMounted(false);
      return;
    }
    const exitMs = typeof exit === "number" ? exit : durationFrom(getComputedStyle(dialog), exit);
    if (exitMs <= 0 || prefersReducedMotion()) {
      closeNow(dialog);
      setMounted(false);
      return;
    }

    // Exit: first the reverse choreography, then actually close.
    setClosing(true);
    const timer = window.setTimeout(() => {
      setClosing(false);
      closeNow(dialog);
      setMounted(false);
    }, exitMs);
    return () => window.clearTimeout(timer);
    /* `openNow` and `closeNow` read refs only. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, exit, closedByBrowser]);

  /* Opened again while it leaves: a layout in the commit that takes
     `data-closing` away turns the exit from the frame on screen. Without it the
     exit runs one frame further before it turns. */
  useLayoutEffect(() => {
    if (!closing) void dialogRef.current?.offsetWidth;
  }, [closing]);

  /* Unless a field took the focus by `autoFocus`, the first field gets it - not
     the header's close cross, which the platform's focusing steps would pick -
     and a dialog without one is focused itself. */
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!mounted || !dialog) return;
    const active = activeIn(dialog);
    if (active !== dialog && dialog.contains(active)) return;
    (firstTabStop(dialog, "[data-dialog-close]") ?? dialog).focus();
  }, [mounted]);

  return { dialogRef, isTop, mounted, closing, onDialogClose, onDialogCancel, onDialogKeyDown };
}
