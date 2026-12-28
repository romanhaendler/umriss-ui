/* The tip that shows the whole of a value the table cut at its cell's edge. */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { createPortal } from "react-dom";
import { layoutScale } from "./pinned";
import { usePortalTarget } from "@umriss-ui/core";
import styles from "./Table.module.css";

/** Whether a box's text ends in an ellipsis. */
export const isCut = (box: HTMLElement) => box.scrollWidth > box.clientWidth + 1;

/* A component that says its own words (`data-cut-tip`) is cut when it, or one
   of its parts, is wider or taller than its place. */
const isPartCut = (part: HTMLElement) =>
  [part, ...part.querySelectorAll<HTMLElement>("*")].some((el) => el.clientWidth > 1 && (isCut(el) || el.scrollHeight > el.clientHeight + 1));

/* How long the tip outlives the pointer's leaving, the way across to it: as
   long as core's tooltip does. */
const GRACE = 150;

/* How long a pointer rests on a cell before its tip shows, as in core's
   tooltip, and how long a focus does: past the scroll that brings the cell
   into view, whose event comes a frame or two later. */
const REST = 300;
const FOCUSED = 100;
const LATE = 1000;

/* The whole of a cut value (ADR-0042): one tip per table, under the pointer
   and on the cell the focus reaches, the Active cell of grid mode among them,
   and only where a value is actually cut. It stays while the pointer rests on
   it (WCAG 1.4.13) and goes with Escape, a scroll and the pointer leaving; it
   stands below its cell, above it where the window ends. Drawn as core's
   tooltip is, from the same tokens. */
export function CutValueTip({ table: tableRef }: { table: RefObject<HTMLTableElement | null> }) {
  const [tip, setTip] = useState<{ text: string; cell: DOMRect; target: Element } | null>(null);
  const portalTarget = usePortalTarget();
  const tipRef = useRef<HTMLDivElement>(null);
  /* The box the tip stands for, the tip to come, the tip's own end, the last scroll and the last focus by key. */
  const run = useRef<{ box: Element | null; coming?: ReturnType<typeof setTimeout>; leaving?: ReturnType<typeof setTimeout>; scrolled: number; keyed: number }>({ box: null, scrolled: 0, keyed: 0 });
  const stay = useCallback(() => {
    clearTimeout(run.current.coming);
    clearTimeout(run.current.leaving);
    run.current.leaving = undefined;
  }, []);
  const drop = useCallback(() => {
    clearTimeout(run.current.leaving);
    run.current.leaving = undefined;
    run.current.box = null;
    setTip(null);
  }, []);
  const hide = useCallback(() => {
    stay();
    drop();
  }, [stay, drop]);
  /* Counted from the first leaving: a pointer that keeps crossing cells does
     not hold the tip. */
  const leave = useCallback(() => {
    clearTimeout(run.current.coming);
    if (run.current.box) run.current.leaving ??= setTimeout(drop, GRACE);
  }, [drop]);
  useEffect(() => {
    const table = tableRef.current;
    if (!table) return;
    const now = run.current;
    const show = (target: EventTarget | null, wait: number) => {
      const at = target instanceof Element ? target : null;
      const cell = at?.closest("td, th");
      /* A table in a row's detail has a tip of its own. */
      if (cell?.closest("table") !== table) return leave();
      /* A head's label from its own line or the cell itself only: the funnel
         beside it has a tip of its own. */
      const head = at === cell ? cell.querySelector(`thead > tr > :scope .${styles.headLine}`) : at!.closest(`.${styles.headLine}`);
      const box = head
        ? head.querySelector<HTMLElement>(`.${styles.headLabel}`)
        : cell.querySelector<HTMLElement>(`.${styles.value}`);
      if (box && box === now.box) return stay();
      leave();
      /* Its own value and not one of a table in its detail; none under an
         editor; text only: a cut badge or meter has no words that say it whole. */
      if (!box || box.closest("td, th") !== cell || box.classList.contains(styles.editingValue!)) return;
      /* A footer's value holds its sign and the screen reader's word beside
         the text: what is seen is what the tip says. */
      const foot = !!cell.closest("tfoot");
      const shown = foot ? Array.from(box.childNodes).filter((n) => !(n instanceof HTMLElement && n.offsetWidth <= 1)) : [];
      /* A component that says its own words has them in the tip. */
      const part = head ? null : box.querySelector<HTMLElement>("[data-cut-tip]");
      const drawn = foot
        ? shown.some((n) => n instanceof Element && !n.classList.contains(styles.footerKind!))
        : !head && box.childElementCount > 0;
      if (drawn && !part) return;
      /* Inside a dialog the tip portals there, or it lies behind the dialog -
         the order of core's floating surfaces. */
      const portal = table.closest("dialog") ?? portalTarget() ?? document.body;
      const come = () => {
        const rest = now.scrolled + wait - Date.now();
        if (rest > 0) return void (now.coming = setTimeout(come, rest));
        /* Asked last: a cell that left the document meanwhile is not cut. */
        if (part ? !isCut(box) && !isPartCut(part) : !isCut(box)) return;
        stay();
        now.box = box;
        const text = part
          ? [foot ? box.querySelector(`.${styles.footerKind}`)?.textContent?.trim() : "", part.dataset.cutTip].filter(Boolean).join(" ")
          : foot
            ? shown.map((n) => n.textContent?.trim()).join(" ")
            : (box.textContent ?? "");
        setTip({ text, cell: cell.getBoundingClientRect(), target: portal });
      };
      now.coming = setTimeout(come, wait);
    };
    /* Hides the tip that shows and puts off the one to come: the scroll may be
       the one the focus itself caused. On a busy page that one arrives after the
       tip, so the first scroll soon after a focus by key only puts it off, too. */
    const scroll = () => {
      const again = now.scrolled < now.keyed && Date.now() - now.keyed < LATE ? now.box : null;
      now.scrolled = Date.now();
      drop();
      if (again) show(again, FOCUSED);
    };
    /* A pointer that lies still hears of the cell the keys scrolled under it: that is not the reader's pointing. */
    const over = (event: PointerEvent) => Date.now() - now.keyed >= REST && show(event.target, REST);
    const focus = (event: FocusEvent) => {
      if ((event.target as Element).matches(":focus-visible")) now.keyed = Date.now();
      show(event.target, FOCUSED);
    };
    table.addEventListener("pointerover", over);
    table.addEventListener("pointerleave", leave);
    table.addEventListener("focusin", focus);
    table.addEventListener("focusout", hide);
    window.addEventListener("scroll", scroll, true);
    return () => {
      clearTimeout(now.coming);
      table.removeEventListener("pointerover", over);
      table.removeEventListener("pointerleave", leave);
      table.removeEventListener("focusin", focus);
      table.removeEventListener("focusout", hide);
      window.removeEventListener("scroll", scroll, true);
    };
  }, [tableRef, portalTarget, stay, drop, hide, leave]);
  /* While the tip shows, Escape is its alone: taken in the window's capture
     phase, before a panel, a foreign dialog or the grid hears it, and
     prevented, since the same key is a dialog's close request. */
  const showing = tip !== null;
  useEffect(() => {
    if (!showing) return;
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      hide();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [showing, hide]);
  /* Inside a dialog the tip is a manual popover, in the top layer above the
     toasts that stand there. Shown before it is measured, since a popover has
     no size until then; once per tip, which is a new element each time. */
  const inTopLayer = !!tip && tip.target instanceof HTMLDialogElement && "showPopover" in HTMLElement.prototype;
  useLayoutEffect(() => {
    const el = tipRef.current;
    /* A tip whose dialog left the document is nowhere to show: `showPopover`
       throws on it. */
    if (!inTopLayer || !el?.isConnected) return;
    let open = false;
    try {
      open = el.matches(":popover-open");
    } catch {
      /* A browser that has `showPopover` has the selector; a stand-in may not. */
    }
    /* StrictMode runs the effect twice, and `showPopover` throws on an open popover. */
    if (!open) el.showPopover();
  });
  /* Placed once it is measured: below its cell, above it where the window
     ends, and inside the window's sides. */
  useLayoutEffect(() => {
    const el = tipRef.current;
    if (!tip || !el) return;
    const gap = 4;
    /* The cell is read in viewport pixels, the tip is written in its own: CSS
       `zoom` scales what is written, so it is divided back out. */
    const zoom = (el as { currentCSSZoom?: number }).currentCSSZoom ?? layoutScale(el.parentElement);
    const height = el.offsetHeight * zoom;
    const below = tip.cell.bottom + gap + height <= window.innerHeight;
    el.style.top = `${(below ? tip.cell.bottom + gap : tip.cell.top - gap - height) / zoom}px`;
    el.style.left = `${Math.max(8, Math.min(tip.cell.left, window.innerWidth - 8 - el.offsetWidth * zoom)) / zoom}px`;
    el.style.visibility = "";
  }, [tip]);
  if (!tip) return null;
  return createPortal(
    <div
      ref={tipRef}
      role="tooltip"
      popover={inTopLayer ? "manual" : undefined}
      className={styles.cutTip}
      style={{ visibility: "hidden", top: 0, left: 0 }}
      /* As core's tooltip: a finger has no hover, a press takes no focus from
         the cell and is not one for whatever surrounds the table. Over and not
         enter: React tells the entering before the table hears the leaving. */
      onPointerOver={(event) => event.pointerType !== "touch" && stay()}
      onPointerLeave={(event) => event.pointerType !== "touch" && leave()}
      onMouseDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      onPointerDown={(event) => event.stopPropagation()}
      /* It lies over the next row: a click clears the way to it. */
      onClick={(event) => {
        event.stopPropagation();
        hide();
      }}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
      /* The rows under it scroll on: it is no part of their scroll area. */
      onWheel={hide}
    >
      {tip.text}
    </div>,
    tip.target,
  );
}
