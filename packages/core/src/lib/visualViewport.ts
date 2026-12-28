/* Fixed surfaces against the visual viewport.

   A fixed box is placed against the layout viewport. On a pinch-zoomed page
   the visible part is smaller and has moved, so a toast at the bottom edge or
   a dialog sized to the window stands partly outside what the user sees. While
   the page is zoomed, the visible part is written onto the element as custom
   properties for its stylesheet; unzoomed, they are removed and the
   stylesheet's fallbacks (the window) apply.

   `--_vv-x` and `--_vv-y` are where the visible part starts, `--_vv-w` and
   `--_vv-h` its size, `--_vv-r` and `--_vv-b` what the layout viewport has
   beyond it on the right and at the bottom. All in the element's own px.

   Under CSS `zoom` the window's units are scaled like every other length, so
   `100vw` is wider than the window: `--_zoom` says by how much, and the
   stylesheet divides by it. */

import { useEffect, type RefObject } from "react";
import { cssZoom } from "./portalTarget";

const PROPERTIES = ["--_vv-x", "--_vv-y", "--_vv-w", "--_vv-h", "--_vv-r", "--_vv-b", "--_zoom"] as const;

/**
 * Keeps `--_vv-*` on the element of `ref` for as long as `active` and the
 * page is pinch-zoomed, and `--_zoom` under CSS `zoom`. `dependency` re-binds
 * when the element is replaced or shown.
 */
export function useVisualViewportBox(ref: RefObject<HTMLElement | null>, active: boolean, dependency?: unknown): void {
  useEffect(() => {
    const element = ref.current;
    const viewport = element?.ownerDocument.defaultView?.visualViewport;
    if (!active || !element || !viewport) return;
    const root = element.ownerDocument.documentElement;
    const remove = (names: readonly string[]) => names.forEach((name) => element.style.removeProperty(name));
    const write = () => {
      /* Only `zoom`: a transform is often a scale-in still under way. */
      const zoom = cssZoom(element);
      if (Math.abs(zoom - 1) >= 0.001) element.style.setProperty("--_zoom", `${zoom}`);
      else remove(["--_zoom"]);
      /* Zoomed, the properties are overwritten, never taken away first: a layout
         without them would clamp the scroll of a long dialog. */
      if (Math.abs(viewport.scale - 1) < 0.01) return remove(PROPERTIES.slice(0, -1));
      const values = [
        viewport.offsetLeft,
        viewport.offsetTop,
        viewport.width,
        viewport.height,
        root.clientWidth - viewport.offsetLeft - viewport.width,
        root.clientHeight - viewport.offsetTop - viewport.height,
      ];
      values.forEach((value, index) => element.style.setProperty(PROPERTIES[index]!, `${value / zoom}px`));
    };
    write();
    viewport.addEventListener("resize", write);
    viewport.addEventListener("scroll", write);
    return () => {
      viewport.removeEventListener("resize", write);
      viewport.removeEventListener("scroll", write);
      remove(PROPERTIES);
    };
  }, [ref, active, dependency]);
}
