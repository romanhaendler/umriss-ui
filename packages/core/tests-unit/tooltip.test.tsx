// @vitest-environment jsdom
/* Tooltip (popover-seam). It takes only the geometry of the primitive; the
   portal, the entrance and the disappearing on scroll remain its own. So far
   it was touched by no test - the change of the position calculation would
   otherwise have remained unevidenced. */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { Tooltip } from "../src/components/Tooltip";
import { UmrissProvider } from "../src/lib/provider";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const show = () => act(() => vi.advanceTimersByTime(400));

describe("Tooltip", () => {
  it("appears only after the delay", () => {
    render(
      <Tooltip content="Hint">
        <button>Target</button>
      </Tooltip>,
    );
    fireEvent.pointerEnter(screen.getByText("Target"));
    expect(screen.queryByRole("tooltip")).toBeNull();
    show();
    expect(screen.getByRole("tooltip").textContent).toBe("Hint");
  });

  it("without content shows nothing, and leaves a held finger to its trigger", () => {
    const click = vi.fn();
    const tip = (content: string | null) => (
      <Tooltip content={content}>
        <button onClick={click}>Target</button>
      </Tooltip>
    );
    const { rerender } = render(tip(null));
    const target = screen.getByText("Target");
    fireEvent.pointerEnter(target);
    show();
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.pointerLeave(target);
    act(() => vi.advanceTimersByTime(200));

    fireEvent.pointerDown(target, { pointerType: "touch" });
    act(() => vi.advanceTimersByTime(600));
    expect(fireEvent.contextMenu(target)).toBe(true);
    fireEvent.pointerUp(target, { pointerType: "touch" });
    fireEvent.click(target);
    expect(click).toHaveBeenCalledOnce();

    /* The trigger is the same element with content and without. */
    rerender(tip("Hint"));
    expect(screen.getByText("Target")).toBe(target);
    fireEvent.pointerEnter(target);
    show();
    expect(screen.getByRole("tooltip").textContent).toBe("Hint");
    rerender(tip(null));
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(target.hasAttribute("aria-describedby")).toBe(false);
  });

  it("disappears again when the pointer leaves", () => {
    render(
      <Tooltip content="Hint">
        <button>Target</button>
      </Tooltip>,
    );
    fireEvent.pointerEnter(screen.getByText("Target"));
    show();
    fireEvent.pointerLeave(screen.getByText("Target"));
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  /* WCAG 1.4.13: what appears on hover can be pointed at. */
  it("stays while the pointer crosses over to it and rests there", () => {
    const onClick = vi.fn();
    render(
      <div onClick={onClick}>
        <Tooltip content="Hint">
          <button>Target</button>
        </Tooltip>
      </div>,
    );
    fireEvent.pointerEnter(screen.getByText("Target"));
    show();
    fireEvent.pointerLeave(screen.getByText("Target"));
    act(() => vi.advanceTimersByTime(100));
    const tip = screen.getByRole("tooltip");
    fireEvent.pointerEnter(tip);
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("tooltip")).toBe(tip);
    // A press on it is neither a press outside nor one for what surrounds the trigger.
    expect(fireEvent.mouseDown(tip)).toBe(false);
    fireEvent.click(tip);
    expect(onClick).not.toHaveBeenCalled();
    fireEvent.pointerLeave(tip);
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("keeps every press on it from what surrounds the trigger", () => {
    const heard = vi.fn();
    render(
      <div onPointerDown={heard} onMouseDown={heard} onClick={heard} onDoubleClick={heard} onContextMenu={heard}>
        <Tooltip content="Hint">
          <button>Target</button>
        </Tooltip>
      </div>,
    );
    fireEvent.pointerEnter(screen.getByText("Target"));
    show();
    const tip = screen.getByRole("tooltip");
    fireEvent.pointerDown(tip);
    fireEvent.mouseDown(tip);
    fireEvent.click(tip);
    fireEvent.doubleClick(tip);
    fireEvent.contextMenu(tip);
    expect(heard).not.toHaveBeenCalled();
  });

  it("appears on keyboard focus too and links itself with the target", () => {
    render(
      <Tooltip content="Hint">
        <button>Target</button>
      </Tooltip>,
    );
    const target = screen.getByText("Target");
    act(() => target.focus());
    show();
    const tooltip = screen.getByRole("tooltip");
    expect(target.getAttribute("aria-describedby")).toBe(tooltip.id);
  });

  it("keeps the target's own description beside its own", () => {
    render(
      <>
        <Tooltip content="Hint">
          <button aria-describedby="own">Target</button>
        </Tooltip>
        <p id="own">Own</p>
      </>,
    );
    const target = screen.getByText("Target");
    act(() => target.focus());
    show();
    const tooltip = screen.getByRole("tooltip");
    expect(target.getAttribute("aria-describedby")).toBe(`own ${tooltip.id}`);
    act(() => target.blur());
    expect(target.getAttribute("aria-describedby")).toBe("own");
  });

  /* A click focuses the button it lands on. The pointer has had the tip
     already; the focus that follows the press opened it a second time, over
     whatever the press had started - a dialog's close button under the hand
     that opened the dialog. */
  it("stays away from a focus the pointer handed over", () => {
    render(
      <Tooltip content="Hint">
        <button>Target</button>
      </Tooltip>,
    );
    fireEvent.focus(screen.getByText("Target"));
    show();
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("keeps its trigger's own ref", () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <Tooltip content="Hint">
        <button ref={ref}>Target</button>
      </Tooltip>,
    );
    expect(ref.current).toBe(screen.getByText("Target"));
  });

  it("does not describe a trigger with the words that already name it", () => {
    render(
      <Tooltip content="Export">
        <button aria-label="Export">⤓</button>
      </Tooltip>,
    );
    const target = screen.getByRole("button", { name: "Export" });
    act(() => target.focus());
    show();
    expect(screen.getByRole("tooltip").textContent).toBe("Export");
    expect(target.getAttribute("aria-describedby")).toBeNull();
  });

  it("closes on Escape", () => {
    render(
      <Tooltip content="Hint">
        <button>Target</button>
      </Tooltip>,
    );
    fireEvent.pointerEnter(screen.getByText("Target"));
    show();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  /* the tooltip always portalled to the body and thereby lay
     behind the dialog inside a modal. It now takes the same rule as the
     popover - out of the same function. */
  describe("portal target", () => {
    it("portals into the nearest dialog ancestor of the trigger", () => {
      render(
        <dialog open data-testid="dialog">
          <Tooltip content="Hint">
            <button>Target</button>
          </Tooltip>
        </dialog>,
      );
      fireEvent.pointerEnter(screen.getByText("Target"));
      show();
      expect(screen.getByRole("tooltip").parentElement).toBe(screen.getByTestId("dialog"));
    });

    it("takes the configured portal target without a dialog", () => {
      const target = document.createElement("div");
      document.body.appendChild(target);
      render(
        <UmrissProvider portalTarget={target}>
          <Tooltip content="Hint">
            <button>Target</button>
          </Tooltip>
        </UmrissProvider>,
      );
      fireEvent.pointerEnter(screen.getByText("Target"));
      show();
      expect(screen.getByRole("tooltip").parentElement).toBe(target);
      target.remove();
    });

    it("lets the dialog beat the configured portal target", () => {
      const target = document.createElement("div");
      document.body.appendChild(target);
      render(
        <UmrissProvider portalTarget={target}>
          <dialog open data-testid="dialog">
            <Tooltip content="Hint">
              <button>Target</button>
            </Tooltip>
          </dialog>
        </UmrissProvider>,
      );
      fireEvent.pointerEnter(screen.getByText("Target"));
      show();
      expect(screen.getByRole("tooltip").parentElement).toBe(screen.getByTestId("dialog"));
      target.remove();
    });

    it("lands at the body without either", () => {
      render(
        <Tooltip content="Hint">
          <button>Target</button>
        </Tooltip>,
      );
      fireEvent.pointerEnter(screen.getByText("Target"));
      show();
      expect(screen.getByRole("tooltip").parentElement).toBe(document.body);
    });
  });

  /* Its own policy, deliberately different from the panels': those travel
     along on scroll, the tooltip disappears. */
  it("disappears on scrolling instead of travelling along", () => {
    render(
      <Tooltip content="Hint">
        <button>Target</button>
      </Tooltip>,
    );
    fireEvent.pointerEnter(screen.getByText("Target"));
    show();
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
