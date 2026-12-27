import { activeIn } from "./activeIn";

export const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]';

function visible(el: HTMLElement): boolean {
  if (el.closest("[inert]")) return false;
  if (typeof el.checkVisibility === "function") {
    return el.checkVisibility({ visibilityProperty: true });
  }
  /* Without checkVisibility (an older engine) display: none on the element or an
     ancestor and the element's own visibility decide. */
  for (let n: HTMLElement | null = el; n; n = n.parentElement) {
    if (getComputedStyle(n).display === "none") return false;
  }
  return getComputedStyle(el).visibility !== "hidden";
}

/* The first element in document order that a Tab press would reach: focusable,
   tabIndex 0 or more (so a roving -1 is skipped), rendered, visible, not inert.
   A named radio stands for its group - the chosen one, else the first enabled;
   the group's other radios are skipped. Elements matching `except` are skipped.
   Null when there is none. */
export function firstTabStop(container: HTMLElement, except?: string): HTMLElement | null {
  const radios = (name: string, form: HTMLFormElement | null) =>
    [...container.querySelectorAll<HTMLInputElement>('input[type="radio"]')].filter(
      (r) => r.name === name && r.form === form && !r.disabled && visible(r),
    );
  for (const el of container.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    if (el.tabIndex < 0 || !visible(el) || (except && el.matches(except))) continue;
    if (el instanceof HTMLInputElement && el.type === "radio" && el.name) {
      const group = radios(el.name, el.form);
      const stop = group.find((r) => r.checked) ?? group[0];
      if (stop === el) return el;
      continue;
    }
    return el;
  }
  return null;
}

/* The last element a Tab press would reach in the container: as `firstTabStop`, from the
   other end, and without its radio grouping (no surface that closes on a Tab out holds radios). */
export function lastTabStop(container: HTMLElement): HTMLElement | null {
  const stops = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.tabIndex >= 0 && visible(el));
  return stops.at(-1) ?? null;
}

/* The way back from an element that goes or cannot take the focus: the tab stops before it in
   its document, read while it still stands, and tried nearest first - a hidden one refuses. */
export function stopsBefore(element: HTMLElement): HTMLElement[] {
  return stopsOutside(element, Node.DOCUMENT_POSITION_FOLLOWING);
}

/* The tab stops after it, the last first: `focusNearest` tries the nearest first here too. */
export function stopsAfter(element: HTMLElement): HTMLElement[] {
  return stopsOutside(element, Node.DOCUMENT_POSITION_PRECEDING).reverse();
}

function stopsOutside(element: HTMLElement, side: number): HTMLElement[] {
  return [...(element.getRootNode() as Document).querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.tabIndex >= 0 && !element.contains(el) && el.compareDocumentPosition(element) & side,
  );
}

export function focusNearest(stops: readonly HTMLElement[]): void {
  for (let i = stops.length - 1; i >= 0; i--) {
    stops[i]!.focus();
    if (activeIn(stops[i]) === stops[i]) return;
  }
}
