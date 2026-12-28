import { cloneElement, createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactElement, ReactNode, Ref, RefObject } from "react";
import { useLongPress } from "../../lib/longPress";
import { followAnchor } from "../../lib/followAnchor";
import { isFocusReturn } from "../../lib/focusReturn";
import { createPortal } from "react-dom";
import { usePortalTarget } from "../../lib/provider";
import { cssZoom, fixedOrigin, portalTargetFor, schemeFor, topLayerPopover, useShownInTopLayer } from "../../lib/portalTarget";
import type { PortalTarget } from "../../lib/portalTarget";
import { computePosition, motionOrigin, visibleViewport } from "../Popover/position";
import { usePresence } from "../../lib/motion";
import { mergeRefs } from "../../lib/mergeRefs";
import { elementRef } from "../../lib/elementRef";
import styles from "./Tooltip.module.css";
import { SurfaceSizeReset } from "../../lib/controlSize";

/* The trigger of the tooltip around, where that tooltip has a tip: a tooltip of
   the same element (`IconButton`'s own) stays silent, so that one tip shows.
   One of another element - in the row, or in the dialog the trigger opens - is
   its own. */
const Tipped = /* @__PURE__ */ createContext<RefObject<HTMLElement | null> | null>(null);

/* How long the tip outlives the pointer's leaving: the way across to the tip. */
const GRACE = 150;

/** The props of `Tooltip`. */
export interface TooltipProps {
  /** Short help text; no interaction, no long content. With `null`, `""` or
      `false` there is no tip, and the trigger stays the element it is. */
  content: ReactNode;
  /** Exactly one element that triggers the tooltip (must accept refs). Its
      own ref keeps its element: the tooltip holds the same one beside it. */
  children: ReactElement<{ ref?: Ref<HTMLElement>; "aria-expanded"?: boolean; "aria-describedby"?: string; "aria-label"?: string } & Record<string, unknown>>;
  /** Delay in ms before the tooltip appears. */
  delay?: number;
}

/* What React draws nothing for is no tip: `""`, `false` from `cond && "…"`. */
const isEmpty = (content: ReactNode) => content == null || content === "" || typeof content === "boolean";

/** Appears on hover and keyboard focus and can itself be hovered; purely
    descriptive (role="tooltip"). */
export function Tooltip({ content, children, delay = 300 }: TooltipProps) {
  const around = useContext(Tipped);
  const [wanted, setWanted] = useState(false);
  /* A trigger whose own panel is open says so with `aria-expanded`: the tip
     would stand over that panel, so it gives way for as long as it is open. */
  const expanded = children.props["aria-expanded"] === true;
  const open = wanted && !expanded && !isEmpty(content);
  const [position, setPosition] = useState<CSSProperties | null>(null);
  // Portal target, set in an effect as in the popover: it reads the trigger's DOM.
  const [target, setTarget] = useState<PortalTarget | null>(null);
  const [colorScheme, setColorScheme] = useState<string | undefined>();
  const portalTarget = usePortalTarget();
  const targetRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = useId();
  /* Closed, it stays for its exit; the description goes with `open` at once. */
  const present = usePresence(open, panelRef, "--u-duration-exit-fast");

  const silenced = () => !!around?.current && around.current === targetRef.current;

  const show = () => {
    if (silenced()) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setWanted(true), delay);
  };

  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    setWanted(false);
  };

  const leave = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setWanted(false), GRACE);
  };

  /* A finger holding the trigger names it: the tip shows at once, stays while
     the finger is held and for a while after it lifts. */
  const press = useLongPress(
    () => {
      if (silenced()) return;
      if (timer.current) clearTimeout(timer.current);
      setWanted(true);
    },
    () => {
      timer.current = setTimeout(() => setWanted(false), 1500);
    },
  );

  useLayoutEffect(() => {
    if (!open) return;
    // Dialog, then the setting, then the body - the same function as the popover.
    const next = portalTargetFor(targetRef.current, portalTarget);
    setTarget(next);
    setColorScheme(schemeFor(targetRef.current, next));
  }, [open, portalTarget]);

  /* Shown before the measuring below: a popover has no size until it is shown. */
  useShownInTopLayer(panelRef);

  /* Mount first, then measure and set: the measured height decides the
     flipping. Runs before painting. */
  const measure = useCallback(() => {
    const rect = targetRef.current?.getBoundingClientRect();
    const panel = panelRef.current;
    if (!rect || !panel || !target) return;
    /* A surface in the top layer counts from the window; one in a transformed
       foreign dialog from the dialog. Both take the scale of CSS `zoom`: the
       geometry is in viewport pixels, what is written and `offsetWidth` are not. */
    const { x, y, scale } = topLayerPopover(target) ? { x: 0, y: 0, scale: cssZoom(target as Element) } : fixedOrigin(target);
    const pos = computePosition(
      rect,
      { width: panel.offsetWidth * scale, height: panel.offsetHeight * scale },
      visibleViewport(),
      { align: "center", side: "top", offset: 8 },
    );
    /* The motion origin travels with the position: above its trigger it
       grows from its bottom edge, flipped below from its top. */
    setPosition({ top: (pos.top - y) / scale, left: (pos.left - x) / scale, "--_origin": motionOrigin(pos.side, "center") } as CSSProperties);
  }, [target]);

  useLayoutEffect(() => {
    if (open) measure();
  }, [open, measure, content]);

  /* A tip stays with its trigger when live data moves it, and goes with it. */
  useEffect(() => {
    const anchor = targetRef.current;
    const panel = panelRef.current;
    if (!open || !target || !anchor || !panel) return;
    return followAnchor(anchor, panel, measure, () => setWanted(false));
  }, [open, target, measure]);

  useEffect(() => {
    if (!open) return;
    /* The first Escape is the tip's alone (WCAG 1.4.13): taken before the
       dialog or panel around it sees it. */
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      hide();
    };
    /* The trigger's own window: in an iframe the global one is the top page's. */
    const win = targetRef.current?.ownerDocument.defaultView ?? window;
    win.addEventListener("keydown", handleKeyDown, true);
    win.addEventListener("scroll", hide, true);
    return () => {
      win.removeEventListener("keydown", handleKeyDown, true);
      win.removeEventListener("scroll", hide, true);
    };
  }, [open]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const childProps = children.props;
  /* A tip that repeats the trigger's name is not also its description: a
     screen reader would say it twice. */
  const describes = open && content !== childProps["aria-label"];

  return (
    <>
      {/* The child keeps its own ref beside the tooltip's. The rule takes a ref
          handed on as one read during render; nothing here reads `.current`. */}
      <Tipped.Provider value={isEmpty(content) ? around : targetRef}>
      {/* eslint-disable-next-line react-hooks/refs */}
      {cloneElement(children, {
        // eslint-disable-next-line react-hooks/refs
        ref: mergeRefs(targetRef, elementRef<HTMLElement>(children)),
        // Added to the child's own description, not put in its place.
        "aria-describedby":
          [childProps["aria-describedby"] as string | undefined, describes ? id : undefined]
            .filter(Boolean)
            .join(" ") || undefined,
        onPointerEnter: (event: PointerEvent) => {
          (childProps.onPointerEnter as ((e: PointerEvent) => void) | undefined)?.(event);
          /* A finger has no hover: only its long press shows the tip. */
          if (event.pointerType !== "touch") show();
        },
        /* A press acts; the tip has said what it would do. A finger instead
           arms the long press, which shows it. */
        onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
          (childProps.onPointerDown as ((e: ReactPointerEvent<HTMLElement>) => void) | undefined)?.(event);
          if (!isEmpty(content) && !silenced()) press.handlers.onPointerDown(event);
          if (event.pointerType !== "touch") hide();
          else if (timer.current) clearTimeout(timer.current);
        },
        onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
          (childProps.onPointerMove as ((e: ReactPointerEvent<HTMLElement>) => void) | undefined)?.(event);
          press.handlers.onPointerMove(event);
        },
        onPointerUp: (event: ReactPointerEvent<HTMLElement>) => {
          (childProps.onPointerUp as ((e: ReactPointerEvent<HTMLElement>) => void) | undefined)?.(event);
          press.handlers.onPointerUp(event);
        },
        onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => {
          (childProps.onPointerCancel as ((e: ReactPointerEvent<HTMLElement>) => void) | undefined)?.(event);
          press.handlers.onPointerCancel(event);
        },
        onClickCapture: (event: ReactMouseEvent<HTMLElement>) => {
          (childProps.onClickCapture as ((e: ReactMouseEvent<HTMLElement>) => void) | undefined)?.(event);
          press.handlers.onClickCapture(event);
        },
        /* Android's menu for the held finger would cover the tip. */
        onContextMenu: (event: ReactMouseEvent<HTMLElement>) => {
          (childProps.onContextMenu as ((e: ReactMouseEvent<HTMLElement>) => void) | undefined)?.(event);
          if (press.touching()) event.preventDefault();
        },
        /* A finger's lift ends in a leave that the tip must outlive. */
        onPointerLeave: (event: PointerEvent) => {
          (childProps.onPointerLeave as ((e: PointerEvent) => void) | undefined)?.(event);
          if (event.pointerType !== "touch") leave();
        },
        /* Only a focus the keyboard gave: the one a click hands over follows
           the press, and the press has just hidden the tip. Nor one a closing
           overlay gives back. */
        onFocus: (event: FocusEvent) => {
          (childProps.onFocus as ((e: FocusEvent) => void) | undefined)?.(event);
          if (!isFocusReturn() && (event.currentTarget as Element).matches(":focus-visible")) show();
        },
        onBlur: (event: FocusEvent) => {
          (childProps.onBlur as ((e: FocusEvent) => void) | undefined)?.(event);
          hide();
        },
      })}
      </Tipped.Provider>
      {present &&
        !isEmpty(content) &&
        target &&
        createPortal(
          <div
            ref={panelRef}
            id={id}
            role="tooltip"
            popover={topLayerPopover(target)}
            className={styles.tooltip}
            data-closing={!open || undefined}
            onPointerEnter={(event) => {
              if (event.pointerType !== "touch" && timer.current) clearTimeout(timer.current);
            }}
            onPointerLeave={(event) => {
              if (event.pointerType !== "touch") leave();
            }}
            /* A press on the tip takes no focus from the trigger, and is not one
               for whatever surrounds the trigger. */
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.stopPropagation()}
            // Leaving, it is gone for assistive technology at once; the fade is for the eye.
            aria-hidden={!open || undefined}
            // Do not show before the first measurement, or it flashes in the top left.
            style={{ ...position, colorScheme, visibility: position ? undefined : "hidden" }}
          >
            <SurfaceSizeReset>
              <div className={styles.content}>{content}</div>
            </SurfaceSizeReset>
          </div>,
          target,
        )}
    </>
  );
}
