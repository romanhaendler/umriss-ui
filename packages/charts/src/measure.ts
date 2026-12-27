/* Text measurement for the layout measuring pass.
   A single hidden, reused span inside the chart root - no canvas measureText, so
   that measurement and the later HTML rendering use exactly the same font
   resolution. Results are cached; a change of theme or font clears the cache. */

export interface TextSize {
  readonly width: number;
  readonly height: number;
}

/* A page may show the chart larger or smaller than it lays it out: CSS `zoom`
   or a `transform` on an ancestor - a dialog scaling in among them. Every
   coordinate of the chart is a layout pixel; what the browser answers in shown
   pixels is divided back. */

/** How much larger than laid out `el` is shown; 1 where it cannot be told.
    `offsetWidth` is whole pixels, so a difference under one is none. */
export function shownScale(el: HTMLElement): number {
  const laid = el.offsetWidth;
  const shown = el.getBoundingClientRect().width;
  return laid > 0 && shown > 0 && Math.abs(shown - laid) > 1 ? shown / laid : 1;
}

/** The CSS `zoom` on `el` and its ancestors together. */
export function zoomOf(el: unknown): number {
  return (el as { currentCSSZoom?: number } | null)?.currentCSSZoom || 1;
}

/** A pointer event's place in layout pixels: `offsetX` and `offsetY` already
    leave a transform out, and still hold the zoom. */
export function pointerAt(event: MouseEvent): { x: number; y: number } {
  const zoom = zoomOf(event.target);
  return { x: event.offsetX / zoom, y: event.offsetY / zoom };
}

const CACHE_CAP = 5_000;

const EMPTY: TextSize = { width: 0, height: 0 };

export class TextMeasurer {
  private span: HTMLSpanElement | null = null;
  private readonly root: HTMLElement;
  private readonly cache = new Map<string, TextSize>();

  constructor(root: HTMLElement) {
    this.root = root;
  }

  private ensure(): HTMLSpanElement | null {
    if (this.span !== null) return this.span;
    if (typeof document === "undefined") return null;
    const span = document.createElement("span");
    span.className = "uc-measure";
    span.setAttribute("aria-hidden", "true");
    this.root.appendChild(span);
    this.span = span;
    return span;
  }

  /** Width and height of a text in the presentation of the given class. */
  measure(text: string, className: string): TextSize {
    const key = `${className}|${text}`;
    const cached = this.cache.get(key);
    if (cached !== undefined) return cached;
    const span = this.ensure();
    if (span === null) return EMPTY;
    span.className = `uc-measure ${className}`;
    span.textContent = text;
    const rect = span.getBoundingClientRect();
    const scale = shownScale(this.root);
    const size: TextSize = { width: rect.width / scale, height: rect.height / scale };
    // A live time axis adds a label every tick step; the cache must not grow with it.
    if (this.cache.size >= CACHE_CAP) this.cache.clear();
    this.cache.set(key, size);
    return size;
  }

  clear(): void {
    this.cache.clear();
  }

  remove(): void {
    this.span?.remove();
    this.span = null;
    this.cache.clear();
  }
}
