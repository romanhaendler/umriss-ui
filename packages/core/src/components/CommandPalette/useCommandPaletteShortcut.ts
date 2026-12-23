/* The two keyboard shortcuts that open a palette - together with the rules
   every caller would otherwise rediscover through a bug report.

   Cmd+K or Ctrl+K opens everywhere except inside a modal dialog. "/" is a
   character: it opens only where no text is being entered (no input,
   textarea, select, editable content or textbox/searchbox/combobox around the
   target), and an application can switch it off (WCAG 2.1.4). */

import { useEffect, useRef } from "react";

/** Options of `useCommandPaletteShortcut`. */
export interface CommandPaletteShortcutOptions {
  /**
   * Whether "/" opens the palette (WCAG 2.1.4: offer the user a way to turn a single-key shortcut off). Cmd+K / Ctrl+K is unaffected.
   * @default true
   */
  slash?: boolean;
  /**
   * The window the keys are bound to - an iframe's `contentWindow`, when the
   * palette lives in the frame's document.
   *
   * @default window
   */
  target?: Window | null;
}

const TEXT_ENTRY = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="searchbox"], [role="combobox"]';

/** Is the focus where a "/" is a character and not a command? */
function inTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.closest(TEXT_ENTRY) !== null;
}

/** Is the target inside a modal dialog, where a page-level shortcut is not the user's? */
function inModal(target: EventTarget | null): boolean {
  for (let el = target instanceof Element ? target : null; el; el = el.parentElement) {
    if (el.getAttribute("aria-modal") === "true") return true;
    if (el.tagName === "DIALOG" && isModalDialog(el)) return true;
  }
  return false;
}

/* jsdom, where a host application's tests run, throws on `:modal`; it has no
   modal dialog either. */
function isModalDialog(dialog: Element): boolean {
  try {
    return dialog.matches(":modal");
  } catch {
    return false;
  }
}

/**
 * Binds Cmd+K/Ctrl+K and "/" to the opening of a palette. To remap a key, call the same `onOpen` from your own listener.
 *
 * `onOpen` and `options` may be new on every render: the hook remembers the
 * current version rather than unsubscribing and resubscribing the listener each time.
 */
export function useCommandPaletteShortcut(onOpen: () => void, options: CommandPaletteShortcutOptions = {}): void {
  const win = options.target ?? null;
  const latest = useRef({ onOpen, options });
  useEffect(() => {
    latest.current = { onOpen, options };
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      /* The real target: inside a shadow root `event.target` is the host. */
      const target = event.composedPath()[0] ?? event.target;
      if (inModal(target)) return;
      /* The physical key only where the layout types no ASCII there (Russian, Greek, Hebrew):
         on Bépo or Colemak it types another letter with a shortcut of its own. */
      const isK = event.key.toLowerCase() === "k" || (event.code === "KeyK" && event.key.charCodeAt(0) > 127);
      if (isK && (event.metaKey || event.ctrlKey) && !event.altKey) {
        event.preventDefault();
        latest.current.onOpen();
        return;
      }
      if (
        event.key === "/" &&
        latest.current.options.slash !== false &&
        !event.metaKey &&
        !event.ctrlKey &&
        !inTextEntry(target)
      ) {
        event.preventDefault();
        latest.current.onOpen();
      }
    };
    const bound = win ?? window;
    bound.addEventListener("keydown", onKeyDown);
    return () => bound.removeEventListener("keydown", onKeyDown);
  }, [win]);
}
