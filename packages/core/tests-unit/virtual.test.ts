// @vitest-environment jsdom
/* The visible window of the virtualised table.

   Pure arithmetic, therefore checkable without a DOM. The expected values come
   from the rule - "which rows does the band between scrollTop and scrollTop +
   height cut" - and not from the implementation's way of computing them.

   The input and output field names stay German: they are the model's, not this
   test's. */

import { describe, expect, it } from "vitest";
import { scrollForRow, visibleWindow } from "../src/lib/virtual";
import { useVirtual } from "../src/lib/useVirtual";

const BASE = { count: 1000, rowHeight: 40, viewportHeight: 400, overscan: 0 };

describe("visibleWindow – which rows are rendered", () => {
  it("shows from the beginning as many rows as fit into the height", () => {
    const w = visibleWindow({ ...BASE, scrollTop: 0 });
    expect(w.from).toBe(0);
    // 400 / 40 = 10 whole rows, plus the eleventh, cut off.
    expect(w.to).toBe(11);
  });

  it("leaves nothing standing above as long as nothing is scrolled", () => {
    expect(visibleWindow({ ...BASE, scrollTop: 0 }).before).toBe(0);
  });

  it("keeps the total height constant across filler height and window", () => {
    const w = visibleWindow({ ...BASE, scrollTop: 2000 });
    const rendered = (w.to - w.from) * BASE.rowHeight;
    expect(w.before + rendered + w.after).toBe(BASE.count * BASE.rowHeight);
  });

  it("travels along with the scrolling", () => {
    const w = visibleWindow({ ...BASE, scrollTop: 2000 });
    expect(w.from).toBe(50);
    expect(w.before).toBe(2000);
  });

  it("counts a row cut off at the edge towards the window", () => {
    // 2010 lies in the middle of row 50; it has to be rendered.
    const w = visibleWindow({ ...BASE, scrollTop: 2010 });
    expect(w.from).toBe(50);
  });

  it("appends the overscan above and below", () => {
    const w = visibleWindow({ ...BASE, scrollTop: 2000, overscan: 3 });
    expect(w.from).toBe(47);
    expect(w.to).toBe(64);
  });

  it("does not run negative at the beginning", () => {
    const w = visibleWindow({ ...BASE, scrollTop: 0, overscan: 5 });
    expect(w.from).toBe(0);
    expect(w.before).toBe(0);
  });

  it("does not run past the last row at the end", () => {
    const w = visibleWindow({ ...BASE, scrollTop: 1000 * 40, overscan: 5 });
    expect(w.to).toBe(1000);
    expect(w.after).toBe(0);
  });

  it("treats a negative scroll position like the beginning", () => {
    // Overscrolling ("rubber banding") reports < 0 on some systems.
    expect(visibleWindow({ ...BASE, scrollTop: -80 }).from).toBe(0);
  });

  it("yields an empty window for an empty set", () => {
    const w = visibleWindow({ ...BASE, count: 0, scrollTop: 0 });
    expect(w).toEqual({ from: 0, to: 0, before: 0, after: 0 });
  });

  it("yields an empty window without a measured row height, instead of dividing", () => {
    const w = visibleWindow({ ...BASE, rowHeight: 0, scrollTop: 0 });
    expect(w).toEqual({ from: 0, to: 0, before: 0, after: 0 });
  });

  it("renders everything where the set is smaller than the window", () => {
    const w = visibleWindow({ ...BASE, count: 5, scrollTop: 0 });
    expect(w.from).toBe(0);
    expect(w.to).toBe(5);
    expect(w.after).toBe(0);
  });
});

describe("scrollForRow – bringing a row into view", () => {
  const PLACEMENT = { rowHeight: 40, viewportHeight: 400, headerHeight: 0 };

  it("reports null where the row can be seen already", () => {
    expect(scrollForRow(5, { ...PLACEMENT, scrollTop: 0 })).toBeNull();
  });

  it("scrolls down until the row stands at the lower edge", () => {
    // Row 20 ends at 840; it becomes visible from scrollTop 440 on.
    expect(scrollForRow(20, { ...PLACEMENT, scrollTop: 0 })).toBe(440);
  });

  it("scrolls up until the row stands at the upper edge", () => {
    expect(scrollForRow(5, { ...PLACEMENT, scrollTop: 800 })).toBe(200);
  });

  it("leaves room under a sticky header", () => {
    /* Without this arithmetic the row lands behind the header: it is scrolled,
       but covered - the defect one notices only once the focus ring becomes
       invisible. */
    expect(scrollForRow(5, { ...PLACEMENT, scrollTop: 800, headerHeight: 36 })).toBe(200);
  });

  it("does not run negative", () => {
    expect(scrollForRow(0, { ...PLACEMENT, scrollTop: 20, headerHeight: 36 })).toBe(0);
  });

  it("brings the last row to the lower end", () => {
    expect(scrollForRow(999, { ...PLACEMENT, scrollTop: 0 })).toBe(40000 - 400);
  });
});

/* The hook measures a real row and adopts its height. A row half a pixel off
   the expected height is still off: over twenty thousand rows it is a
   scrollbar ten thousand pixels short. */
describe("useVirtual – the measured row height", () => {
  it("adopts a row that is half a pixel taller than expected", async () => {
    const { renderHook, act } = await import("@testing-library/react");
    const frame = document.createElement("div");
    const row = document.createElement("tr");
    row.setAttribute("data-row", "0");
    frame.appendChild(row);
    row.getBoundingClientRect = () => ({ height: 37.5 }) as DOMRect;
    const { result, rerender } = renderHook(({ count }) => {
      const rows = useVirtual(count, { rowHeight: 37 });
      rows.scrollRef.current = frame as HTMLDivElement;
      return rows;
    }, { initialProps: { count: 0 } });
    await act(async () => rerender({ count: 20_000 }));
    expect(result.current.fillerBefore + result.current.fillerAfter + (result.current.to - result.current.from) * 37.5).toBe(20_000 * 37.5);
  });
});

/* The window is the state: a scroll event that leaves the window where it is
   renders nothing. Rows are 40 px, the viewport 400 px, overscan 4. */
describe("useVirtual – scrolling renders only when the window moves", () => {
  it("renders the caller only for the scroll events that cross the window", async () => {
    const { renderHook, act } = await import("@testing-library/react");
    const frame = document.createElement("div");
    Object.defineProperty(frame, "clientHeight", { value: 400 });
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      const rows = useVirtual(1000, { rowHeight: 40, overscan: 4 });
      rows.scrollRef.current = frame as HTMLDivElement;
      return rows;
    });
    const scrollTo = (top: number) =>
      act(() => {
        frame.scrollTop = top;
        result.current.onScroll();
      });

    const before = renders;
    scrollTo(10);
    scrollTo(39);
    expect(renders).toBe(before);
    expect(result.current.from).toBe(0);

    scrollTo(4000); // row 100 is the first visible one
    expect(renders).toBe(before + 1);
    expect(result.current.from).toBe(96);
    expect(result.current.to).toBe(100 + 11 + 4);
    expect(result.current.fillerBefore).toBe(96 * 40);
    expect(result.current.fillerAfter).toBe((1000 - 115) * 40);

    scrollTo(4030);
    expect(renders).toBe(before + 1);
  });
});

/* A list that shrinks under a scroll position now past its end. */
describe("visibleWindow – a scroll position past the end of the count", () => {
  it("returns the last rows and a leading filler no taller than the list", () => {
    const w = visibleWindow({ ...BASE, count: 100, scrollTop: 3_580_000 });
    expect(w.to).toBe(100);
    expect(w.to - w.from).toBeGreaterThan(0);
    expect(w.after).toBe(0);
    expect(w.before).toBeLessThanOrEqual(100 * BASE.rowHeight);
    expect(w.before + (w.to - w.from) * BASE.rowHeight + w.after).toBe(100 * BASE.rowHeight);
  });

  it("shows all rows of a list shorter than the viewport", () => {
    const w = visibleWindow({ ...BASE, count: 3, scrollTop: 50_000 });
    expect(w).toEqual({ from: 0, to: 3, before: 0, after: 0 });
  });
});

describe("useVirtual – the count shrinks while scrolled deep", () => {
  it("shows the last rows although the scroll position is still past the end", async () => {
    const { renderHook, act } = await import("@testing-library/react");
    const frame = document.createElement("div");
    Object.defineProperty(frame, "clientHeight", { value: 400 });
    const { result, rerender } = renderHook(({ count }) => {
      const rows = useVirtual(count, { rowHeight: 40, overscan: 0 });
      rows.scrollRef.current = frame as HTMLDivElement;
      return rows;
    }, { initialProps: { count: 100_000 } });
    await act(async () => {
      frame.scrollTop = 3_900_000;
      result.current.onScroll();
    });
    await act(async () => rerender({ count: 1_000 }));
    expect(result.current.to).toBe(1_000);
    expect(result.current.to).toBeGreaterThan(result.current.from);
    expect(result.current.fillerBefore).toBeLessThanOrEqual(1_000 * 40);
  });
});
