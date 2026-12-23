// @vitest-environment jsdom
/* A drag ends with what it stands on: the dashboard, the mode, the widgets it
   was started over - and it scrolls the box the dashboard stands in. */
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useDashboard } from "../src";
import type { DashboardView } from "../src";

const DEFAULT: DashboardView = {
  widgets: [
    { id: "a", type: "figure", size: "small", options: undefined },
    { id: "b", type: "figure", size: "small", options: undefined },
  ],
};

const hand = {} as { done: () => void; setView: (view: DashboardView) => void };

function Harness() {
  const { Dashboard, WidgetType, done, setView } = useDashboard({ defaultView: DEFAULT });
  useEffect(() => {
    Object.assign(hand, { done, setView });
  });
  return (
    <Dashboard aria-label="Start">
      <WidgetType name="figure" label="Figure" sentence="One number." sizes={{ small: { columns: 3, rows: 2 } }} start="small">
        {() => <span>one</span>}
      </WidgetType>
    </Dashboard>
  );
}

const head = () => screen.getAllByRole("group", { name: /Figure, place/ })[1]!;
const pointer = (type: "pointerDown" | "pointerMove", x: number, y: number) => fireEvent[type](head(), { button: 0, pointerId: 1, clientX: x, clientY: y });
/* Takes the second widget and holds it at `y`. */
const holdAt = (y: number) => {
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  pointer("pointerDown", 100, 300);
  pointer("pointerMove", 100, y);
};
const wait = () => act(() => void vi.advanceTimersByTime(100));

let scrollBy: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  scrollBy = vi.fn();
  window.scrollBy = scrollBy as unknown as typeof window.scrollBy;
  window.matchMedia = vi.fn(() => ({ matches: true })) as unknown as typeof window.matchMedia;
  HTMLElement.prototype.setPointerCapture = () => {};
});
afterEach(() => {
  vi.useRealTimers();
});

describe("a drag whose ground goes", () => {
  it("stops the scrolling when the dashboard unmounts", () => {
    const { unmount } = render(<Harness />);
    holdAt(5);
    wait();
    expect(scrollBy).toHaveBeenCalled();
    unmount();
    scrollBy.mockClear();
    wait();
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it("ends when the mode ends", () => {
    render(<Harness />);
    holdAt(5);
    act(() => hand.done());
    scrollBy.mockClear();
    wait();
    expect(scrollBy).not.toHaveBeenCalled();
    expect(document.querySelector("[data-placeholder]")).toBeNull();
    expect(document.querySelector("[data-dragging]")).toBeNull();
  });

  it("ends when the widgets it was started over are replaced", () => {
    render(<Harness />);
    holdAt(5);
    act(() => hand.setView({ widgets: [DEFAULT.widgets[0]!] }));
    scrollBy.mockClear();
    wait();
    expect(scrollBy).not.toHaveBeenCalled();
    expect(document.querySelector("[data-placeholder]")).toBeNull();
  });
});

describe("a drag in a box that scrolls", () => {
  it("scrolls the box by its own edges, and the window once the box is at its end", () => {
    const { container } = render(<Harness />);
    const box = container as HTMLElement;
    box.style.overflowY = "auto";
    let top = 0;
    Object.defineProperties(box, { scrollHeight: { value: 900 }, clientHeight: { value: 400 }, scrollTop: { get: () => top } });
    box.getBoundingClientRect = () => ({ top: 100, bottom: 500 }) as DOMRect;
    box.scrollBy = ((_: number, by: number) => void (top = Math.max(0, Math.min(500, top + by)))) as HTMLElement["scrollBy"];
    holdAt(490);
    wait();
    expect(top).toBeGreaterThan(0);
    expect(scrollBy).not.toHaveBeenCalled();
    top = 500;
    pointer("pointerMove", 100, window.innerHeight - 5);
    wait();
    expect(scrollBy).toHaveBeenCalled();
  });
});
