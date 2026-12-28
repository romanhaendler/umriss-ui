// @vitest-environment jsdom
/* Floating surfaces where the simple case is not the one: tips around and inside what a tipped
   trigger opens, two copies of the library on one page, a zoomed page, the toasts left by Escape. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, createRef, forwardRef, useState, type ButtonHTMLAttributes } from "react";
import { cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { Button, IconButton } from "../src/components/Button";
import { ContextMenu } from "../src/components/ContextMenu";
import { MenuItem } from "../src/components/Menu";
import { Modal, ModalBody, ModalHeader } from "../src/components/Modal";
import { Popover } from "../src/components/Popover";
import { Tooltip } from "../src/components/Tooltip";
import { useRegionFocus } from "../src/components/Toast/useRegionFocus";
import { isFocusReturn } from "../src/lib/focusReturn";
import { isCovered, openSurface, type OpenSurface } from "../src/lib/openStack";
import { useVisualViewportBox } from "../src/lib/visualViewport";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const hover = (name: string) => {
  fireEvent.pointerEnter(screen.getByRole("button", { name }));
  act(() => vi.advanceTimersByTime(400));
};
const tips = () => screen.queryAllByRole("tooltip", { hidden: true }).map((tip) => tip.textContent);

const Settings = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { where: "modal" | "popover" }>(({ where, ...rest }, ref) => {
  const [open, setOpen] = useState(false);
  const anchor = createRef<HTMLButtonElement>();
  const content = (
    <>
      <IconButton aria-label="Remove row">x</IconButton>
      <Tooltip content="Own tip">
        <Button>Tipped inside</Button>
      </Tooltip>
    </>
  );
  return (
    <>
      <Button {...rest} ref={ref} onClick={() => setOpen(true)}>
        Settings
      </Button>
      {where === "modal" ? (
        <Modal open={open} onClose={() => setOpen(false)}>
          <ModalHeader title="Settings" hideClose />
          <ModalBody>{content}</ModalBody>
        </Modal>
      ) : (
        <Popover open={open} onOpenChange={setOpen} anchorRef={anchor}>
          {content}
        </Popover>
      )}
    </>
  );
});

describe("a tooltip silences only the tooltip of its own trigger", () => {
  for (const where of ["modal", "popover"] as const) {
    it(`leaves those of a ${where} its trigger opens`, () => {
      vi.useFakeTimers();
      render(
        <Tooltip content="All settings">
          <Settings where={where} />
        </Tooltip>,
      );
      fireEvent.click(screen.getByRole("button", { name: "Settings" }));
      act(() => vi.advanceTimersByTime(100));
      hover("Remove row");
      expect(tips()).toContain("Remove row");
      hover("Tipped inside");
      expect(tips()).toContain("Own tip");
    });
  }

  it("leaves those of the buttons in a tipped row", () => {
    vi.useFakeTimers();
    render(
      <Tooltip content="The row of pump 3">
        <div>
          <IconButton aria-label="Remove pump">x</IconButton>
        </div>
      </Tooltip>,
    );
    hover("Remove pump");
    expect(tips()).toContain("Remove pump");
  });

  it("still shows one tip on an IconButton that is the trigger", () => {
    vi.useFakeTimers();
    render(
      <Tooltip content="Removes the pump for good">
        <IconButton aria-label="Remove pump">x</IconButton>
      </Tooltip>,
    );
    hover("Remove pump");
    expect(tips()).toEqual(["Removes the pump for good"]);
  });
});

describe("the list of open surfaces beside an older copy's", () => {
  it("takes an entry without an element", () => {
    const stack = (globalThis as unknown as Record<symbol, OpenSurface[]>)[Symbol.for("umriss.openPopovers")]!;
    const around = document.createElement("dialog");
    const panel = around.appendChild(document.createElement("div"));
    const top = document.createElement("dialog");
    stack.push({} as OpenSurface);
    const offPanel = openSurface({ element: () => panel });
    const offTop = openSurface({ element: () => top, modal: true });
    expect(() => isCovered({ element: () => panel })).not.toThrow();
    offTop();
    offPanel();
    stack.length = 0;
  });
});

describe("a dialog against the visual viewport", () => {
  const viewport = (scale: number) =>
    Object.assign(new EventTarget(), { scale, offsetLeft: 0, offsetTop: 0, width: 200, height: 350 });

  it("keeps its properties while the page stays zoomed", () => {
    vi.stubGlobal("visualViewport", viewport(2));
    const element = document.body.appendChild(document.createElement("div"));
    renderHook(() => useVisualViewportBox({ current: element }, true));
    expect(element.style.getPropertyValue("--_vv-h")).toBe("350px");
    /* Without them for a moment, the dialog is at its full height and its body's scroll is clamped. */
    const removed = vi.spyOn(element.style, "removeProperty");
    window.visualViewport!.dispatchEvent(new Event("scroll"));
    expect(removed.mock.calls.map(([name]) => name).filter((name) => name.startsWith("--_vv"))).toEqual([]);
    element.remove();
  });

  it("is not measured while closed", () => {
    vi.stubGlobal("visualViewport", viewport(2));
    render(
      <Modal open={false} onClose={() => {}}>
        <ModalHeader title="Closed" />
      </Modal>,
    );
    expect(document.querySelector("dialog")!.getAttribute("style")).toBeFalsy();
  });
});

describe("a closed context menu", () => {
  it("measures nothing", () => {
    const measured = vi.spyOn(Element.prototype, "getBoundingClientRect");
    const menu = (label: string) => (
      <ContextMenu open={false} onOpenChange={() => {}} position={{ x: 0, y: 0 }} aria-label={label}>
        <MenuItem>Cut</MenuItem>
      </ContextMenu>
    );
    const { rerender } = render(menu("Row"));
    rerender(menu("Row 1"));
    expect(measured).not.toHaveBeenCalled();
  });
});

describe("leaving the toasts", () => {
  it("is a focus given back", () => {
    const back = document.body.appendChild(document.createElement("button"));
    const region = document.body.appendChild(document.createElement("div"));
    region.tabIndex = -1;
    const { result } = renderHook(() => useRegionFocus({ current: region }, true));
    back.focus();
    fireEvent.keyDown(document, { code: "KeyT", altKey: true });
    let given: boolean | undefined;
    back.addEventListener("focus", () => (given = isFocusReturn()));
    act(() => result.current.leaveRegion());
    expect(given).toBe(true);
    back.remove();
    region.remove();
  });
});
