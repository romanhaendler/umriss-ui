/* The focus a closing surface gives back.

   Internal. */

/* Which element each open surface was opened from. */
const openedFrom = new WeakMap<Element, Element>();

export function noteOpener(surface: Element, opener: Element | null | undefined): void {
  if (opener) openedFrom.set(surface, opener);
}

/** The opener, then what opened the surface it stands in, and so on: where the
    focus can go when the opener itself is gone. Read while they all stand. */
export function openerChain(opener: HTMLElement): HTMLElement[] {
  const chain = [opener];
  for (let node: Element | null = opener; node; ) {
    const from = openedFrom.get(node) as HTMLElement | undefined;
    if (from && !chain.includes(from)) {
      chain.push(from);
      node = from;
    } else node = node.parentElement;
  }
  return chain;
}

let returning = false;

/** Whether the focus moving right now is one given back. */
export const isFocusReturn = () => returning;

/** Runs a focus move as a return: a tooltip says nothing about it. Focus events
    are dispatched synchronously, so the flag covers them. */
export function givingBack(move: () => void): void {
  const before = returning;
  returning = true;
  try {
    move();
  } finally {
    returning = before;
  }
}
