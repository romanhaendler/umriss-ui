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

/** A pointer event's place on the plot in layout pixels: `offsetX` and `offsetY`
    already leave a transform out, and still hold the zoom. */
export function pointerAt(event: MouseEvent): { x: number; y: number } {
  // An axis title takes the pointer for its `title` tip, and its offsets are its own, turned on a y axis:
  // over it the place is counted from the plot.
  const title = (event.target as Element | null)?.closest?.(".uc-axis-title");
  const plot = title?.closest<HTMLElement>(".uc-plot");
  if (plot) {
    const rect = plot.getBoundingClientRect();
    const scale = shownScale(plot);
    return { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale };
  }
  const zoom = zoomOf(event.target);
  return { x: event.offsetX / zoom, y: event.offsetY / zoom };
}

const CACHE_CAP = 5_000;

const EMPTY: TextSize = { width: 0, height: 0 };

export class TextMeasurer {
  private span: HTMLSpanElement | null = null;
  private readonly root: HTMLElement;
  private readonly cache = new Map<string, TextSize>();
  private watcher: ResizeObserver | null = null;
  private probe: HTMLSpanElement | null = null;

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

  /** Calls `changed` when the labels' type grows or shrinks under a chart of an
      unchanged size - a reader who changes the font size: nothing else says so. */
  watch(changed: () => void): void {
    if (typeof ResizeObserver !== "function") return;
    const probe = document.createElement("span");
    probe.className = "uc-measure uc-tick-label";
    probe.setAttribute("aria-hidden", "true");
    probe.textContent = "0";
    this.root.appendChild(probe);
    let height: number | undefined;
    this.watcher = new ResizeObserver(([entry]) => {
      const next = entry?.contentRect.height;
      // Out of the layout (a hidden tab) it has no size, and nothing changed.
      if (next === undefined || next === 0) return;
      if (height !== undefined && next !== height) changed();
      height = next;
    });
    this.watcher.observe(probe);
    this.probe = probe;
  }

  clear(): void {
    this.cache.clear();
  }

  remove(): void {
    this.watcher?.disconnect();
    this.probe?.remove();
    this.span?.remove();
    this.span = null;
    this.cache.clear();
  }
}
