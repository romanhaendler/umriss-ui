/* What moves or resizes a surface's anchor without a scroll: the surface's
   content arriving, the page changing around the anchor, the anchor leaving.
   At most one look a frame - reading the geometry forces a layout, and live
   data mutates many times a second.

   Internal. */

/** Calls `moved` when anchor or panel has another box than at the last look,
    and `gone` once, at once, when the anchor has left the document. Returns
    what ends the watching. */
export function followAnchor(anchor: Element, panel: HTMLElement, moved: () => void, gone: () => void): () => void {
  const geometry = () => {
    const rect = anchor.getBoundingClientRect();
    return `${rect.top} ${rect.left} ${rect.width} ${rect.height} ${panel.offsetWidth} ${panel.offsetHeight}`;
  };
  let seen = geometry();
  let requested = 0;
  const stop = () => {
    mutations.disconnect();
    sizes?.disconnect();
    if (requested) cancelAnimationFrame(requested);
  };
  const look = () => {
    if (!anchor.isConnected) {
      stop();
      gone();
      return;
    }
    requested ||= requestAnimationFrame(() => {
      requested = 0;
      if (!anchor.isConnected || geometry() === seen) return;
      moved();
      seen = geometry();
    });
  };
  const mutations = new MutationObserver(look);
  mutations.observe(anchor.getRootNode(), { subtree: true, childList: true, attributes: true, characterData: true });
  const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(look);
  for (const element of [panel, anchor, anchor.ownerDocument.body]) sizes?.observe(element);
  return stop;
}
