import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { activeIn } from "../../lib/activeIn";
import type { CSSProperties, FocusEvent, KeyboardEvent, PointerEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { cx } from "../../lib/cx";
import { isDev } from "../../lib/dev";
import { durationFrom, prefersReducedMotion } from "../../lib/motion";
import { useVisualViewportBox } from "../../lib/visualViewport";
import { fixedOrigin, isDialog, toastTargetFor, topLayerPopover, useShownInTopLayer, useTopmostModalDialog } from "../../lib/portalTarget";
import { roleFromTone } from "../../lib/roleFromTone";
import { motionOrigin } from "../Popover/position";
import { Spinner } from "../Spinner";
import styles from "./Toast.module.css";
import { useFormats, useWording } from "../../lib/language";
import { CrossGlyph, ToneGlyph } from "../../lib/glyphs";
import { usePortalTarget, useToastConfig } from "../../lib/provider";
import type { ToastPosition } from "../../lib/provider";
import { useCardMeasure } from "./useCardMeasure";
import { keyboardFocus, useDeckOpen } from "./useDeckOpen";
import type { Place } from "./useDeckPlaces";
import { useDeckPlaces } from "./useDeckPlaces";
import { useGlideAcross } from "./useGlideAcross";
import { useFooterLift } from "./useFooterLift";
import { useHold } from "./useHold";
import { useRegionFocus } from "./useRegionFocus";
import { leavesByItself, useCountdowns, useTimerStore } from "./useToastTimers";

/* A press that focused a button of a card would leave the focus on the body
   when the card goes: it stays where the user was. */
const keepFocusWhereItIs = (event: { preventDefault: () => void }) => event.preventDefault();

/** How the message turns out; `loading` is a toast still at work. */
export type ToastTone = "neutral" | "success" | "warning" | "danger" | "loading";

/** Why a toast went: its time ran out, it was closed (or gave way to a newer
    one), or its action was taken. */
export type ToastCloseReason = "timeout" | "dismiss" | "action";

/** The one action a toast may carry, e.g. "Undo". */
export interface ToastAction {
  /** A verb for what it does - "Undo", "Show". */
  label: string;
  /** Runs, and the toast goes with the reason `action`. */
  onClick: () => void;
}

/** What a toast says and how - what `toast()` and `update()` from `useToast`
    take. */
export interface ToastOptions {
  /** What has happened – short, about one line (some 45 characters), in the
      perfect tense and not a request: "Invoice not sent". Why, and
      what to do next, belong in the description. A longer title wraps; it is
      never cut. */
  title: string;
  /** One more sentence where the title alone is too little. Nothing the
      reader MUST read: the toast goes away by itself. */
  description?: string;
  /** How the message turns out. The tone is never the only information – the
      glyph beside it and the text say the same thing once more. `loading`
      shows a spinner, has no close button and does not leave by itself: turn
      it into its outcome with `update`. */
  tone?: ToastTone;
  /** Display duration in ms; 0 = stays until closed by hand.
      @default the provider's `duration`, else `5000` */
  duration?: number;
  /** One action - "Undo". Never the only way to do what it offers: the toast
      leaves by itself, and not everybody reaches it in time. More than one
      action is a dialog. */
  action?: ToastAction;
  /** Called once when the toast goes, with the reason. */
  onClose?: (reason: ToastCloseReason) => void;
}

export interface ToastItem extends ToastOptions {
  id: number;
  /** Set while it leaves, with the place it stood at: the others close up
      over it. */
  leaving?: Place;
}

/** What `useToast` returns: the functions that show, change and close toasts. */
export interface ToastContextValue {
  /** Shows a toast and returns its id. */
  toast: (options: ToastOptions) => number;
  /** Changes a standing toast. A new tone or a new `duration` starts its time
      afresh - so a `loading` toast turned into `success` begins to count then.
      An id that no longer stands is ignored: a timed toast that gave way
      to newer ones has said so through `onClose`. A `loading` toast turned into
      its outcome counts toward the limit from the next arrival on; `update`
      itself pushes nothing out. */
  update: (id: number, options: Partial<ToastOptions>) => void;
  /** Closes a toast, with the reason `dismiss`. */
  dismiss: (id: number) => void;
}

const ToastContext = /* @__PURE__ */ createContext<ToastContextValue | null>(null);

/** Access to `toast()`, `update()` and `dismiss()`; requires a ToastProvider. */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast requires a <ToastProvider> around the application.");
  }
  return context;
}

function ToastGlyph({ tone }: { tone: ToastTone }) {
  if (tone === "loading") {
    /* A spinner is not a glyph (CONTEXT.md). Its own status role stays out of
       hearing: the title says what is at work. */
    return <Spinner size={16} aria-hidden="true" />;
  }
  return <ToneGlyph tone={tone} />;
}

/** How many providers stand in the document now (development message only). */
let mountedProviders = 0;

/** The props of `ToastProvider`. */
export interface ToastProviderProps {
  children: ReactNode;
  /** While true, the toasts are held back: none is seen or heard, no time runs
      out, and a new one waits. When false again they come back with the time
      they had left. For a surface the toasts must not cover for a while, where
      there is no room beside it: nothing is lost, as it would be by dismissing.
      @default false */
  held?: boolean;
}

/** Holds the toasts and draws them; `useToast` works only below it. Put it
    once at the root of the application: a second one draws a second deck at
    the same place, and the two lie on each other. Duration, position and limit
    come from `UmrissProvider`'s `toast` where one stands around it. */
export function ToastProvider({ children, held = false }: ToastProviderProps) {
  /* The defaults come from the root provider where there is one. The
     individual message beats it where it says a duration. */
  const config = useToastConfig();

  /* A second provider in the document gives two decks at one place. Said once
     per provider, in development only. */
  const warned = useRef(false);
  useEffect(() => {
    if (isDev() && mountedProviders > 0 && !warned.current) {
      warned.current = true;
      console.warn(
        "@umriss-ui/core: a second ToastProvider is mounted while another one stands. " +
          "Use one ToastProvider per application, at its root: two decks stand at the same place.",
      );
    }
    mountedProviders += 1;
    return () => {
      mountedProviders -= 1;
    };
  }, []);
  const defaultDuration = config.duration ?? 5000;
  const limit = Math.max(1, config.limit ?? 3);
  const position: ToastPosition = config.position ?? "bottom-end";
  const [edge, along] = position.split("-") as ["top" | "bottom", "start" | "center" | "end"];

  const [items, setItems] = useState<ToastItem[]>([]);
  /* The truth lives in the ref, so that the callbacks read the toasts as they
     stand now and call `onClose` outside a state updater (which StrictMode
     runs twice). The state is only its picture. */
  const itemsRef = useRef<ToastItem[]>([]);
  const commit = useCallback((next: ToastItem[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const nextId = useRef(1);
  /* When each standing toast arrived (`performance.now()`): a region that
     moves hands its cards their age, so that an entrance goes on. */
  const arrivedRef = useRef(new Map<number, number>());
  const { timersRef, leavesRef, clearTimer } = useTimerStore();
  const regionRef = useRef<HTMLDivElement>(null);

  const { open, setHovered, setFocused, setPinned } = useDeckOpen(regionRef, items);
  const { heights, measureRef, forget } = useCardMeasure();
  const { lastPlaceRef, places, count, byRank, frontHeight, regionHeight } = useDeckPlaces(items, open, heights, edge);
  /* A toast can be seen: one stands, and the toasts are not held back. */
  const seen = items.some((item) => !item.leaving) && !held;
  const { byKeys, setByKeys, returnFocusRef, leaveRegion } = useRegionFocus(regionRef, seen);

  const remove = useCallback(
    (id: number) => {
      lastPlaceRef.current.delete(id);
      arrivedRef.current.delete(id);
      forget(id);
      const rest = itemsRef.current.filter((item) => item.id !== id);
      commit(rest);
      /* An empty deck has nothing to be open about - and a pointer over a
         region that shrank away sends no leave until it moves. */
      if (!rest.some((item) => !item.leaving)) {
        setHovered(false);
        setPinned(false);
      }
    },
    [commit, forget, lastPlaceRef, setHovered, setPinned],
  );

  /* Read by the callbacks: while held, nothing is seen to leave. */
  const heldRef = useRef(held);

  /** Starts the leaving: first the choreography, then the teardown. */
  const beginLeave = useCallback(
    (id: number, reason: ToastCloseReason) => {
      const item = itemsRef.current.find((entry) => entry.id === id);
      if (!item || item.leaving) return;
      clearTimer(id);
      item.onClose?.(reason);
      /* A keyboard focus on the leaving card would fall to the body with it.
         It stays in the deck while another toast stands, and goes back where
         it came from otherwise. */
      const region = regionRef.current;
      const active = activeIn(region);
      if (region && active instanceof HTMLElement && region.querySelector(`[data-toast="${id}"]`)?.contains(active) && keyboardFocus(active, region)) {
        if (itemsRef.current.some((entry) => entry.id !== id && !entry.leaving)) region.focus();
        else leaveRegion();
      }
      /* Leaving runs through transitions, not animations, so it does not
         compete with the entrance animation. Its length is the token the
         stylesheet reads; without one there is nothing to wait for. */
      const duration = region === null ? 0 : durationFrom(getComputedStyle(region), "--u-duration-exit-collapse");
      if (prefersReducedMotion() || duration <= 0 || heldRef.current) {
        remove(id);
        return;
      }
      const place = lastPlaceRef.current.get(id) ?? { offset: 0, behind: false, scale: 1, hidden: false, zIndex: 0 };
      commit(itemsRef.current.map((entry) => (entry.id === id ? { ...entry, leaving: { ...place, zIndex: 0 } } : entry)));
      const teardown = setTimeout(() => {
        leavesRef.current.delete(teardown);
        remove(id);
      }, duration);
      leavesRef.current.add(teardown);
    },
    [clearTimer, commit, remove, leaveRegion, lastPlaceRef, leavesRef, regionRef],
  );

  const startTimer = useCountdowns({ timersRef, clearTimer, itemsRef, still: open || held, defaultDuration, beginLeave });

  const toast = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current++;
      arrivedRef.current.set(id, performance.now());
      commit([...itemsRef.current, { ...options, id }]);
      /* Only a toast that leaves by itself counts: one that stays (no time,
         or still at work) is never pushed out. */
      const standing = itemsRef.current.filter((item) => !item.leaving && leavesByItself(item, defaultDuration));
      /* Over the limit the oldest of them gives way - as if closed. A queue
         would bring old news late. */
      standing.slice(0, Math.max(0, standing.length - limit)).forEach((item) => beginLeave(item.id, "dismiss"));
      startTimer(id);
      return id;
    },
    [beginLeave, commit, defaultDuration, limit, startTimer],
  );

  const update = useCallback(
    (id: number, options: Partial<ToastOptions>) => {
      const item = itemsRef.current.find((entry) => entry.id === id);
      if (!item || item.leaving) return;
      commit(itemsRef.current.map((entry) => (entry.id === id ? { ...entry, ...options, id } : entry)));
      const newTone = options.tone !== undefined && options.tone !== (item.tone ?? "neutral");
      if (newTone || options.duration !== undefined) startTimer(id);
    },
    [commit, startTimer],
  );

  const dismiss = useCallback((id: number) => beginLeave(id, "dismiss"), [beginLeave]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") return;
    /* The key is the deck's: left alone, the browser's cancel would go on to
       the dialog the region stands in and close it. */
    event.preventDefault();
    setPinned(false);
    leaveRegion();
  };
  /* The deck opens for the keyboard's focus, not for the focus a click
     leaves on a button: a closed toast would otherwise hold it open. */
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    setFocused(keyboardFocus(event.target, event.currentTarget));
    /* A focus that came in by Tab has a place to go back to as well: a card
       that closes under it must not leave the focus on the body. */
    const from = event.relatedTarget;
    if (returnFocusRef.current === null && from instanceof HTMLElement && !event.currentTarget.contains(from)) returnFocusRef.current = from;
  };
  /* What the focus held open, and the focus to give back: given up when the
     focus leaves the region by other means than Escape, and when the region
     moves. */
  const letGoOfFocus = useCallback(() => {
    setFocused(false);
    setPinned(false);
    returnFocusRef.current = null;
  }, [setFocused, setPinned, returnFocusRef]);
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    setByKeys(false);
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    letGoOfFocus();
  };
  /* A finger's touch ends in a pointerleave at once; it opens by the count. */
  const onPointerEnter = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "touch") setHovered(true);
  };
  const onPointerLeave = () => setHovered(false);

  const value = useMemo(() => ({ toast, update, dismiss }), [toast, update, dismiss]);
  const wording = useWording();
  const formats = useFormats();
  const portalTarget = usePortalTarget();
  /* Dialog, then the setting, then the body (`toastTargetFor`). It reads the
     DOM, so it runs in the effect; until then nothing is portalled. With
     every change of the toasts too, not only of the dialog: a configured
     target may enter the document later, and the next toast has to find it. */
  const dialog = useTopmostModalDialog(portalTarget, items);
  const [target, setTarget] = useState<Element | null>(null);
  const { entered, settled } = useHold(held, items, target);
  /* The age in ms of each card that stood when the region last changed its
     place. The cards are built anew there, and an entrance that is running
     goes on from where it was (a negative `animation-delay`); one that is over
     stays over. */
  const [ages, setAges] = useState<ReadonlyMap<number, number>>(new Map());
  /* The deck glides only from a place it was seen at: not until it has been
     drawn since the hold began or ended. */
  const seenAtItsPlace = seen && settled;
  const { from, handOn } = useGlideAcross(regionRef, isDialog(target) && seenAtItsPlace);
  useLayoutEffect(() => {
    const next = toastTargetFor(dialog, portalTarget);
    if (next === target) return;
    if (target) {
      /* The old region is gone and sent neither leave nor blur: what they
         held open would stay open, and every countdown with it. */
      setHovered(false);
      letGoOfFocus();
      const now = performance.now();
      setAges(new Map(itemsRef.current.map((item) => [item.id, Math.round(now - (arrivedRef.current.get(item.id) ?? now))])));
      handOn(target, seenAtItsPlace);
    }
    setTarget(next);
  }, [dialog, portalTarget, items, target, setHovered, letGoOfFocus, handOn, seenAtItsPlace]);

  /* Held back at once: no exit, no `onClose`, and a card already leaving
     finishes unseen. A focus in the deck goes back where it came from, as
     with Escape, and what held the deck open lets go, so that it comes back
     closed. */
  useLayoutEffect(() => {
    heldRef.current = held;
    if (!held) return;
    itemsRef.current.filter((item) => item.leaving).forEach((item) => remove(item.id));
    if (regionRef.current?.contains(activeIn(regionRef.current))) leaveRegion();
    setHovered(false);
    letGoOfFocus();
  }, [held, remove, leaveRegion, setHovered, letGoOfFocus]);
  /* Every card plays its entrance from the start when the hold ends. */
  if (held && ages.size > 0) setAges(new Map());

  useShownInTopLayer(regionRef);
  useVisualViewportBox(regionRef, !!target, target);
  const lift = useFooterLift(target, edge, items);

  /* An open deck taller than the window scrolls: the room there is from its
     edge, `null` while it fits. Only then do the cards lie in the flow - a
     card moved by a transform alone gives a scroller nothing to reach. */
  const [room, setRoom] = useState<number | null>(null);
  useLayoutEffect(() => {
    const region = regionRef.current;
    const win = region?.ownerDocument.defaultView;
    if (!region || !win || !open) {
      setRoom(null);
      return;
    }
    const measure = () => {
      const free = win.innerHeight / fixedOrigin(region.parentElement!).scale - parseFloat(win.getComputedStyle(region)[edge]) - 8;
      setRoom(regionHeight > free ? free : null);
    };
    measure();
    win.addEventListener("resize", measure);
    return () => win.removeEventListener("resize", measure);
  }, [open, regionHeight, edge, target, lift, regionRef]);

  const pinOpen = () => {
    setPinned(true);
    regionRef.current?.focus();
  };

  const message = (item: ToastItem) => {
    const tone = item.tone ?? "neutral";
    const showCount = byRank[0]?.id === item.id && count > 1;
    const place = item.leaving ?? places.get(item.id);
    const cardStyle = {
      "--_y": `${edge === "bottom" ? -(place?.offset ?? 0) : (place?.offset ?? 0)}px`,
      "--_scale": place?.scale ?? 1,
      "--_front": place?.behind ? `${frontHeight}px` : undefined,
      "--_delay": ages.has(item.id) ? `-${ages.get(item.id)}ms` : undefined,
      zIndex: place?.zIndex ?? 0,
      // Read by the scrolling deck only: the newest at its edge.
      order: -item.id,
    } as CSSProperties;
    return (
      <div
        key={item.id}
        /* Held back: neither drawn nor hit, out of the tab order and the
           accessibility tree. The node stays, so that its return is no
           insertion into its live region, and showing it again restarts its
           entrance. */
        hidden={held}
        className={cx(
          styles.card,
          place?.behind && styles.behind,
          place?.hidden && styles.hidden,
          item.leaving && styles.leaving,
        )}
        style={cardStyle}
      >
        <div className={cx(styles.toast, styles[tone])}>
          <div ref={measureRef} data-toast={item.id} className={styles.content}>
            <div className={styles.text}>
              <p className={styles.title}>
                <span className={styles.glyph}>
                  <ToastGlyph tone={tone} />
                </span>
                {item.title}
              </p>
              {item.description && <p className={styles.description}>{item.description}</p>}
              {item.action && (
                <button
                  type="button"
                  className={styles.action}
                  onMouseDown={keepFocusWhereItIs}
                  onClick={() => {
                    item.action?.onClick();
                    beginLeave(item.id, "action");
                  }}
                >
                  {item.action.label}
                </button>
              )}
            </div>
            {(showCount || tone !== "loading") && (
              <div className={styles.tools}>
                {showCount && open && (
                  /* Open, the count is gone and its room stays: giving the
                     width back would wrap the front card's text anew. */
                  <span className={styles.count} data-away="" aria-hidden="true">
                    1 / {formats.count(count)}
                  </span>
                )}
                {showCount && !open && (
                  /* Out of the tab order: a focus on it would open the deck and
                     take the count away under the focus - which is also why a press
                     does not focus it. The keyboard opens the deck by entering it,
                     or by Alt+T. */
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={keepFocusWhereItIs}
                    className={styles.count}
                    aria-label={wording.toastDeckCount(count, formats.count(count))}
                    onClick={pinOpen}
                  >
                    1 / {formats.count(count)}
                  </button>
                )}
                {tone !== "loading" && (
                  <button
                    type="button"
                    className={styles.close}
                    onMouseDown={keepFocusWhereItIs}
                    aria-label={`${wording.closeToast}: ${item.title}`}
                    onClick={() => beginLeave(item.id, "dismiss")}
                  >
                    <CrossGlyph size={10} />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const regionStyle = {
    "--_origin": motionOrigin(edge === "bottom" ? "top" : "bottom", along),
    ...from,
    height: room ?? regionHeight,
    "--_lift": lift ? `${lift}px` : undefined,
    /* Held back, its box is no wall over what lies beneath. */
    pointerEvents: held ? "none" : undefined,
  } as CSSProperties;

  return (
    <ToastContext value={value}>
      {children}
      {target && createPortal(
        /* Two live regions that stand before the first message arrives: a
           region that enters the document with its text is often not read out.
           The message goes into the region of its tone, by the same table as
           `Alert`. Both are `display: contents`; the cards lie absolutely in
           the outer region, ordered by arrival whatever their tone. */
        <div
          ref={regionRef}
          className={styles.region}
          popover={topLayerPopover(target)}
          data-edge={edge}
          data-along={along}
          data-open={open ? "" : undefined}
          data-seen={seenAtItsPlace ? "" : undefined}
          data-keys={byKeys ? "" : undefined}
          data-scroll={room !== null ? "" : undefined}
          style={regionStyle}
          {...(seen ? { role: "region", "aria-label": wording.toastRegion, tabIndex: -1 } : {})}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
          onBlur={onBlur}
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
        >
          <div role="status" aria-live="polite" className={styles.live}>
            {items.filter((item) => entered(item) && roleFromTone[item.tone ?? "neutral"].role === "status").map(message)}
          </div>
          <div role="alert" className={styles.live}>
            {items.filter((item) => entered(item) && roleFromTone[item.tone ?? "neutral"].role === "alert").map(message)}
          </div>
          {/* Said by the region's name already: for the eye only. */}
          <p className={styles.hint} aria-hidden="true">
            {wording.toastShortcutHint}
          </p>
        </div>,
        target,
      )}
    </ToastContext>
  );
}
