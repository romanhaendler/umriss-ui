// @vitest-environment jsdom
/* One context menu per gesture, one tip per trigger, the first Escape for the
   tip, and what a menu, a toast and a dialog say about their state. */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, useState } from "react";
import { createPortal } from "react-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { Tooltip } from "../src/components/Tooltip";
import { IconButton } from "../src/components/Button";
import { Menu, MenuItem } from "../src/components/Menu";
import { Modal, ModalHeader } from "../src/components/Modal";
import { leavesByItself } from "../src/components/Toast/useToastTimers";
import { useContextMenuTrigger } from "../src/lib/useContextMenuTrigger";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const touch = { pointerType: "touch", clientX: 50, clientY: 60 };

describe("one context menu target in another", () => {
  function Nested({ outer, inner }: { outer: () => void; inner: () => void }) {
    const page = useContextMenuTrigger(outer);
    const row = useContextMenuTrigger(inner);
    return (
      <div {...page}>
        <div {...row}>row</div>
        {createPortal(<p>written here, standing elsewhere</p>, document.body)}
      </div>
    );
  }
  const setup = () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(<Nested outer={outer} inner={inner} />);
    return { outer, inner };
  };
  const only = (outer: () => void, inner: () => void) => {
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  };

  it("a right-click opens the inner one alone", () => {
    const { outer, inner } = setup();
    fireEvent.contextMenu(screen.getByText("row"));
    only(outer, inner);
  });

  it("so does Shift+F10", () => {
    const { outer, inner } = setup();
    fireEvent.keyDown(screen.getByText("row"), { key: "F10", shiftKey: true });
    only(outer, inner);
  });

  it("so does a long press", () => {
    const { outer, inner } = setup();
    fireEvent.pointerDown(screen.getByText("row"), touch);
    wait(500);
    only(outer, inner);
  });

  it("what stands outside the target's box is not its own", () => {
    const { outer } = setup();
    const elsewhere = screen.getByText("written here, standing elsewhere");
    expect(fireEvent.contextMenu(elsewhere)).toBe(true);
    fireEvent.pointerDown(elsewhere, touch);
    wait(500);
    expect(outer).not.toHaveBeenCalled();
  });
});

describe("an IconButton inside a Tooltip", () => {
  it("shows the outer tip alone and keeps its name", () => {
    render(
      <Tooltip content="Adds a pump to hall 3.">
        <IconButton aria-label="Add">+</IconButton>
      </Tooltip>,
    );
    const button = screen.getByRole("button", { name: "Add" });
    fireEvent.pointerEnter(button, { pointerType: "mouse" });
    wait(400);
    expect(screen.getAllByRole("tooltip").map((tip) => tip.textContent)).toEqual(["Adds a pump to hall 3."]);
  });
});

describe("Escape with a tip standing", () => {
  it("takes the tip first and reaches no one else", () => {
    const outside = vi.fn();
    render(
      <div>
        <Tooltip content="Hint">
          <button>Target</button>
        </Tooltip>
      </div>,
    );
    document.addEventListener("keydown", outside);
    const button = screen.getByText("Target");
    fireEvent.pointerEnter(button, { pointerType: "mouse" });
    wait(400);
    expect(fireEvent.keyDown(button, { key: "Escape" })).toBe(false);
    expect(outside).not.toHaveBeenCalled();
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(fireEvent.keyDown(button, { key: "Escape" })).toBe(true);
    expect(outside).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", outside);
  });
});

describe("typing in a menu", () => {
  const open = () => {
    render(
      <Menu trigger={<button>Menu</button>}>
        <MenuItem>Open</MenuItem>
        <MenuItem>Save</MenuItem>
        <MenuItem>Save as …</MenuItem>
      </Menu>,
    );
    fireEvent.click(screen.getByText("Menu"));
    wait(0);
  };
  const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });

  it("takes a space into a running prefix, and leaves it to the entry afterwards", () => {
    open();
    for (const key of "save a") press(key);
    expect(document.activeElement?.textContent).toBe("Save as …");
    wait(600);
    expect(press(" ")).toBe(true);
  });

  it("closes on a Tab from the trigger when no entry can take the focus", () => {
    render(
      <>
        <Menu trigger={<button>Menu</button>}>
          <MenuItem disabled>Nothing yet</MenuItem>
        </Menu>
        <button>Next</button>
      </>,
    );
    const trigger = screen.getByText("Menu");
    trigger.focus();
    fireEvent.click(trigger);
    wait(0);
    fireEvent.keyDown(trigger, { key: "Tab" });
    act(() => screen.getByText("Next").focus());
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("a dialog's description", () => {
  it("describes the dialog, and only while the header has one", () => {
    function Window() {
      const [described, set] = useState(true);
      return (
        <Modal open onClose={() => {}}>
          <ModalHeader title="Delete?" description={described ? "This cannot be undone." : undefined} />
          <button onClick={() => set(false)}>drop</button>
        </Modal>
      );
    }
    render(<Window />);
    const dialog = screen.getByRole("dialog", { hidden: true });
    const id = dialog.getAttribute("aria-describedby")!;
    expect(document.getElementById(id)?.textContent).toBe("This cannot be undone.");
    fireEvent.click(screen.getByText("drop"));
    expect(dialog.getAttribute("aria-describedby")).toBeNull();
  });
});

describe("a toast's time", () => {
  it("beyond what a timer holds is no time at all", () => {
    const item = (duration: number) => ({ duration }) as Parameters<typeof leavesByItself>[0];
    for (const duration of [2 ** 31, Number.MAX_SAFE_INTEGER, Infinity, 0, -1, NaN]) {
      expect(leavesByItself(item(duration), 4000)).toBe(false);
    }
    expect(leavesByItself(item(2 ** 31 - 1), 4000)).toBe(true);
  });
});

describe("a popover that leaves with its anchor", () => {
  it("hands the focus it held to the tab stop before", async () => {
    function Rows() {
      const [rows, set] = useState([1, 2]);
      return (
        <>
          <button onClick={() => set([1])}>drop</button>
          {rows.map((i) => (
            <div key={i}>
              <Menu trigger={<button>row {i}</button>}>
                <MenuItem>Entry {i}</MenuItem>
              </Menu>
            </div>
          ))}
        </>
      );
    }
    render(<Rows />);
    fireEvent.click(screen.getByText("row 2"));
    wait(0);
    expect(document.activeElement?.textContent).toBe("Entry 2");
    fireEvent.click(screen.getByText("drop"));
    await act(async () => {});
    expect(document.activeElement?.textContent).toBe("row 1");
  });
});
