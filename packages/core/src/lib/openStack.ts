/* The open surfaces in the order they opened: popovers and modal dialogs. Only
   the topmost one answers Escape and a press outside.

   The list hangs on the global object, so that a second copy of the library on
   the same page (two bundles, a microfrontend) shares it and one Escape closes
   one layer, not one per copy.

   Internal. */

export interface OpenSurface {
  /** The popover's panel or the `<dialog>`. */
  element: () => Node | null;
  /** A dialog shown with `showModal()`. */
  modal?: boolean;
}

const STACK_KEY = Symbol.for("umriss.openPopovers");
const stack: OpenSurface[] = ((globalThis as { [STACK_KEY]?: OpenSurface[] })[STACK_KEY] ??= []);

/** Puts a surface on top; returns what takes it off again. */
export function openSurface(surface: OpenSurface): () => void {
  stack.push(surface);
  return () => void stack.splice(stack.indexOf(surface), 1);
}

const topDialog = () => [...stack].reverse().find((surface) => surface.modal);

/** Whether a modal dialog lies over the popover: the top one, unless the panel
    stands in it. The order of opening does not say so for a panel inside a
    dialog, the DOM does. A panel in a `<dialog>` that is not the library's, and
    does not hold the top one, was shown by its own code: nothing is assumed. */
export function isCovered(surface: OpenSurface): boolean {
  const dialog = topDialog()?.element();
  const panel = surface.element();
  if (!dialog || dialog.contains(panel)) return false;
  const around = (panel as Element | null)?.closest?.("dialog");
  return !around || around.contains(dialog) || stack.some((other) => other.element?.() === around);
}

/** Whether the surface is the one in front: without a dialog the popover opened
    last, with one the popover opened last inside it, else the dialog. */
export function isTopSurface(surface: OpenSurface): boolean {
  const dialog = topDialog();
  if (!dialog) return stack.at(-1) === surface;
  const inside = dialog.element();
  const top = [...stack].reverse().find((other) => !other.modal && !!inside?.contains(other.element?.() ?? null));
  return (top ?? dialog) === surface;
}
