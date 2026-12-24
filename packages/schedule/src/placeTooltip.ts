/* Where the tooltip stands, in the window's coordinates: below the bar, else
   above it, else beside it, wholly in the window and never under the pointer. */

/** Air to the pointer, to the bar and to the window's edge. */
const POINTER = 12;
const BAR = 4;
const EDGE = 4;

export function placeTooltip(
  pointer: { x: number; y: number },
  bar: { left: number; right: number; top: number; bottom: number },
  size: { width: number; height: number },
  view: { left: number; top: number; width: number; height: number },
): { left: number; top: number } {
  const minX = view.left + EDGE;
  const minY = view.top + EDGE;
  const maxX = view.left + view.width - EDGE - size.width;
  const maxY = view.top + view.height - EDGE - size.height;
  /* The first that fits, else the first pulled in; a window too small keeps the start. */
  const pick = (min: number, max: number, ...at: [number, ...number[]]) => Math.max(min, Math.min(at.find((v) => v >= min && v <= max) ?? at[0], max));
  const after = pointer.x + POINTER;
  const before = pointer.x - POINTER - size.width;
  const below = Math.max(bar.bottom + BAR, pointer.y + POINTER);
  const above = Math.min(bar.top - BAR, pointer.y - POINTER) - size.height;
  if (below >= minY && below <= maxY) return { left: pick(minX, maxX, after, before), top: below };
  if (above >= minY && above <= maxY) return { left: pick(minX, maxX, after, before), top: above };
  return { left: pick(minX, maxX, bar.right + BAR, bar.left - BAR - size.width, after, before), top: pick(minY, maxY, bar.top) };
}

/** The window's pixels to one of the element's own: other than 1 under a CSS
    `zoom` or a scaling `transform`. `offsetWidth` is whole pixels, so less than
    one of difference is none. */
export function scaleOf(element: HTMLElement, width = element.getBoundingClientRect().width): number {
  const own = element.offsetWidth;
  return own === 0 || Math.abs(width - own) < 1 ? 1 : width / own;
}

/** Whether the bar lies wholly outside the window or an ancestor that clips it. */
export function outOfSight(bar: { left: number; right: number; top: number; bottom: number }, plot: HTMLElement, view: { left: number; top: number; width: number; height: number }): boolean {
  const beyond = (box: { left: number; right: number; top: number; bottom: number }) =>
    bar.bottom < box.top || bar.top > box.bottom || bar.right < box.left || bar.left > box.right;
  if (beyond({ left: view.left, top: view.top, right: view.left + view.width, bottom: view.top + view.height })) return true;
  /* Whether an absolute element was passed: the static ones around it do not clip it. */
  let free = false;
  for (let el: HTMLElement | null = plot; el !== null && el !== el.ownerDocument.body; el = el.parentElement) {
    const { overflow, position } = getComputedStyle(el);
    if (free && position === "static") continue;
    free = position === "absolute";
    if (overflow !== "visible" && beyond(el.getBoundingClientRect())) return true;
    /* What clips the place a fixed element is written in does not clip it. */
    if (position === "fixed") return false;
  }
  return false;
}

/** Cuts a tooltip higher than the window: its first lines stay, and the cut
    falls at the head of the first line that no longer fits, not through one.
    `scale` is the element's (`scaleOf`). */
export function fitHeight(element: HTMLElement, viewHeight: number, scale: number): void {
  const height = viewHeight - 2 * EDGE;
  element.style.maxHeight = element.style.paddingBottom = "";
  if (element.offsetHeight * scale <= height) return;
  const { top } = element.getBoundingClientRect();
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = element.ownerDocument.createRange();
  let cut = top + height;
  while (walker.nextNode()) {
    range.selectNodeContents(walker.currentNode);
    for (const line of range.getClientRects()) if (line.bottom > top + height) cut = Math.min(cut, line.top);
  }
  element.style.maxHeight = `${(cut - top) / scale}px`;
  element.style.paddingBottom = "0";
}
