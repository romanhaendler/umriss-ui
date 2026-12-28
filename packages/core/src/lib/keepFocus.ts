/* An item that leaves while it holds the focus - live data, a permission -
   would drop it to the body, and no key would reach its list again: the one now
   in its place takes it.

   Internal. */

import { activeIn } from "./activeIn";

/** Watches the items `selector` names inside `container`. Returns what stops
    the watching. `gone` tells an item that has left the data from one a
    virtualised list has merely scrolled out of the document. With no item
    left, `otherwise` takes the focus. */
export function keepFocus(
  container: HTMLElement,
  selector: string,
  gone: (item: Element) => boolean = () => true,
  otherwise?: () => HTMLElement | null,
): () => void {
  const items = () => Array.from(container.querySelectorAll<HTMLElement>(selector));
  let held: { item: Element; index: number } | null = null;
  const note = (event: Event) => {
    const item = event.target as HTMLElement;
    held = { item, index: items().indexOf(item) };
  };
  /* A focus that left on its own is nobody's to bring back. The blur of a
     removal is told apart a moment later: its target is gone then. */
  const left = (event: Event) => {
    const item = event.target as Element;
    queueMicrotask(() => {
      const active = activeIn(container);
      if (item.isConnected && !container.contains(active)) held = null;
    });
  };
  container.addEventListener("focusin", note);
  container.addEventListener("focusout", left);
  const observer = new MutationObserver(() => {
    if (!held || held.item.isConnected || !gone(held.item)) return;
    const active = activeIn(container);
    if (active && active !== container.ownerDocument.body) return;
    const now = items();
    (now[Math.min(held.index, now.length - 1)] ?? otherwise?.())?.focus();
  });
  observer.observe(container, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    container.removeEventListener("focusin", note);
    container.removeEventListener("focusout", left);
  };
}
