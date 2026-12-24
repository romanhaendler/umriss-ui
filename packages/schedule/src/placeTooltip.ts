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

/** Cuts a tooltip higher than the window: its first lines stay, and the cut
    falls at the head of the first line that no longer fits, not through one. */
export function fitHeight(element: HTMLElement, viewHeight: number): void {
  const height = viewHeight - 2 * EDGE;
  element.style.maxHeight = element.style.paddingBottom = "";
  if (element.offsetHeight <= height) return;
  const { top } = element.getBoundingClientRect();
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = element.ownerDocument.createRange();
  let cut = top + height;
  while (walker.nextNode()) {
    range.selectNodeContents(walker.currentNode);
    for (const line of range.getClientRects()) if (line.bottom > top + height) cut = Math.min(cut, line.top);
  }
  element.style.maxHeight = `${cut - top}px`;
  element.style.paddingBottom = "0";
}
