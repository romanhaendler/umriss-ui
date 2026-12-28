/* The drag of a widget by its head: take, carry, update, finish, the page's
   scrolling at the window's edge, the card following the pointer and the
   others' short move to their new places (ADR-0064). */

import { useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent, RefObject } from "react";
import type { SizeSpan } from "./model";
import { nearestPlace } from "./pack";

/** A widget as the drag sees it: in the order drawn. */
export interface Dragged {
  id: string;
  span: SizeSpan;
  title: string;
}

interface Gesture {
  id: string;
  title: string;
  /** The pointer that took the head; every other one is ignored until the gesture ends. */
  pointer: number;
  /** The widgets the drag was started over. */
  widgetIds: string;
  from: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  started: boolean;
  target: number;
}

/** What the drag needs: the grid, the widgets' elements by id, the widgets in
    drawn order, and what to do at a drop and at a cancel. */
export interface DragOptions {
  grid: RefObject<HTMLDivElement | null>;
  cards: ReadonlyMap<string, HTMLElement>;
  shown: ReadonlyArray<Dragged>;
  /** The widget `id` was dropped at the place of the widget `onto`. */
  drop: (id: string, onto: string) => void;
  /** A drag that had started was cancelled. */
  cancelled: (title: string) => void;
  /** Whether the heads can be dragged: the editing mode. */
  active: boolean;
}

/* The nearest box around the dashboard that scrolls up and down; without one the window does. */
const scrollerOf = (el: Element | null | undefined): HTMLElement | null => {
  for (let at = el?.parentElement; at && at !== document.body && at !== document.documentElement; at = at.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(at).overflowY) && at.scrollHeight > at.clientHeight) return at;
  }
  return null;
};

/* The pixels of one scroll step for a pointer at `y` near an edge of what runs from `top` to `bottom`; 0 away from both. */
const scrollStep = (y: number, top: number, bottom: number) => {
  const by = Math.ceil((64 - Math.min(y - top, bottom - y)) / 4);
  return by <= 0 ? 0 : y - top < bottom - y ? -by : by;
};

const idsOf = (shown: ReadonlyArray<Dragged>) => shown.map((one) => one.id).join("\n");

/** A drag shows the candidate order; the elements stay in the document in the
    stored order (a move in the DOM would end the pointer's capture), so the
    list form draws the order through each widget's grid row. */
export function useDrag({ grid, cards, shown, drop, cancelled, active }: DragOptions) {
  const [drag, setDrag] = useState<{ id: string; target: number } | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const running = useRef<{ timer?: number; escape?: (event: globalThis.KeyboardEvent) => void }>({});
  const positions = useRef(new Map<string, [number, number]>());
  const placeholder = useRef<HTMLDivElement>(null);
  const latest = useRef<{ update: () => void; finish: (keep: boolean) => void }>({ update: () => {}, finish: () => {} });

  /* Screen pixels per CSS pixel: a wall display scales its dashboard by a transform or `zoom` on an
     ancestor, and the pointer and the boxes are measured on the screen. */
  const scaleOf = (el: HTMLElement) => el.getBoundingClientRect().width / el.offsetWidth || 1;

  /* The dragged card stays in its landing place and is moved from there by a
     transform to where it is held; the placeholder marks that place. */
  const follow = () => {
    const g = gesture.current;
    const card = g && cards.get(g.id);
    if (!g || !placeholder.current || !card) return;
    const box = placeholder.current.getBoundingClientRect();
    const scale = scaleOf(placeholder.current);
    card.style.transform = `translate(${(g.x - g.dx - box.left) / scale}px, ${(g.y - g.dy - box.top) / scale}px)`;
  };

  useLayoutEffect(() => {
    const next = new Map<string, [number, number]>();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const [id, el] of cards) {
      const before = positions.current.get(id);
      next.set(id, [el.offsetLeft, el.offsetTop]);
      if (drag && !calm && before && id !== drag.id && (before[0] !== el.offsetLeft || before[1] !== el.offsetTop)) {
        el.animate([{ transform: `translate(${before[0] - el.offsetLeft}px, ${before[1] - el.offsetTop}px)` }, { transform: "none" }], { duration: 150, easing: "ease-out" });
      }
    }
    positions.current = next;
    if (drag) follow();
  });

  /* Where the held corner is now, as the place it is nearest to. */
  const update = () => {
    const g = gesture.current;
    const host = grid.current;
    const card = g && cards.get(g.id);
    if (!g || !host || !card) return;
    const style = getComputedStyle(host);
    const gap = parseFloat(style.columnGap);
    const tracks = style.gridTemplateColumns.split(" ").length;
    const rect = host.getBoundingClientRect();
    const span = shown[g.from]!.span;
    const scale = scaleOf(host);
    const geometry = { cell: (rect.width / scale - (tracks - 1) * gap) / tracks, gap, unit: (card.offsetHeight - (span.rows - 1) * gap) / span.rows };
    const target = nearestPlace(shown.map((one) => one.span), tracks, g.from, (g.x - g.dx - rect.left) / scale, (g.y - g.dy - rect.top) / scale, geometry);
    if (target === g.target) return follow();
    g.target = target;
    setDrag({ id: g.id, target });
  };

  /* What a drag leaves running outside React. */
  const stop = () => {
    window.clearInterval(running.current.timer);
    if (running.current.escape) document.removeEventListener("keydown", running.current.escape);
  };
  useLayoutEffect(() => stop, []);

  const finish = (keep: boolean) => {
    const g = gesture.current;
    gesture.current = null;
    stop();
    if (g) cards.get(g.id)?.style.removeProperty("transform");
    setDrag(null);
    if (!g?.started) return;
    if (!keep) return cancelled(g.title);
    drop(g.id, shown[g.target]!.id);
  };

  useLayoutEffect(() => {
    latest.current = { update, finish };
  });

  /* A drag is cancelled when editing ends (silently) or the widgets change (announced). */
  useLayoutEffect(() => {
    const g = gesture.current;
    if (!g) return;
    if (!active) g.started = false;
    if (!active || g.widgetIds !== idsOf(shown)) finish(false);
  });

  const take = (id: string, from: number) => (event: PointerEvent<HTMLDivElement>) => {
    const target = event.target as Element;
    if (gesture.current || event.button > 0 || target.closest("button") || !event.currentTarget.contains(target)) return;
    const card = cards.get(id)!.getBoundingClientRect();
    gesture.current = { id, from, pointer: event.pointerId, title: shown[from]!.title, widgetIds: idsOf(shown), x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY, dx: event.clientX - card.left, dy: event.clientY - card.top, started: false, target: from };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const carry = (event: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (g?.pointer !== event.pointerId) return;
    g.x = event.clientX;
    g.y = event.clientY;
    if (!g.started) {
      if (Math.hypot(g.x - g.x0, g.y - g.y0) <= 4) return;
      g.started = true;
      setDrag({ id: g.id, target: g.from });
      /* The key ends the drag and nothing around the dashboard, as a dialog would take the draft. */
      running.current.escape = (e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        latest.current.finish(false);
      };
      document.addEventListener("keydown", running.current.escape);
      /* Near the top or bottom edge of the box that scrolls, or of the window, it scrolls, faster the closer.
         The window takes over where the box is at its end. */
      const box = scrollerOf(grid.current);
      running.current.timer = window.setInterval(() => {
        const y = gesture.current?.y ?? window.innerHeight / 2;
        if (box) {
          const rect = box.getBoundingClientRect();
          /* The box's visible part; past its edge the speed is the edge's. */
          const step = scrollStep(y, Math.max(rect.top, 0), Math.min(rect.bottom, window.innerHeight));
          const before = box.scrollTop;
          if (step) box.scrollBy(0, Math.max(-16, Math.min(16, step)));
          if (box.scrollTop !== before) return latest.current.update();
        }
        const step = scrollStep(y, 0, window.innerHeight);
        if (!step) return;
        window.scrollBy(0, step);
        latest.current.update();
      }, 16);
    }
    latest.current.update();
  };

  const end = (keep: boolean) => (event: PointerEvent) => {
    if (gesture.current?.pointer === event.pointerId) latest.current.finish(keep);
  };

  return {
    drag,
    /** To go on the placeholder. */
    placeholder,
    /** The pointer handlers of a widget's head. */
    handlers: (id: string, from: number) => ({
      onPointerDown: take(id, from),
      onPointerMove: carry,
      onPointerUp: end(true),
      onPointerCancel: end(false),
      /* A capture lost without either would hold the gesture for good. */
      onLostPointerCapture: end(false),
    }),
  };
}
